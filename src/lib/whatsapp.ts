import { createHmac, timingSafeEqual, randomUUID } from "node:crypto";
import { z } from "zod";
import type { Tx } from "./db";
import { scoped } from "./db";
import type { TenantContext } from "./auth";
import { can, writable } from "./permissions";
import { checkBranch } from "./operation-access";
import { availableSlots, bookingDate } from "./slots";
import { runOperation } from "./operations";
export const channelSchema = z.object({
  phoneId: z.string().regex(/^\d+$/),
  tenantId: z.string().min(1),
  branchId: z.string().min(1),
  userId: z.string().min(1),
  tokenEnv: z.string().regex(/^[A-Z][A-Z0-9_]+$/),
});
export type Channel = z.infer<typeof channelSchema>;
export function channels() {
  const list = z
    .array(channelSchema)
    .parse(JSON.parse(process.env.WHATSAPP_CHANNELS_JSON || "[]"));
  if (new Set(list.map((c) => c.phoneId)).size !== list.length)
    throw new Error("Duplicate WhatsApp phone mapping");
  return list;
}
export function validSignature(
  raw: Buffer,
  signature: string | null,
  secret: string | undefined,
) {
  if (!secret || !signature || !/^sha256=[a-f0-9]{64}$/.test(signature))
    return false;
  const actual = Buffer.from(signature.slice(7), "hex"),
    expected = createHmac("sha256", secret).update(raw).digest();
  return timingSafeEqual(actual, expected);
}
// Trusted worker identity comes only from server configuration, never from message text.
// Like tenantAccess, this rechecks current membership, permissions, subscription and branch on every transaction.
export async function channelAccess<T>(
  c: Channel,
  fn: (tx: Tx, ctx: TenantContext) => Promise<T>,
) {
  return scoped(c.userId, c.tenantId, false, async (tx) => {
    const member = await tx.membership.findUnique({
      where: { tenantId_userId: { tenantId: c.tenantId, userId: c.userId } },
      include: { role: true, user: true },
    });
    if (!member?.active || member.user.platform)
      throw new Error("WhatsApp service user is unavailable");
    const tenant = await tx.tenant.findUniqueOrThrow({
      where: { id: c.tenantId },
      include: { plan: true },
    });
    if (
      !writable(tenant) ||
      !["appointments.manage", "customers.create", "services.view"].every((p) =>
        can(member.role, p as "appointments.manage"),
      )
    )
      throw new Error("WhatsApp service access denied");
    const ctx: TenantContext = {
      tenant,
      member,
      role: member.role,
      userId: c.userId,
    };
    await checkBranch(tx, ctx, c.branchId);
    return fn(tx, ctx);
  });
}
const payloadSchema = z.object({
  object: z.literal("whatsapp_business_account"),
  entry: z.array(
    z.object({
      changes: z.array(
        z.object({
          value: z.object({
            metadata: z.object({ phone_number_id: z.string() }).optional(),
            contacts: z
              .array(
                z.object({
                  wa_id: z.string(),
                  profile: z.object({ name: z.string() }).optional(),
                }),
              )
              .optional(),
            messages: z
              .array(
                z.object({
                  id: z.string().max(300),
                  from: z.string().regex(/^\d{7,15}$/),
                  timestamp: z.string(),
                  type: z.string(),
                  text: z.object({ body: z.string().max(4096) }).optional(),
                }),
              )
              .optional(),
          }),
        }),
      ),
    }),
  ),
});
export async function enqueueWhatsApp(body: unknown, configured = channels()) {
  const parsed = payloadSchema.parse(body);
  for (const entry of parsed.entry)
    for (const change of entry.changes) {
      const value = change.value,
        c = configured.find(
          (c) => c.phoneId === value.metadata?.phone_number_id,
        );
      if (!c) continue;
      for (const message of value.messages ?? []) {
        if (message.type !== "text" || !message.text) continue;
        const timestamp = Number(message.timestamp) * 1000;
        if (
          !Number.isFinite(timestamp) ||
          timestamp < Date.now() - 23 * 3600000 ||
          timestamp > Date.now() + 300000
        )
          continue;
        await channelAccess(c, async (tx) => {
          await tx.whatsAppMessage.createMany({
            data: [
              {
                tenantId: c.tenantId,
                phoneId: c.phoneId,
                providerId: message.id,
                phone: message.from,
                name: (
                  value.contacts?.find((p) => p.wa_id === message.from)?.profile
                    ?.name ?? "WhatsApp client"
                ).slice(0, 100),
                text: message.text!.body,
              },
            ],
            skipDuplicates: true,
          });
        });
      }
    }
}
const stateSchema = z.object({
  step: z.enum(["service", "date", "slot", "confirm"]).optional(),
  services: z.array(z.object({ id: z.string(), name: z.string() })).optional(),
  serviceId: z.string().optional(),
  day: z.string().optional(),
  slots: z
    .array(
      z.object({
        employeeId: z.string(),
        name: z.string(),
        startsAt: z.string(),
        label: z.string(),
      }),
    )
    .optional(),
  selected: z.number().int().optional(),
});
export async function processMessage(c: Channel, id: string) {
  return channelAccess(c, async (tx, ctx) => {
    const m = await tx.whatsAppMessage.findFirstOrThrow({
      where: { id, tenantId: c.tenantId, phoneId: c.phoneId },
    });
    if (m.status !== "pending") return;
    const key = { tenantId: c.tenantId, phoneId: c.phoneId, phone: m.phone };
    const conv = await tx.whatsAppConversation.findUnique({
      where: { tenantId_phoneId_phone: key },
    });
    let state = stateSchema.parse(
      conv && conv.expiresAt > new Date() ? conv.state : {},
    );
    const text = m.text.trim(),
      upper = text.toUpperCase();
    let reply = "";
    if (upper === "BOOK" || upper === "RESTART" || !state.step) {
      const services = await tx.service.findMany({
        where: { tenantId: c.tenantId, active: true, kind: "single" },
        orderBy: { name: "asc" },
        take: 20,
      });
      state = {
        step: "service",
        services: services.map((s) => ({ id: s.id, name: s.name })),
      };
      reply = services.length
        ? `Welcome to ${ctx.tenant.name}. Reply with a treatment number:\n` +
          services
            .map(
              (s, i) =>
                `${i + 1}. ${s.name} · AED ${s.serviceFee.toFixed(2)} before tax · ${s.durationMinutes} min`,
            )
            .join("\n")
        : "Our appointment menu is being prepared. Please call the salon.";
    } else if (state.step === "service") {
      const service = state.services?.[Number(text) - 1];
      if (!/^\d+$/.test(text) || !service)
        reply =
          "Reply with a treatment number from the menu, or BOOK to restart.";
      else {
        state = { ...state, step: "date", serviceId: service.id };
        reply = `${service.name}. What date would you like? Reply YYYY-MM-DD. Times are Dubai time.`;
      }
    } else if (state.step === "date") {
      let valid = true;
      try {
        bookingDate(text);
      } catch {
        valid = false;
      }
      if (!valid) reply = "Please enter a valid date as YYYY-MM-DD.";
      else {
        const slots = (
          await availableSlots(tx, ctx, c.branchId, state.serviceId!, text)
        ).slice(0, 24);
        if (!slots.length)
          reply =
            "No free slots on that date. Please send another date (YYYY-MM-DD).";
        else {
          state = { ...state, step: "slot", day: text, slots };
          reply =
            `Available slots for ${text} (Dubai). Reply with a slot number:\n` +
            slots.map((s, i) => `${i + 1}. ${s.label} · ${s.name}`).join("\n") +
            "\nBOOK restarts the booking.";
        }
      }
    } else if (state.step === "slot") {
      const n = Number(text) - 1,
        s = state.slots?.[n];
      if (!/^\d+$/.test(text) || !s)
        reply = "Reply with a slot number from the list.";
      else {
        state = { ...state, step: "confirm", selected: n };
        reply = `Confirm ${state.services?.find((s) => s.id === state.serviceId)?.name} on ${state.day} at ${s.label} with ${s.name}? Reply CONFIRM to book, or BOOK to restart. No payment is collected in WhatsApp.`;
      }
    } else if (state.step === "confirm") {
      if (upper !== "CONFIRM")
        reply = "Reply CONFIRM to reserve the appointment, or BOOK to restart.";
      else {
        const s = state.slots?.[state.selected ?? -1];
        const free = await availableSlots(
          tx,
          ctx,
          c.branchId,
          state.serviceId!,
          state.day!,
          s?.employeeId,
        );
        if (
          !s ||
          !free.some(
            (t) => t.employeeId === s.employeeId && t.startsAt === s.startsAt,
          )
        ) {
          state = { ...state, step: "date", slots: undefined };
          reply =
            "That time is no longer available. Please send another date (YYYY-MM-DD).";
        } else {
          const phone = `+${m.phone}`;
          let client = await tx.customer.findFirst({
            where: { tenantId: c.tenantId, phone, active: true },
          });
          if (!client) {
            const customerForm = new FormData();
            for (const [key, value] of Object.entries({
              requestKey: randomUUID(),
              kind: "individual",
              name: m.name,
              phone,
              contacts: "[]",
              active: "true",
            }))
              customerForm.set(key, value);
            const created = await runOperation(
              tx,
              ctx,
              "customer.save",
              customerForm,
            );
            const clientId = new URL(
              created.link!,
              "http://internal.local",
            ).searchParams.get("id")!;
            client = await tx.customer.findUniqueOrThrow({
              where: { tenantId_id: { tenantId: c.tenantId, id: clientId } },
            });
          }
          const f = new FormData();
          for (const [k, v] of Object.entries({
            requestKey: randomUUID(),
            branchId: c.branchId,
            customerId: client.id,
            employeeId: s.employeeId,
            serviceId: state.serviceId!,
            startsAt: s.startsAt,
            source: "whatsapp",
            notes: `WhatsApp booking ${m.providerId}`,
          }))
            f.set(k, v);
          await runOperation(tx, ctx, "appointment.create", f);
          reply = `Booked: ${state.services?.find((s) => s.id === state.serviceId)?.name}, ${state.day} at ${s.label} with ${s.name}. We look forward to seeing you at ${ctx.tenant.name}. Contact the salon for changes or cancellation.`;
          state = {};
        }
      }
    }
    await tx.whatsAppConversation.upsert({
      where: { tenantId_phoneId_phone: key },
      create: {
        ...key,
        state: JSON.parse(JSON.stringify(state)),
        expiresAt: new Date(Date.now() + 15 * 60000),
      },
      update: {
        state: JSON.parse(JSON.stringify(state)),
        expiresAt: new Date(Date.now() + 15 * 60000),
      },
    });
    await tx.whatsAppMessage.update({
      where: { id: m.id },
      data: { reply, status: "ready" },
    });
  });
}
export async function deliverMessage(
  c: Channel,
  id: string,
  send: typeof fetch = fetch,
) {
  const m = await channelAccess(c, async (tx) => {
    const m = await tx.whatsAppMessage.findFirstOrThrow({
      where: { id, tenantId: c.tenantId, phoneId: c.phoneId },
    });
    if (!["ready", "failed"].includes(m.status) || m.attempts >= 3) return null;
    if (m.createdAt.getTime() < Date.now() - 23 * 3600000) {
      await tx.whatsAppMessage.update({
        where: { id },
        data: { status: "expired", error: "Customer reply window expired" },
      });
      return null;
    }
    const claimed = await tx.whatsAppMessage.updateMany({
      where: { id, status: m.status, attempts: m.attempts },
      data: { status: "sending", attempts: { increment: 1 } },
    });
    return claimed.count ? m : null;
  });
  if (!m) return;
  const token = process.env[c.tokenEnv],
    version = process.env.WHATSAPP_GRAPH_VERSION;
  let status = "uncertain",
    error = "Delivery outcome unknown; review before retrying";
  if (!token || !version || !/^v\d+\.\d+$/.test(version)) {
    status = "failed";
    error = "Configure the channel token and Graph API version";
  } else
    try {
      const response = await send(
        `https://graph.facebook.com/${version}/${c.phoneId}/messages`,
        {
          method: "POST",
          headers: {
            Authorization: `Bearer ${token}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            messaging_product: "whatsapp",
            recipient_type: "individual",
            to: m.phone,
            type: "text",
            text: { preview_url: false, body: m.reply },
          }),
          signal: AbortSignal.timeout(10000),
        },
      );
      status = response.ok ? "sent" : "failed";
      error = response.ok
        ? ""
        : `Provider rejected request (${response.status})`;
    } catch {
      /* Unknown delivery outcome is not retried automatically. */
    }
  await channelAccess(c, (tx) =>
    tx.whatsAppMessage.update({ where: { id }, data: { status, error } }),
  );
}

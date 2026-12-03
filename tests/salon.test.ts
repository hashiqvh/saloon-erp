import "dotenv/config";
import { createHmac } from "node:crypto";
import { availableSlots } from "../src/lib/slots";
import { outstandingAdvance } from "../src/lib/salon-business";
import { today } from "../src/lib/finance-ledger";
import {
  enqueueWhatsApp,
  processMessage,
  deliverMessage,
  validSignature,
} from "../src/lib/whatsapp";
import test from "node:test";
import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { db, scoped } from "../src/lib/db";
import { runOperation } from "../src/lib/operations";
import type { TenantContext } from "../src/lib/auth";
const root = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DIRECT_DATABASE_URL }),
});
function form(fields: Record<string, string>, key = randomUUID()) {
  const f = new FormData();
  f.set("requestKey", key);
  for (const [k, v] of Object.entries(fields)) f.set(k, v);
  return f;
}
test("salon booking: isolation, permissions, branches, snapshots, idempotency and concurrent conflicts", async () => {
  const suffix = randomUUID();
  let tenantId = "",
    otherId = "",
    userId = "",
    planId = "";
  try {
    const plan = await root.plan.create({
      data: {
        name: `salon-test-${suffix}`,
        monthlyPrice: 10,
        maxBranches: 5,
        maxUsers: 5,
        storageMb: 10,
      },
    });
    planId = plan.id;
    const tenant = await root.tenant.create({
      data: {
        name: "Salon test",
        slug: `salon-${suffix}`,
        planId,
        renewsAt: new Date(Date.now() + 86400000),
      },
      include: { plan: true },
    });
    tenantId = tenant.id;
    const other = await root.tenant.create({
      data: {
        name: "Other",
        slug: `salon-other-${suffix}`,
        planId,
        renewsAt: new Date(Date.now() + 86400000),
      },
    });
    otherId = other.id;
    const branch = await root.branch.create({
      data: { tenantId, name: "Main", code: "MAIN" },
    });
    const branch2 = await root.branch.create({
      data: { tenantId, name: "Other branch", code: "OTHER" },
    });
    const user = await root.user.create({
      data: {
        name: "Test",
        email: `${suffix}@example.test`,
        password: "unusable-test-hash",
      },
    });
    userId = user.id;
    const role = await root.role.create({
      data: { tenantId, name: "Owner", owner: true, permissions: [] },
    });
    const member = await root.membership.create({
      data: { tenantId, userId, roleId: role.id, branchIds: [branch.id] },
    });
    const ctx: TenantContext = {
      tenant,
      role,
      member: { ...member, role },
      userId,
    };
    const customer = await root.customer.create({
      data: { tenantId, name: "Client" },
    });
    const foreign = await root.customer.create({
      data: { tenantId: otherId, name: "Foreign client" },
    });
    const employee = await root.employee.create({
      data: {
        tenantId,
        branchId: branch.id,
        name: "Stylist",
        staffNumber: "1",
        jobTitle: "Stylist",
      },
    });
    const service = await root.service.create({
      data: {
        tenantId,
        name: "Cut",
        category: "Hair",
        serviceFee: "125.50",
        governmentFee: 0,
        otherFee: 0,
        estimatedCost: 0,
        durationMinutes: 60,
        checklist: [],
      },
    });
    const fields = {
      branchId: branch.id,
      customerId: customer.id,
      employeeId: employee.id,
      serviceId: service.id,
      startsAt: "2027-01-01T10:00",
    };
    const exec = (op: string, f: FormData, context = ctx) =>
      scoped(userId, tenantId, false, (tx) => runOperation(tx, context, op, f));
    const request = form(fields);
    await exec("appointment.create", request);
    await exec("appointment.create", request);
    const rows = await root.appointment.findMany({ where: { tenantId } });
    assert.equal(rows.length, 1);
    const booking = rows[0];
    assert.equal(booking.startsAt.toISOString(), "2027-01-01T06:00:00.000Z");
    assert.equal(booking.price.toFixed(2), "125.50");
    await assert.rejects(
      exec(
        "appointment.create",
        form({ ...fields, startsAt: "2027-01-01T10:30" }),
      ),
      /already booked/,
    );
    await assert.rejects(
      exec(
        "appointment.create",
        form({ ...fields, branchId: branch2.id, startsAt: "2027-01-01T12:00" }),
      ),
      /stylist/,
    );
    await assert.rejects(
      exec("appointment.create", form({ ...fields, customerId: foreign.id })),
    );
    const denied = { ...ctx, role: { ...role, owner: false, permissions: [] } };
    await assert.rejects(
      exec("appointment.create", form(fields), denied),
      /permission/,
    );
    const limited = {
      ...ctx,
      role: { ...role, owner: false, permissions: ["appointments.manage"] },
    };
    await assert.rejects(
      exec(
        "appointment.create",
        form({ ...fields, branchId: branch2.id }),
        limited,
      ),
      /Branch access denied/,
    );
    assert.equal(
      await scoped(userId, otherId, false, (tx) =>
        tx.appointment.count({ where: { id: booking.id } }),
      ),
      0,
    );
    assert.equal(
      await scoped(userId, "", true, (tx) =>
        tx.appointment.count({ where: { id: booking.id } }),
      ),
      0,
    );
    await root.service.update({
      where: { id: service.id },
      data: { serviceFee: 200, durationMinutes: 90, name: "New cut" },
    });
    const saved = await root.appointment.findUniqueOrThrow({
      where: { id: booking.id },
    });
    assert.equal(saved.serviceName, "Cut");
    assert.equal(saved.price.toFixed(2), "125.50");
    assert.equal(saved.endsAt.getTime() - saved.startsAt.getTime(), 3600000);
    await assert.rejects(
      exec("appointment.status", form({ id: booking.id, status: "completed" })),
      /status/,
    );
    await exec(
      "appointment.status",
      form({ id: booking.id, status: "cancelled" }),
    );
    await exec("appointment.create", form(fields));
    const concurrent = await Promise.allSettled([
      exec(
        "appointment.create",
        form({ ...fields, startsAt: "2027-01-01T15:00" }),
      ),
      exec(
        "appointment.create",
        form({ ...fields, startsAt: "2027-01-01T15:00" }),
      ),
    ]);
    assert.equal(concurrent.filter((r) => r.status === "fulfilled").length, 1);
    // Bypass the operation helper: PostgreSQL itself must reject overlap and cross-tenant links.
    const raw = {
      ...booking,
      serviceItems: [],
      id: randomUUID(),
      startsAt: new Date("2027-01-01T11:00:00Z"),
      endsAt: new Date("2027-01-01T12:00:00Z"),
    };
    await assert.rejects(root.appointment.create({ data: raw }));
    await assert.rejects(
      root.appointment.create({
        data: {
          ...raw,
          id: randomUUID(),
          customerId: foreign.id,
          startsAt: new Date("2027-01-02T11:00:00Z"),
          endsAt: new Date("2027-01-02T12:00:00Z"),
        },
      }),
    );
    // Availability includes hours, staff leave and existing reservations.
    await exec(
      "schedule.block",
      form({
        employeeId: employee.id,
        startsAt: "2027-01-02T10:00",
        endsAt: "2027-01-02T12:00",
        reason: "Leave",
      }),
    );
    await assert.rejects(
      exec(
        "appointment.create",
        form({ ...fields, startsAt: "2027-01-02T10:00" }),
      ),
      /unavailable/,
    );
    await assert.rejects(
      exec(
        "appointment.create",
        form({ ...fields, startsAt: "2027-01-02T05:00" }),
      ),
      /opening hours/,
    );
    const slots = await scoped(userId, tenantId, false, (tx) =>
      availableSlots(tx, ctx, branch.id, service.id, "2027-01-02"),
    );
    assert(!slots.some((s) => s.startsAt === "2027-01-02T10:00"));
    assert(slots.some((s) => s.startsAt === "2027-01-02T12:00"));
    await exec(
      "stock.item",
      form({
        branchId: branch.id,
        sku: "SHAMPOO",
        name: "Shampoo",
        unit: "bottle",
        retailPrice: "75.50",
        reorderLevel: "2",
      }),
    );
    const item = await root.stockItem.findFirstOrThrow({ where: { tenantId } });
    await exec(
      "stock.move",
      form({
        itemId: item.id,
        kind: "received",
        quantity: "5",
        date: today(),
        reason: "Opening stock",
      }),
    );
    await assert.rejects(
      exec(
        "stock.move",
        form({
          itemId: item.id,
          kind: "used",
          quantity: "-6",
          date: today(),
          reason: "Treatment",
        }),
      ),
      /Insufficient stock/,
    );
    await exec(
      "stock.move",
      form({
        itemId: item.id,
        kind: "used",
        quantity: "-1.250",
        date: today(),
        reason: "Treatment",
      }),
    );
    assert.equal(
      (
        await root.stockMovement.aggregate({
          where: { tenantId },
          _sum: { quantity: true },
        })
      )._sum.quantity?.toFixed(3),
      "3.750",
    );
    await assert.rejects(
      scoped(userId, tenantId, false, (tx) =>
        tx.stockMovement.deleteMany({ where: { tenantId } }),
      ),
    );
    assert.equal(
      await scoped(userId, otherId, false, (tx) =>
        tx.stockItem.count({ where: { id: item.id } }),
      ),
      0,
    );
    const bank = await root.moneyAccount.create({
      data: {
        tenantId,
        branchId: branch.id,
        name: "Payroll bank",
        kind: "bank",
      },
    });
    await exec(
      "payroll.request",
      form({
        employeeId: employee.id,
        kind: "advance",
        period: "2026-12",
        gross: "100",
        deduction: "0",
        reason: "Staff advance",
      }),
    );
    const advance = await root.payrollRecord.findFirstOrThrow({
      where: { tenantId, kind: "advance" },
    });
    await assert.rejects(
      exec(
        "payroll.review",
        form({ id: advance.id, status: "approved", reason: "Approved" }),
      ),
      /Another approver/,
    );
    await exec(
      "payroll.review",
      form({
        id: advance.id,
        status: "approved",
        reason: "Owner authorizes own request",
        ownerOverride: "true",
      }),
    );
    await exec(
      "payroll.pay",
      form({ id: advance.id, accountId: bank.id, date: today() }),
    );
    assert.equal(
      (
        await scoped(userId, tenantId, false, (tx) =>
          outstandingAdvance(tx, tenantId, employee.id),
        )
      ).toFixed(2),
      "100.00",
    );
    await assert.rejects(
      exec(
        "payroll.pay",
        form({ id: advance.id, accountId: bank.id, date: today() }),
      ),
      /Only approved/,
    );
    await exec(
      "payroll.request",
      form({
        employeeId: employee.id,
        kind: "salary",
        period: "2026-12",
        gross: "1000",
        deduction: "100",
        reason: "December salary",
      }),
    );
    const salary = await root.payrollRecord.findFirstOrThrow({
      where: { tenantId, kind: "salary" },
    });
    await exec(
      "payroll.review",
      form({
        id: salary.id,
        status: "approved",
        reason: "Owner review",
        ownerOverride: "true",
      }),
    );
    await exec(
      "payroll.pay",
      form({ id: salary.id, accountId: bank.id, date: today() }),
    );
    assert.equal(
      (
        await scoped(userId, tenantId, false, (tx) =>
          outstandingAdvance(tx, tenantId, employee.id),
        )
      ).toFixed(2),
      "0.00",
    );
    assert.equal(
      (
        await root.moneyEntry.aggregate({
          where: { tenantId, accountId: bank.id },
          _sum: { amount: true },
        })
      )._sum.amount?.toFixed(2),
      "-1000.00",
    );
    await assert.rejects(
      scoped(userId, tenantId, false, (tx) =>
        tx.payrollRecord.update({
          where: { id: salary.id },
          data: { gross: 1 },
        }),
      ),
    );
    await exec(
      "wedding.create",
      form({
        branchId: branch.id,
        customerId: customer.id,
        eventDate: "2027-01-03",
        readyAt: "14:00",
        venue: "Hotel",
        guests: "3",
        estimate: "1500",
        notes: "Bridal party",
      }),
    );
    const wedding = await root.weddingBooking.findFirstOrThrow({
      where: { tenantId },
    });
    await assert.rejects(
      exec("wedding.status", form({ id: wedding.id, status: "confirmed" })),
      /Reserve/,
    );
    await exec(
      "appointment.create",
      form({
        ...fields,
        startsAt: "2027-01-03T10:00",
        source: "wedding",
        weddingId: wedding.id,
      }),
    );
    await exec("wedding.status", form({ id: wedding.id, status: "confirmed" }));
    await exec("wedding.status", form({ id: wedding.id, status: "cancelled" }));
    assert.equal(
      (
        await root.appointment.findFirstOrThrow({
          where: { weddingId: wedding.id },
        })
      ).status,
      "cancelled",
    );
    const service2 = await root.service.create({
      data: {
        tenantId,
        name: "Facial",
        category: "Skin",
        serviceFee: 90,
        governmentFee: 0,
        otherFee: 0,
        estimatedCost: 0,
        checklist: [],
        durationMinutes: 30,
      },
    });
    const combo = form({ name: "Pamper combo", price: "250" });
    combo.append("serviceIds", service.id);
    combo.append("serviceIds", service2.id);
    await exec("salon.combo", combo);
    const combined = await root.service.findFirstOrThrow({
      where: { tenantId, name: "Pamper combo" },
    });
    assert.equal(combined.durationMinutes, 120);
    assert.equal(combined.serviceFee.toFixed(2), "250.00");
    // Signed webhook payload -> dialogue -> exactly one booking -> mocked outbound HTTP.
    const channel = {
      phoneId: "123456789",
      tenantId,
      branchId: branch.id,
      userId,
      tokenEnv: "WHATSAPP_TEST_TOKEN",
    };
    const rawBody = Buffer.from("test");
    const sig =
      "sha256=" +
      createHmac("sha256", "test-secret").update(rawBody).digest("hex");
    assert(validSignature(rawBody, sig, "test-secret"));
    assert(!validSignature(rawBody, sig, "wrong"));
    const inbound = async (text: string) => {
      const providerId = randomUUID();
      const payload = {
        object: "whatsapp_business_account",
        entry: [
          {
            changes: [
              {
                value: {
                  metadata: { phone_number_id: channel.phoneId },
                  contacts: [
                    {
                      wa_id: "971500001111",
                      profile: { name: "WhatsApp client" },
                    },
                  ],
                  messages: [
                    {
                      id: providerId,
                      from: "971500001111",
                      timestamp: String(Math.floor(Date.now() / 1000)),
                      type: "text",
                      text: { body: text },
                    },
                  ],
                },
              },
            ],
          },
        ],
      };
      await enqueueWhatsApp(payload, [channel]);
      await enqueueWhatsApp(payload, [channel]);
      assert.equal(
        await root.whatsAppMessage.count({ where: { providerId } }),
        1,
      );
      const row = await root.whatsAppMessage.findUniqueOrThrow({
        where: { providerId },
      });
      await processMessage(channel, row.id);
      return row.id;
    };
    await inbound("BOOK");
    await inbound("1");
    await inbound("2027-01-04");
    await inbound("1");
    const finalMessage = await inbound("CONFIRM");
    await processMessage(channel, finalMessage);
    assert.equal(
      await root.appointment.count({ where: { tenantId, source: "whatsapp" } }),
      1,
    );
    process.env.WHATSAPP_TEST_TOKEN = "test-token";
    process.env.WHATSAPP_GRAPH_VERSION = "v27.0";
    let sent = 0;
    await deliverMessage(channel, finalMessage, async (input, init) => {
      assert(String(input).includes("/123456789/messages"));
      assert(JSON.parse(String(init?.body)).text.body.startsWith("Booked:"));
      sent++;
      return new Response("{}", { status: 200 });
    });
    await deliverMessage(channel, finalMessage, async () => {
      sent++;
      return new Response("{}", { status: 200 });
    });
    assert.equal(sent, 1);
  } finally {
    await root.appointment.deleteMany({ where: { tenantId } });
    await root.operation.deleteMany({ where: { tenantId } });
    await root.audit.deleteMany({ where: { tenantId } });
    await root.whatsAppMessage.deleteMany({ where: { tenantId } });
    await root.whatsAppConversation.deleteMany({ where: { tenantId } });
    await root.weddingBooking.deleteMany({ where: { tenantId } });
    await root.staffBlock.deleteMany({ where: { tenantId } });
    await root.salonHours.deleteMany({ where: { tenantId } });
    await root.stockMovement.deleteMany({ where: { tenantId } });
    await root.stockItem.deleteMany({ where: { tenantId } });
    await root.payrollRecord.deleteMany({ where: { tenantId } });
    await root.moneyEntry.deleteMany({ where: { tenantId } });
    await root.moneyAccount.deleteMany({ where: { tenantId } });
    await root.employee.deleteMany({ where: { tenantId } });
    await root.service.deleteMany({ where: { tenantId } });
    await root.customer.deleteMany({
      where: { tenantId: { in: [tenantId, otherId] } },
    });
    await root.membership.deleteMany({ where: { tenantId } });
    await root.role.deleteMany({ where: { tenantId } });
    await root.branch.deleteMany({ where: { tenantId } });
    await root.tenant.deleteMany({
      where: { id: { in: [tenantId, otherId] } },
    });
    await root.user.deleteMany({ where: { id: userId } });
    await root.plan.deleteMany({ where: { id: planId } });
    await root.$disconnect();
    await db.$disconnect();
  }
});

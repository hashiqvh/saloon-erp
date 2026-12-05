import { z } from "zod";
import type { Tx } from "./db";
import { audit } from "./db";
import type { TenantContext } from "./auth";
import type { Permission } from "./permissions";
import { permitted } from "./operation-access";
import type { Result } from "@/app/auth-actions";

export const paddlecraftPermissions: Record<string, Permission> = {
  "shop.open": "settings.manage",
  "shop.close": "settings.manage",
  "queue.customerIn": "dashboard.view",
  "queue.serviceComplete": "dashboard.view",
  "queue.adjust": "dashboard.view",
};

const val = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function runPaddlecraft(
  tx: Tx,
  ctx: TenantContext,
  op: string,
  f: FormData,
): Promise<Result> {
  permitted(ctx, paddlecraftPermissions[op]);
  const tenantId = ctx.tenant.id;
  const branchId = z.string().cuid().parse(val(f, "branchId"));

  // Verify branch belongs to tenant
  await tx.branch.findUniqueOrThrow({
    where: { tenantId_id: { tenantId, id: branchId } },
  });

  if (op === "shop.open") {
    await tx.shopState.upsert({
      where: { tenantId_branchId: { tenantId, branchId } },
      create: {
        tenantId,
        branchId,
        status: "open",
        reopenAt: null,
        closedReason: "",
      },
      update: { status: "open", reopenAt: null, closedReason: "" },
    });
    await tx.activityEvent.create({
      data: { tenantId, branchId, kind: "shop_opened", detail: "Shop opened" },
    });
    await audit(tx, ctx.userId, tenantId, op, branchId);
    return { success: "Shop is now open." };
  }

  if (op === "shop.close") {
    const closeMode = z
      .enum(["2h", "4h", "custom", "day"])
      .parse(val(f, "closeMode"));

    let reopenAt: Date | null = null;
    const now = new Date();

    if (closeMode === "2h") {
      reopenAt = new Date(now.getTime() + 2 * 3600_000);
    } else if (closeMode === "4h") {
      reopenAt = new Date(now.getTime() + 4 * 3600_000);
    } else if (closeMode === "custom") {
      const raw = z
        .string()
        .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
        .parse(val(f, "reopenAt"));
      reopenAt = new Date(raw + ":00.000Z");
      if (isNaN(reopenAt.getTime()) || reopenAt <= now)
        throw new Error("Reopen time must be in the future.");
    }

    const reason =
      {
        "2h": "Closed — reopening in 2 hours",
        "4h": "Closed — reopening in 4 hours",
        custom: "Closed — custom reopen scheduled",
        day: "Closed for the day",
      }[closeMode] ?? "Closed";

    await tx.shopState.upsert({
      where: { tenantId_branchId: { tenantId, branchId } },
      create: {
        tenantId,
        branchId,
        status: "closed",
        reopenAt,
        closedReason: reason,
      },
      update: { status: "closed", reopenAt, closedReason: reason },
    });
    await tx.activityEvent.create({
      data: { tenantId, branchId, kind: "shop_closed", detail: reason },
    });
    await audit(tx, ctx.userId, tenantId, op, branchId);
    return { success: "Shop is now closed." };
  }

  if (op === "queue.customerIn") {
    // Idempotency: requestKey stored in ref
    const requestKey = val(f, "requestKey") || `ci-${Date.now()}`;
    const existing = await tx.queueEvent.findFirst({
      where: { tenantId, branchId, ref: requestKey },
    });
    if (existing) return { success: "Customer already added." };

    await tx.queueEvent.create({
      data: {
        tenantId,
        branchId,
        kind: "customer_in",
        quantity: 1,
        recordedBy: ctx.userId,
        ref: requestKey,
      },
    });
    await tx.activityEvent.create({
      data: { tenantId, branchId, kind: "customer_in", detail: "Customer arrived" },
    });
    await audit(tx, ctx.userId, tenantId, op, branchId);
    return { success: "Customer added to the queue." };
  }

  if (op === "queue.serviceComplete") {
    const amount = z
      .string()
      .regex(/^\d{1,9}(\.\d{1,2})?$/)
      .parse(val(f, "amount"));
    const requestKey = val(f, "requestKey") || `svc-${Date.now()}`;

    // Idempotency check
    const existing = await tx.queueEvent.findFirst({
      where: { tenantId, branchId, ref: requestKey },
    });
    if (existing) return { success: "Sale already recorded." };

    // Guard: ensure queue > 0
    const allEvents = await tx.queueEvent.findMany({
      where: { tenantId, branchId },
      select: { kind: true, quantity: true },
    });
    const served = allEvents.filter((e) => e.kind === "service_complete").length;
    const netAdditions = allEvents
      .filter((e) => e.kind !== "service_complete")
      .reduce((s, e) => s + (e.quantity ?? 1), 0);
    const queueWaiting = Math.max(0, netAdditions - served);

    if (queueWaiting <= 0) {
      return { error: "Queue is empty. Add a Customer In first." };
    }

    const ref = requestKey;
    await tx.queueEvent.create({
      data: {
        tenantId,
        branchId,
        kind: "service_complete",
        quantity: 1,
        amountPaid: amount,
        ref,
        recordedBy: ctx.userId,
      },
    });
    await tx.activityEvent.create({
      data: {
        tenantId,
        branchId,
        kind: "service_complete",
        detail: `Service completed — ₹${amount} collected (${ref})`,
      },
    });
    await audit(tx, ctx.userId, tenantId, op, branchId);
    return { success: `Sale of ₹${amount} recorded.` };
  }

  if (op === "queue.adjust") {
    const adjustment = z
      .number()
      .int()
      .min(-20)
      .max(-1)
      .parse(Number(val(f, "adjustment")));
    const reason = val(f, "reason").slice(0, 200) || "Manual correction";

    // Compute current queue inside same tx
    const allEvents = await tx.queueEvent.findMany({
      where: { tenantId, branchId },
      select: { kind: true, quantity: true },
    });
    const served = allEvents.filter((e) => e.kind === "service_complete").length;
    const netAdditions = allEvents
      .filter((e) => e.kind !== "service_complete")
      .reduce((s, e) => s + (e.quantity ?? 1), 0);
    const currentQueue = Math.max(0, netAdditions - served);

    if (currentQueue + adjustment < 0) {
      throw new Error(
        `Cannot reduce queue below zero (current: ${currentQueue}, adjustment: ${adjustment}).`,
      );
    }

    const newCount = currentQueue + adjustment;

    await tx.queueEvent.create({
      data: {
        tenantId,
        branchId,
        kind: "queue_adjust",
        quantity: adjustment,
        recordedBy: ctx.userId,
        ref: reason,
      },
    });
    await tx.activityEvent.create({
      data: {
        tenantId,
        branchId,
        kind: "queue_adjust",
        detail: `Queue corrected from ${currentQueue} to ${newCount}. Reason: ${reason}`,
      },
    });
    await audit(tx, ctx.userId, tenantId, op, branchId);
    return { success: `Queue adjusted to ${newCount}.` };
  }

  throw new Error("Unknown paddlecraft operation");
}

import { z } from "zod";
import type { Tx } from "./db";
import { audit } from "./db";
import type { TenantContext } from "./auth";
import type { Permission } from "./permissions";
import { permitted } from "./operation-access";

export const paddlecraftPermissions: Record<string, Permission> = {
  "shop.open": "settings.manage",
  "shop.close": "settings.manage",
  "queue.customerIn": "dashboard.view",
  "queue.serviceComplete": "dashboard.view",
};

const val = (f: FormData, k: string) => String(f.get(k) ?? "");

export async function runPaddlecraft(
  tx: Tx,
  ctx: TenantContext,
  op: string,
  f: FormData,
) {
  permitted(ctx, paddlecraftPermissions[op]);
  const tenantId = ctx.tenant.id;
  const branchId = z.string().cuid().parse(val(f, "branchId"));

  // Verify branch belongs to tenant
  await tx.branch.findUniqueOrThrow({ where: { tenantId_id: { tenantId, id: branchId } } });

  if (op === "shop.open") {
    await tx.shopState.upsert({
      where: { tenantId_branchId: { tenantId, branchId } },
      create: { tenantId, branchId, status: "open", reopenAt: null, closedReason: "" },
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
      // Parse in salon timezone (Asia/Kolkata default for ₹ — tenant tz will be configurable)
      reopenAt = new Date(raw + ":00.000Z");
      if (isNaN(reopenAt.getTime()) || reopenAt <= now)
        throw new Error("Reopen time must be in the future.");
    }
    // "day" leaves reopenAt null

    const reason =
      { "2h": "Closed — reopening in 2 hours", "4h": "Closed — reopening in 4 hours", custom: "Closed — custom reopen scheduled", day: "Closed for the day" }[closeMode] ?? "Closed";

    await tx.shopState.upsert({
      where: { tenantId_branchId: { tenantId, branchId } },
      create: { tenantId, branchId, status: "closed", reopenAt, closedReason: reason },
      update: { status: "closed", reopenAt, closedReason: reason },
    });
    await tx.activityEvent.create({
      data: { tenantId, branchId, kind: "shop_closed", detail: reason },
    });
    await audit(tx, ctx.userId, tenantId, op, branchId);
    return { success: "Shop is now closed." };
  }

  if (op === "queue.customerIn") {
    await tx.queueEvent.create({
      data: { tenantId, branchId, kind: "customer_in", recordedBy: ctx.userId },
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
    const ref = `SVC-${Date.now()}`;
    await tx.queueEvent.create({
      data: {
        tenantId,
        branchId,
        kind: "service_complete",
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

  throw new Error("Unknown paddlecraft operation");
}

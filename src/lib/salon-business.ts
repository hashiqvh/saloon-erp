import { z } from "zod";
import { randomUUID } from "node:crypto";
import type { Tx } from "./db";
import type { TenantContext } from "./auth";
import type { Permission } from "./permissions";
import { checkBranch, checkCustomer, permitted } from "./operation-access";
import { decimal } from "./billing";
import { account, postMoney, openPeriod, today } from "./finance-ledger";
import { bookingDate } from "./slots";
export const businessPermissions: Record<string, Permission> = {
  "stock.item": "inventory.manage",
  "stock.move": "inventory.manage",
  "wedding.create": "appointments.manage",
  "wedding.status": "appointments.manage",
  "payroll.request": "payroll.manage",
  "payroll.review": "payroll.approve",
  "payroll.pay": "payroll.manage",
  "schedule.hours": "appointments.manage",
  "schedule.block": "appointments.manage",
  "schedule.unblock": "appointments.manage",
  "salon.combo": "services.manage",
};
const str = (f: FormData, k: string) => String(f.get(k) ?? "").trim();
const id = (f: FormData, k = "id") =>
  z.string().min(1).max(100).parse(str(f, k));
const amount = (f: FormData, k: string) =>
  z
    .string()
    .regex(/^\d{1,9}(\.\d{1,2})?$/)
    .parse(str(f, k));
export async function outstandingAdvance(
  tx: Tx,
  tenantId: string,
  employeeId: string,
) {
  const paid = await tx.payrollRecord.findMany({
    where: { tenantId, employeeId, status: "paid" },
  });
  return paid.reduce(
    (sum, r) =>
      r.kind === "advance" ? sum.plus(r.net) : sum.minus(r.deduction),
    decimal(0),
  );
}
export async function runBusiness(
  tx: Tx,
  ctx: TenantContext,
  op: string,
  f: FormData,
) {
  permitted(ctx, businessPermissions[op]);
  const tenantId = ctx.tenant.id;
  if (op === "salon.combo") {
    const ids = z
      .array(z.string().min(1))
      .min(2)
      .max(15)
      .parse(f.getAll("serviceIds"));
    if (new Set(ids).size !== ids.length)
      throw new Error("Select each treatment once.");
    const services = await tx.service.findMany({
      where: { tenantId, id: { in: ids }, active: true, kind: "single" },
    });
    if (services.length !== ids.length)
      throw new Error("Choose treatments from this salon.");
    const durationMinutes = services.reduce((n, s) => n + s.durationMinutes, 0);
    if (durationMinutes > 480)
      throw new Error("A combo cannot exceed eight hours.");
    const components = services.map(
      (s) => `${s.name} (${s.durationMinutes} min)`,
    );
    await tx.service.create({
      data: {
        tenantId,
        name: id(f, "name"),
        category: "Combo packages",
        kind: "single",
        serviceFee: amount(f, "price"),
        governmentFee: 0,
        otherFee: 0,
        estimatedCost: 0,
        checklist: components,
        durationMinutes,
        comboItems: services.map((s) => ({
          serviceId: s.id,
          name: s.name,
          minutes: s.durationMinutes,
          price: s.serviceFee.toFixed(2),
        })),
      },
    });
  } else if (op === "stock.item") {
    const branchId = id(f, "branchId");
    await checkBranch(tx, ctx, branchId);
    await tx.stockItem.create({
      data: {
        tenantId,
        branchId,
        sku: id(f, "sku"),
        name: id(f, "name"),
        unit: id(f, "unit"),
        retailPrice: amount(f, "retailPrice"),
        reorderLevel: z
          .string()
          .regex(/^\d{1,9}(\.\d{1,3})?$/)
          .parse(str(f, "reorderLevel")),
      },
    });
  } else if (op === "stock.move") {
    const item = await tx.stockItem.findUniqueOrThrow({
      where: { tenantId_id: { tenantId, id: id(f, "itemId") } },
    });
    const date = bookingDate(str(f, "date"));
    await openPeriod(tx, ctx, item.branchId, date);
    const quantity = decimal(
      z
        .string()
        .regex(/^-?\d{1,9}(\.\d{1,3})?$/)
        .parse(str(f, "quantity")),
    );
    const kind = z
      .enum(["received", "used", "sold", "adjustment"])
      .parse(str(f, "kind"));
    if (
      quantity.eq(0) ||
      (kind === "received" && quantity.lt(0)) ||
      (["used", "sold"].includes(kind) && quantity.gt(0))
    )
      throw new Error(
        "Receive positive quantities; use or sell negative quantities.",
      );
    const sum = await tx.stockMovement.aggregate({
      where: { tenantId, itemId: item.id },
      _sum: { quantity: true },
    });
    if (
      decimal(sum._sum.quantity ?? 0)
        .plus(quantity)
        .lt(0)
    )
      throw new Error("Insufficient stock. Stock cannot become negative.");
    await tx.stockMovement.create({
      data: {
        tenantId,
        branchId: item.branchId,
        itemId: item.id,
        quantity: quantity.toFixed(3),
        kind,
        date,
        reason: z.string().min(1).max(500).parse(str(f, "reason")),
        createdBy: ctx.userId,
      },
    });
  } else if (op === "wedding.create") {
    const branchId = id(f, "branchId");
    await checkBranch(tx, ctx, branchId);
    const customerId = id(f, "customerId");
    await checkCustomer(tx, ctx, customerId);
    await tx.weddingBooking.create({
      data: {
        tenantId,
        branchId,
        customerId,
        eventDate: bookingDate(str(f, "eventDate")),
        readyAt: z
          .string()
          .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
          .parse(str(f, "readyAt")),
        venue: id(f, "venue"),
        guests: z.coerce.number().int().min(1).max(500).parse(str(f, "guests")),
        estimate: amount(f, "estimate"),
        notes: z.string().max(2000).parse(str(f, "notes")),
        createdBy: ctx.userId,
      },
    });
  } else if (op === "wedding.status") {
    const w = await tx.weddingBooking.findUniqueOrThrow({
      where: { tenantId_id: { tenantId, id: id(f) } },
    });
    await checkBranch(tx, ctx, w.branchId);
    const status = z
      .enum(["confirmed", "completed", "cancelled"])
      .parse(str(f, "status"));
    const allowed: Record<string, string[]> = {
      inquiry: ["confirmed", "cancelled"],
      confirmed: ["completed", "cancelled"],
    };
    if (!allowed[w.status]?.includes(status))
      throw new Error("Invalid wedding booking transition.");
    const reservations = await tx.appointment.findMany({
      where: {
        tenantId,
        weddingId: w.id,
        status: { notIn: ["cancelled", "no_show"] },
      },
    });
    if (status === "confirmed" && !reservations.length)
      throw new Error(
        "Reserve at least one stylist appointment before confirming.",
      );
    if (
      status === "completed" &&
      reservations.some((a) => a.status !== "completed")
    )
      throw new Error("Complete the linked treatments first.");
    if (status === "cancelled") {
      if (
        reservations.some((a) => ["completed", "in_service"].includes(a.status))
      )
        throw new Error(
          "An event with started treatments cannot be cancelled.",
        );
      await tx.appointment.updateMany({
        where: {
          tenantId,
          weddingId: w.id,
          status: { in: ["booked", "arrived"] },
        },
        data: { status: "cancelled" },
      });
    }
    await tx.weddingBooking.update({ where: { id: w.id }, data: { status } });
  } else if (op === "schedule.hours") {
    const branchId = id(f, "branchId");
    await checkBranch(tx, ctx, branchId);
    const minutes = (k: string) => {
      const t = z
        .string()
        .regex(/^([01]\d|2[0-3]):[0-5]\d$/)
        .parse(str(f, k));
      return Number(t.slice(0, 2)) * 60 + Number(t.slice(3));
    };
    const openMinute = minutes("open"),
      closeMinute = minutes("close");
    if (closeMinute <= openMinute)
      throw new Error("Closing must follow opening on the same day.");
    const closedWeekdays = z
      .array(z.coerce.number().int().min(0).max(6))
      .parse(f.getAll("closedWeekdays"));
    await tx.salonHours.upsert({
      where: { tenantId_branchId: { tenantId, branchId } },
      create: { tenantId, branchId, openMinute, closeMinute, closedWeekdays },
      update: { openMinute, closeMinute, closedWeekdays },
    });
  } else if (op === "schedule.block") {
    const employee = await tx.employee.findUniqueOrThrow({
      where: { tenantId_id: { tenantId, id: id(f, "employeeId") } },
    });
    await checkBranch(tx, ctx, employee.branchId);
    const startsAt = z.date().parse(new Date(str(f, "startsAt") + "+04:00")),
      endsAt = z.date().parse(new Date(str(f, "endsAt") + "+04:00"));
    if (endsAt <= startsAt) throw new Error("End must follow start.");
    if (
      await tx.appointment.count({
        where: {
          tenantId,
          employeeId: employee.id,
          status: { notIn: ["cancelled", "no_show"] },
          startsAt: { lt: endsAt },
          endsAt: { gt: startsAt },
        },
      })
    )
      throw new Error(
        "Move or cancel this stylist’s appointments before blocking this time.",
      );
    await tx.staffBlock.create({
      data: {
        tenantId,
        branchId: employee.branchId,
        employeeId: employee.id,
        startsAt,
        endsAt,
        reason: id(f, "reason"),
      },
    });
  } else if (op === "schedule.unblock") {
    const b = await tx.staffBlock.findUniqueOrThrow({
      where: { tenantId_id: { tenantId, id: id(f) } },
    });
    await checkBranch(tx, ctx, b.branchId);
    await tx.staffBlock.delete({ where: { id: b.id } });
  } else if (op === "payroll.request") {
    const employee = await tx.employee.findUniqueOrThrow({
      where: {
        tenantId_id: { tenantId, id: id(f, "employeeId") },
        active: true,
      },
    });
    await checkBranch(tx, ctx, employee.branchId);
    const kind = z.enum(["salary", "advance"]).parse(str(f, "kind"));
    const gross = decimal(amount(f, "gross")),
      deduction = decimal(amount(f, "deduction") || "0");
    if (
      gross.lte(0) ||
      deduction.gt(gross) ||
      (kind === "advance" && !deduction.eq(0))
    )
      throw new Error(
        "Enter a positive amount and valid salary advance deduction.",
      );
    if (deduction.gt(await outstandingAdvance(tx, tenantId, employee.id)))
      throw new Error(
        "Deduction exceeds this employee’s outstanding advances.",
      );
    const period = z
      .string()
      .regex(/^\d{4}-(0[1-9]|1[0-2])$/)
      .parse(str(f, "period"));
    await tx.payrollRecord.create({
      data: {
        tenantId,
        branchId: employee.branchId,
        employeeId: employee.id,
        kind,
        period,
        gross: gross.toFixed(2),
        deduction: deduction.toFixed(2),
        net: gross.minus(deduction).toFixed(2),
        requestedBy: ctx.userId,
        reason: id(f, "reason"),
      },
    });
  } else if (op === "payroll.review" || op === "payroll.pay") {
    const p = await tx.payrollRecord.findUniqueOrThrow({
      where: { tenantId_id: { tenantId, id: id(f) } },
    });
    await checkBranch(tx, ctx, p.branchId);
    if (op === "payroll.review") {
      if (p.status !== "submitted")
        throw new Error("This request has already been reviewed.");
      const reason = z.string().min(1).max(500).parse(str(f, "reason"));
      if (
        p.requestedBy === ctx.userId &&
        (!ctx.role.owner || str(f, "ownerOverride") !== "true")
      )
        throw new Error(
          "Another approver must review this request, or an owner must explicitly override with a reason.",
        );
      const status = z.enum(["approved", "rejected"]).parse(str(f, "status"));
      await tx.payrollRecord.update({
        where: { id: p.id },
        data: { status, reviewedBy: ctx.userId, reviewReason: reason },
      });
    } else {
      if (p.status !== "approved")
        throw new Error(
          "Only approved salary or advance requests can be paid.",
        );
      if (p.deduction.gt(await outstandingAdvance(tx, tenantId, p.employeeId)))
        throw new Error(
          "The outstanding advance balance changed. This deduction is too large.",
        );
      const a = await account(tx, ctx, id(f, "accountId"));
      if (a.central || a.branchId !== p.branchId)
        throw new Error("Choose an account for the employee’s branch.");
      const date = bookingDate(str(f, "date"));
      await openPeriod(tx, ctx, p.branchId, date);
      if (p.net.gt(0))
        await postMoney(tx, ctx, {
          accountId: a.id,
          amount: p.net.negated().toFixed(2),
          date,
          sourceType: p.kind === "advance" ? "staffAdvance" : "staffSalary",
          sourceId: p.id,
          reason: `${p.kind} ${p.period}`,
        });
      await tx.payrollRecord.update({
        where: { id: p.id },
        data: { status: "paid", paidOn: date, accountId: a.id },
      });
    }
  } else throw new Error("Unknown business operation");
  return { success: "Changes saved." };
}

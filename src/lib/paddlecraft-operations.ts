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
  "service.create": "settings.manage",
  "service.update": "settings.manage",
  "service.deactivate": "settings.manage",
  "service.togglePublic": "settings.manage",
  "employee.create": "settings.manage",
  "employee.update": "settings.manage",
  "employee.deactivate": "settings.manage",
  "hours.save": "settings.manage",
  "whatsapp.save": "settings.manage",
  "account.changePassword": "dashboard.view",
  "branch.create": "settings.manage",
  "branch.update": "settings.manage",
  "branch.deactivate": "settings.manage",
  "domain.save": "settings.manage",
  "bookingSettings.save": "settings.manage",
  "appointment.checkIn": "dashboard.view",
  "appointment.startService": "dashboard.view",
  "appointment.complete": "dashboard.view",
  "appointment.recordPayment": "dashboard.view",
  "appointment.cancel": "dashboard.view",
  "appointment.noShow": "dashboard.view",
  "appointment.reschedule": "dashboard.view",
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

  // ── Service operations ─────────────────────────────────────────────────────

  if (op === "service.create") {
    const name = z.string().min(1).max(120).parse(val(f, "name"));
    const category = z.string().min(1).max(60).parse(val(f, "category"));
    const serviceFee = z
      .string()
      .regex(/^\d{1,9}(\.\d{1,2})?$/)
      .parse(val(f, "serviceFee") || "0");
    const durationMinutes = z.coerce
      .number()
      .int()
      .min(5)
      .max(480)
      .parse(val(f, "durationMinutes") || "60");
    const arabicName = val(f, "arabicName");
    await tx.service.create({
      data: {
        tenantId,
        name,
        arabicName,
        category,
        serviceFee,
        governmentFee: "0",
        otherFee: "0",
        estimatedCost: "0",
        durationMinutes,
        active: true,
        kind: "single",
      },
    });
    await audit(tx, ctx.userId, tenantId, op, name);
    return { success: "Service created." };
  }

  if (op === "service.update") {
    const serviceId = z.string().cuid().parse(val(f, "serviceId"));
    const name = z.string().min(1).max(120).parse(val(f, "name"));
    const category = z.string().min(1).max(60).parse(val(f, "category"));
    const serviceFee = z
      .string()
      .regex(/^\d{1,9}(\.\d{1,2})?$/)
      .parse(val(f, "serviceFee") || "0");
    const durationMinutes = z.coerce
      .number()
      .int()
      .min(5)
      .max(480)
      .parse(val(f, "durationMinutes") || "60");
    const arabicName = val(f, "arabicName");
    await tx.service.update({
      where: { tenantId_id: { tenantId, id: serviceId } },
      data: { name, arabicName, category, serviceFee, durationMinutes },
    });
    await audit(tx, ctx.userId, tenantId, op, serviceId);
    return { success: "Service updated." };
  }

  if (op === "service.deactivate") {
    const serviceId = z.string().cuid().parse(val(f, "serviceId"));
    await tx.service.update({
      where: { tenantId_id: { tenantId, id: serviceId } },
      data: { active: false },
    });
    await audit(tx, ctx.userId, tenantId, op, serviceId);
    return { success: "Service deactivated." };
  }

  if (op === "service.togglePublic") {
    const serviceId = z.string().cuid().parse(val(f, "serviceId"));
    const current = await tx.service.findUniqueOrThrow({
      where: { tenantId_id: { tenantId, id: serviceId } },
      select: { publicVisible: true },
    });
    await tx.service.update({
      where: { tenantId_id: { tenantId, id: serviceId } },
      data: { publicVisible: !current.publicVisible },
    });
    await audit(tx, ctx.userId, tenantId, op, serviceId);
    return { success: "Service visibility updated." };
  }

  // ── Employee operations ────────────────────────────────────────────────────

  if (op === "employee.create") {
    const name = z.string().min(1).max(120).parse(val(f, "name"));
    const jobTitle = z.string().min(1).max(80).parse(val(f, "jobTitle"));
    const branchIdEmp = z.string().cuid().parse(val(f, "branchId"));
    const phone = val(f, "phone");
    const email = val(f, "email");
    // Auto-generate staff number
    const count = await tx.employee.count({ where: { tenantId } });
    const staffNumber = `EMP${String(count + 1).padStart(3, "0")}`;
    await tx.employee.create({
      data: {
        tenantId,
        branchId: branchIdEmp,
        name,
        jobTitle,
        phone,
        email,
        staffNumber,
        active: true,
      },
    });
    await audit(tx, ctx.userId, tenantId, op, name);
    return { success: "Staff member added." };
  }

  if (op === "employee.update") {
    const employeeId = z.string().cuid().parse(val(f, "employeeId"));
    const name = z.string().min(1).max(120).parse(val(f, "name"));
    const jobTitle = z.string().min(1).max(80).parse(val(f, "jobTitle"));
    const phone = val(f, "phone");
    const email = val(f, "email");
    await tx.employee.update({
      where: { tenantId_id: { tenantId, id: employeeId } },
      data: { name, jobTitle, phone, email },
    });
    await audit(tx, ctx.userId, tenantId, op, employeeId);
    return { success: "Staff member updated." };
  }

  if (op === "employee.deactivate") {
    const employeeId = z.string().cuid().parse(val(f, "employeeId"));
    await tx.employee.update({
      where: { tenantId_id: { tenantId, id: employeeId } },
      data: { active: false },
    });
    await audit(tx, ctx.userId, tenantId, op, employeeId);
    return { success: "Staff member deactivated." };
  }

  // ── Hours operation ────────────────────────────────────────────────────────

  if (op === "hours.save") {
    const branchIdH = z.string().cuid().parse(val(f, "branchId"));
    const openMinute = z.coerce
      .number()
      .int()
      .min(0)
      .max(1439)
      .parse(val(f, "openMinute") || "540");
    const closeMinute = z.coerce
      .number()
      .int()
      .min(0)
      .max(1439)
      .parse(val(f, "closeMinute") || "1260");
    const closedWeekdaysRaw = val(f, "closedWeekdays");
    const closedWeekdays = closedWeekdaysRaw
      ? closedWeekdaysRaw
          .split(",")
          .map(Number)
          .filter((n) => n >= 0 && n <= 6)
      : [];
    const minWaitMinutes = z.coerce
      .number()
      .int()
      .min(1)
      .max(120)
      .parse(val(f, "minWaitMinutes") || "3");
    await tx.salonHours.upsert({
      where: { tenantId_branchId: { tenantId, branchId: branchIdH } },
      create: {
        tenantId,
        branchId: branchIdH,
        openMinute,
        closeMinute,
        closedWeekdays,
      },
      update: { openMinute, closeMinute, closedWeekdays },
    });
    // Also persist minWaitMinutes on the branch itself
    await tx.branch.updateMany({
      where: { tenantId, id: branchIdH },
      data: { minWaitMinutes },
    });
    await audit(tx, ctx.userId, tenantId, op, branchIdH);
    return { success: "Business hours updated." };
  }

  // ── Branch operations ──────────────────────────────────────────────────────

  if (op === "branch.create") {
    const name = z.string().min(1).max(120).parse(val(f, "name"));
    const address = val(f, "address").slice(0, 200);
    const phone = val(f, "phone").slice(0, 30);
    // Auto-generate a unique code from the name
    const baseCode = name
      .toUpperCase()
      .replace(/[^A-Z0-9]/g, "")
      .slice(0, 6) || "BR";
    const count = await tx.branch.count({ where: { tenantId } });
    const code = `${baseCode}${count + 1}`;
    await tx.branch.create({
      data: { tenantId, name, address, phone, code, active: true },
    });
    await audit(tx, ctx.userId, tenantId, op, name);
    return { success: "Branch created." };
  }

  if (op === "branch.update") {
    const branchIdB = z.string().cuid().parse(val(f, "branchId"));
    const name = z.string().min(1).max(120).parse(val(f, "name"));
    const address = val(f, "address").slice(0, 200);
    const phone = val(f, "phone").slice(0, 30);
    await tx.branch.updateMany({
      where: { tenantId, id: branchIdB },
      data: { name, address, phone },
    });
    await audit(tx, ctx.userId, tenantId, op, branchIdB);
    return { success: "Branch updated." };
  }

  if (op === "branch.deactivate") {
    const branchIdB = z.string().cuid().parse(val(f, "branchId"));
    // Prevent deactivating the last active branch
    const activeBranches = await tx.branch.count({
      where: { tenantId, active: true },
    });
    if (activeBranches <= 1) {
      return { error: "Cannot deactivate the last active branch." };
    }
    await tx.branch.updateMany({
      where: { tenantId, id: branchIdB },
      data: { active: false },
    });
    await audit(tx, ctx.userId, tenantId, op, branchIdB);
    return { success: "Branch deactivated." };
  }

  // ── WhatsApp operation ─────────────────────────────────────────────────────

  if (op === "whatsapp.save") {
    const whatsapp = z.string().max(30).parse(val(f, "whatsapp"));
    await tx.tenant.update({
      where: { id: tenantId },
      data: { whatsapp: whatsapp || null },
    });
    await audit(tx, ctx.userId, tenantId, op, tenantId);
    return { success: "WhatsApp number saved." };
  }

  // ── Custom domain operation ────────────────────────────────────────────────

  if (op === "domain.save") {
    return { error: "Custom domains are managed by the platform owner under Websites. Domain ownership must be verified before activation." };
  }

  // ── Account operation ──────────────────────────────────────────────────────

  if (op === "account.changePassword") {
    const { hashPassword, verifyPassword } = await import("./crypto");
    const current = z.string().min(1).parse(val(f, "current"));
    const next = z.string().min(8).max(100).parse(val(f, "next"));
    const user = await tx.user.findUniqueOrThrow({
      where: { id: ctx.userId },
      select: { password: true },
    });
    if (!verifyPassword(current, user.password))
      throw new Error("Current password is incorrect.");
    await tx.user.update({
      where: { id: ctx.userId },
      data: { password: hashPassword(next) },
    });
    await audit(tx, ctx.userId, tenantId, op, ctx.userId);
    return { success: "Password changed successfully." };
  }

  // ── Queue / shop ops (require a valid branchId in this tenant) ─────────────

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
    return { success: "Customer added to bookings." };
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
    const bookingsWaiting = Math.max(0, netAdditions - served);

    if (bookingsWaiting <= 0) {
      return { error: "No active bookings. Add a Customer In first." };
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
    return { success: `Bookings adjusted to ${newCount}.` };
  }

  // ── Booking Settings operation ─────────────────────────────────────────────

  if (op === "bookingSettings.save") {
    const branchIdBS = z.string().cuid().parse(val(f, "branchId"));
    const onlineBookingEnabled = val(f, "onlineBookingEnabled") === "true";
    const advanceDays = z.coerce.number().int().min(1).max(60).parse(val(f, "advanceDays") || "7");
    const sameDayEnabled = val(f, "sameDayEnabled") === "true";
    const slotIntervalMinutes = z.coerce.number().int().min(5).max(120).parse(val(f, "slotIntervalMinutes") || "30");
    const bufferMinutes = z.coerce.number().int().min(0).max(60).parse(val(f, "bufferMinutes") || "5");
    const autoConfirm = val(f, "autoConfirm") === "true";
    await tx.bookingSettings.upsert({
      where: { tenantId_branchId: { tenantId, branchId: branchIdBS } },
      create: {
        tenantId,
        branchId: branchIdBS,
        onlineBookingEnabled,
        advanceDays,
        sameDayEnabled,
        slotIntervalMinutes,
        bufferMinutes,
        autoConfirm,
      },
      update: {
        onlineBookingEnabled,
        advanceDays,
        sameDayEnabled,
        slotIntervalMinutes,
        bufferMinutes,
        autoConfirm,
      },
    });
    await audit(tx, ctx.userId, tenantId, op, branchIdBS);
    return { success: "Booking settings saved." };
  }

  // ── Appointment operations ─────────────────────────────────────────────────

  if (op === "appointment.checkIn") {
    const appointmentId = z.string().cuid().parse(val(f, "appointmentId"));
    const branchIdCI = z.string().cuid().parse(val(f, "branchId"));
    const appt = await tx.appointment.findUniqueOrThrow({
      where: { tenantId_id: { tenantId, id: appointmentId } },
      select: { status: true, bookingRef: true, customerName: true },
    });
    if (!["CONFIRMED", "ARRIVED"].includes(appt.status)) {
      return { error: "Appointment is not in a check-in-able state." };
    }
    // Update to WAITING and write a queue event (no duplicate walk-in)
    await tx.appointment.update({
      where: { tenantId_id: { tenantId, id: appointmentId } },
      data: { status: "WAITING", updatedAt: new Date() },
    });
    await tx.queueEvent.create({
      data: {
        tenantId,
        branchId: branchIdCI,
        kind: "customer_in",
        quantity: 1,
        ref: appt.bookingRef,
        recordedBy: ctx.userId,
      },
    });
    await tx.activityEvent.create({
      data: {
        tenantId,
        branchId: branchIdCI,
        kind: "appointment_checkin",
        detail: `${appt.customerName} checked in (${appt.bookingRef})`,
      },
    });
    await audit(tx, ctx.userId, tenantId, op, appointmentId);
    return { success: "Customer checked in." };
  }

  if (op === "appointment.startService") {
    const appointmentId = z.string().cuid().parse(val(f, "appointmentId"));
    const appt = await tx.appointment.findUniqueOrThrow({
      where: { tenantId_id: { tenantId, id: appointmentId } },
      select: { status: true, branchId: true, customerName: true, bookingRef: true },
    });
    if (!["ARRIVED", "WAITING", "CONFIRMED"].includes(appt.status)) {
      return { error: "Appointment cannot be started from its current status." };
    }
    await tx.appointment.update({
      where: { tenantId_id: { tenantId, id: appointmentId } },
      data: { status: "IN_SERVICE", updatedAt: new Date() },
    });
    await tx.activityEvent.create({
      data: {
        tenantId,
        branchId: appt.branchId,
        kind: "appointment_started",
        detail: `Service started for ${appt.customerName} (${appt.bookingRef})`,
      },
    });
    await audit(tx, ctx.userId, tenantId, op, appointmentId);
    return { success: "Service started." };
  }

  if (op === "appointment.complete") {
    const appointmentId = z.string().cuid().parse(val(f, "appointmentId"));
    const appt = await tx.appointment.findUniqueOrThrow({
      where: { tenantId_id: { tenantId, id: appointmentId } },
      select: { status: true, branchId: true, customerName: true, bookingRef: true, totalAmount: true },
    });
    if (appt.status !== "IN_SERVICE") {
      return { error: "Only IN_SERVICE appointments can be completed." };
    }
    await tx.appointment.update({
      where: { tenantId_id: { tenantId, id: appointmentId } },
      data: { status: "PAYMENT_PENDING", updatedAt: new Date() },
    });
    await tx.activityEvent.create({
      data: {
        tenantId,
        branchId: appt.branchId,
        kind: "appointment_completed",
        detail: `Services completed for ${appt.customerName} (${appt.bookingRef})`,
      },
    });
    await audit(tx, ctx.userId, tenantId, op, appointmentId);
    return { success: "Services completed. Awaiting payment." };
  }

  if (op === "appointment.recordPayment") {
    const appointmentId = z.string().cuid().parse(val(f, "appointmentId"));
    const branchIdRP = z.string().cuid().parse(val(f, "branchId"));
    const amountRaw = val(f, "amount");
    const amount = z
      .string()
      .regex(/^\d{1,9}(\.\d{1,2})?$/, "Invalid amount")
      .parse(amountRaw || "0");
    const requestKey = val(f, "requestKey");

    const appt = await tx.appointment.findUniqueOrThrow({
      where: { tenantId_id: { tenantId, id: appointmentId } },
      select: { status: true, bookingRef: true, customerName: true, totalAmount: true },
    });
    if (appt.status !== "PAYMENT_PENDING") {
      return { error: "Payment can only be recorded for PAYMENT_PENDING appointments." };
    }

    // Idempotency check using requestKey
    if (requestKey) {
      const existing = await tx.queueEvent.findFirst({
        where: { tenantId, ref: requestKey, kind: "service_complete" },
      });
      if (existing) return { success: "Payment already recorded." };
    }

    await Promise.all([
      tx.appointment.update({
        where: { tenantId_id: { tenantId, id: appointmentId } },
        data: { status: "COMPLETED", paymentStatus: "PAID", updatedAt: new Date() },
      }),
      tx.queueEvent.create({
        data: {
          tenantId,
          branchId: branchIdRP,
          kind: "service_complete",
          quantity: 1,
          amountPaid: amount,
          ref: requestKey || appt.bookingRef,
          recordedBy: ctx.userId,
        },
      }),
      tx.activityEvent.create({
        data: {
          tenantId,
          branchId: branchIdRP,
          kind: "appointment_paid",
          detail: `Payment recorded for ${appt.customerName} (${appt.bookingRef}) — ₹${amount}`,
        },
      }),
    ]);
    await audit(tx, ctx.userId, tenantId, op, appointmentId);
    return { success: "Payment recorded." };
  }

  if (op === "appointment.cancel") {
    const appointmentId = z.string().cuid().parse(val(f, "appointmentId"));
    const appt = await tx.appointment.findUniqueOrThrow({
      where: { tenantId_id: { tenantId, id: appointmentId } },
      select: { status: true, branchId: true, customerName: true, bookingRef: true },
    });
    if (["COMPLETED", "CANCELLED", "NO_SHOW"].includes(appt.status)) {
      return { error: "Appointment is already in a terminal state." };
    }
    await tx.appointment.update({
      where: { tenantId_id: { tenantId, id: appointmentId } },
      data: { status: "CANCELLED", updatedAt: new Date() },
    });
    await tx.activityEvent.create({
      data: {
        tenantId,
        branchId: appt.branchId,
        kind: "appointment_cancelled",
        detail: `Appointment cancelled for ${appt.customerName} (${appt.bookingRef})`,
      },
    });
    await audit(tx, ctx.userId, tenantId, op, appointmentId);
    return { success: "Appointment cancelled." };
  }

  if (op === "appointment.noShow") {
    const appointmentId = z.string().cuid().parse(val(f, "appointmentId"));
    const appt = await tx.appointment.findUniqueOrThrow({
      where: { tenantId_id: { tenantId, id: appointmentId } },
      select: { status: true, branchId: true, customerName: true, bookingRef: true },
    });
    if (!["CONFIRMED", "ARRIVED"].includes(appt.status)) {
      return { error: "No-show can only be marked for CONFIRMED or ARRIVED appointments." };
    }
    await tx.appointment.update({
      where: { tenantId_id: { tenantId, id: appointmentId } },
      data: { status: "NO_SHOW", updatedAt: new Date() },
    });
    await tx.activityEvent.create({
      data: {
        tenantId,
        branchId: appt.branchId,
        kind: "appointment_noshow",
        detail: `No-show: ${appt.customerName} (${appt.bookingRef})`,
      },
    });
    await audit(tx, ctx.userId, tenantId, op, appointmentId);
    return { success: "Marked as no-show." };
  }

  if (op === "appointment.reschedule") {
    const appointmentId = z.string().cuid().parse(val(f, "appointmentId"));
    const newDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/).parse(val(f, "appointmentDate"));
    const newStartTime = z.coerce.number().int().min(0).max(1439).parse(val(f, "startTime"));
    const appt = await tx.appointment.findUniqueOrThrow({
      where: { tenantId_id: { tenantId, id: appointmentId } },
      select: {
        status: true, branchId: true, customerName: true, bookingRef: true,
        totalDuration: true, services: { select: { serviceId: true } },
      },
    });
    if (["COMPLETED", "CANCELLED", "NO_SHOW", "IN_SERVICE"].includes(appt.status)) {
      return { error: "Cannot reschedule an appointment in its current state." };
    }
    // Re-validate availability (excluding current appointment)
    const { getAvailableSlots } = await import("./availability");
    const serviceIds = appt.services.map((s) => s.serviceId);
    const slots = await getAvailableSlots(tx, tenantId, appt.branchId, serviceIds, newDate);
    const matchedSlot = slots.find((s) => s.startTime === newStartTime);
    if (!matchedSlot) {
      return { error: "The selected slot is no longer available. Please choose another time." };
    }
    const newEndTime = matchedSlot.endTime;
    await tx.appointment.update({
      where: { tenantId_id: { tenantId, id: appointmentId } },
      data: {
        appointmentDate: newDate,
        startTime: newStartTime,
        endTime: newEndTime,
        assignedStaffId: matchedSlot.staffId,
        status: "CONFIRMED",
        updatedAt: new Date(),
      },
    });
    await tx.activityEvent.create({
      data: {
        tenantId,
        branchId: appt.branchId,
        kind: "appointment_rescheduled",
        detail: `Appointment rescheduled for ${appt.customerName} (${appt.bookingRef}) to ${newDate}`,
      },
    });
    await audit(tx, ctx.userId, tenantId, op, appointmentId);
    return { success: "Appointment rescheduled." };
  }

  throw new Error("Unknown paddlecraft operation");
}

import { validateSlot } from "./slots";
import { z } from "zod";
import type { Tx } from "./db";
import { audit } from "./db";
import type { TenantContext } from "./auth";
import type { Permission } from "./permissions";
import { checkBranch, checkCustomer, permitted } from "./operation-access";
export const salonPermissions: Record<string, Permission> = {
  "appointment.create": "appointments.manage",
  "appointment.status": "appointments.manage",
  "salon.service": "services.manage",
};
export const appointmentTransitions: Record<string, string[]> = {
  booked: ["arrived", "cancelled", "no_show"],
  arrived: ["in_service", "cancelled"],
  in_service: ["completed"],
  completed: [],
  cancelled: [],
  no_show: [],
};
const value = (f: FormData, key: string) => String(f.get(key) ?? "");
const required = (f: FormData, key: string) =>
  z.string().trim().min(1).max(100).parse(value(f, key));
export async function runSalon(
  tx: Tx,
  ctx: TenantContext,
  op: string,
  f: FormData,
) {
  permitted(ctx, salonPermissions[op]);
  const tenantId = ctx.tenant.id;
  let recordId = "";
  if (op === "salon.service") {
    const data = {
      name: required(f, "name"),
      category: required(f, "category"),
      serviceFee: z
        .string()
        .regex(/^\d{1,9}(\.\d{1,2})?$/)
        .parse(value(f, "price")),
      durationMinutes: z.coerce
        .number()
        .int()
        .min(5)
        .max(480)
        .parse(value(f, "durationMinutes")),
    };
    const id = value(f, "id");
    if (id) {
      const service = await tx.service.findUniqueOrThrow({
        where: { tenantId_id: { tenantId, id } },
      });
      if (service.kind !== "single")
        throw new Error("Use the package editor for this service.");
      await tx.service.update({
        where: { tenantId_id: { tenantId, id } },
        data,
      });
      recordId = id;
    } else {
      recordId = (
        await tx.service.create({
          data: {
            tenantId,
            ...data,
            governmentFee: 0,
            otherFee: 0,
            estimatedCost: 0,
            checklist: [],
          },
        })
      ).id;
    }
  } else if (op === "appointment.create") {
    const branchId = required(f, "branchId");
    await checkBranch(tx, ctx, branchId);
    const customerId = required(f, "customerId");
    await checkCustomer(tx, ctx, customerId);
    const employeeId = required(f, "employeeId");
    const employee = await tx.employee.findUniqueOrThrow({
      where: { tenantId_id: { tenantId, id: employeeId } },
    });
    if (!employee.active || employee.branchId !== branchId)
      throw new Error("Choose an active stylist assigned to this branch.");
    const serviceId = required(f, "serviceId");
    const service = await tx.service.findUniqueOrThrow({
      where: { tenantId_id: { tenantId, id: serviceId } },
    });
    if (!service.active || service.kind !== "single")
      throw new Error("Choose an active single treatment.");
    const local = z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/)
      .parse(value(f, "startsAt"));
    const startsAt = z.date().parse(new Date(local + "+04:00"));
    if (
      new Date(startsAt.getTime() + 4 * 3600000).toISOString().slice(0, 16) !==
      local
    )
      throw new Error("Enter a valid booking date and time.");
    const endsAt = new Date(
      startsAt.getTime() + service.durationMinutes * 60000,
    );
    await validateSlot(tx, ctx, branchId, employeeId, startsAt, endsAt);
    const source = z
      .enum(["reception", "phone", "whatsapp", "wedding"])
      .parse(value(f, "source") || "reception");
    const weddingId = value(f, "weddingId") || null;
    if (weddingId) {
      const wedding = await tx.weddingBooking.findUniqueOrThrow({
        where: { tenantId_id: { tenantId, id: weddingId } },
      });
      if (
        !["inquiry", "confirmed"].includes(wedding.status) ||
        wedding.branchId !== branchId ||
        wedding.customerId !== customerId ||
        wedding.eventDate !== local.slice(0, 10)
      )
        throw new Error(
          "Wedding must match the branch, client and date and remain open.",
        );
      if (
        local.slice(11) >= wedding.readyAt ||
        new Date(endsAt.getTime() + 4 * 3600000).toISOString().slice(11, 16) >
          wedding.readyAt
      )
        throw new Error("Wedding treatments must finish by the ready-by time.");
    }
    const clash = await tx.appointment.findFirst({
      where: {
        tenantId,
        employeeId,
        status: { notIn: ["cancelled", "no_show"] },
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
    });
    if (clash)
      throw new Error(
        "This stylist is already booked during that time. Choose another time or stylist.",
      );
    const notes = z.string().trim().max(1000).parse(value(f, "notes"));
    recordId = (
      await tx.appointment.create({
        data: {
          tenantId,
          branchId,
          customerId,
          employeeId,
          serviceId,
          startsAt,
          endsAt,
          notes,
          createdBy: ctx.userId,
          source,
          weddingId,
          serviceItems: JSON.parse(JSON.stringify(service.comboItems ?? [])),
          serviceName: service.name,
          price: service.serviceFee
            .plus(service.otherFee)
            .plus(service.governmentFee),
        },
      })
    ).id;
  } else if (op === "appointment.status") {
    const id = required(f, "id");
    const appt = await tx.appointment.findUniqueOrThrow({
      where: { tenantId_id: { tenantId, id } },
    });
    await checkBranch(tx, ctx, appt.branchId);
    const status = required(f, "status");
    if (!appointmentTransitions[appt.status]?.includes(status))
      throw new Error(
        "This appointment status can no longer be changed that way.",
      );
    await tx.appointment.update({
      where: { tenantId_id: { tenantId, id } },
      data: { status },
    });
    recordId = id;
  } else throw new Error("Unknown salon operation");
  await audit(tx, ctx.userId, tenantId, op, recordId);
  return {
    success:
      op === "appointment.create" ? "Appointment booked." : "Changes saved.",
  };
}

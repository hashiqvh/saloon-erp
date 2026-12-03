import type { Tx } from "./db";
import type { TenantContext } from "./auth";
import { checkBranch } from "./operation-access";
export function bookingDate(value: string) {
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(value) ||
    !Number.isFinite(Date.parse(value)) ||
    new Date(value).toISOString().slice(0, 10) !== value
  )
    throw new Error("Choose a valid date.");
  return value;
}
export async function scheduleWindow(
  tx: Tx,
  tenantId: string,
  branchId: string,
  day: string,
) {
  bookingDate(day);
  const settings = await tx.salonHours.findUnique({
    where: { tenantId_branchId: { tenantId, branchId } },
  });
  const weekday = new Date(`${day}T12:00:00+04:00`).getUTCDay();
  return {
    open: settings?.openMinute ?? 540,
    close: settings?.closeMinute ?? 1260,
    closed: settings?.closedWeekdays.includes(weekday) ?? false,
  };
}
export async function validateSlot(
  tx: Tx,
  ctx: TenantContext,
  branchId: string,
  employeeId: string,
  startsAt: Date,
  endsAt: Date,
) {
  const day = new Date(startsAt.getTime() + 4 * 3600000)
    .toISOString()
    .slice(0, 10);
  const base = new Date(`${day}T00:00:00+04:00`).getTime();
  const hours = await scheduleWindow(tx, ctx.tenant.id, branchId, day);
  if (
    hours.closed ||
    startsAt.getTime() < base + hours.open * 60000 ||
    endsAt.getTime() > base + hours.close * 60000
  )
    throw new Error("This appointment is outside the branch opening hours.");
  if (
    await tx.staffBlock.count({
      where: {
        tenantId: ctx.tenant.id,
        employeeId,
        startsAt: { lt: endsAt },
        endsAt: { gt: startsAt },
      },
    })
  )
    throw new Error("This stylist is unavailable during that time.");
}
export async function availableSlots(
  tx: Tx,
  ctx: TenantContext,
  branchId: string,
  serviceId: string,
  day: string,
  employeeId?: string,
) {
  await checkBranch(tx, ctx, branchId);
  bookingDate(day);
  const tenantId = ctx.tenant.id;
  const service = await tx.service.findUniqueOrThrow({
    where: { tenantId_id: { tenantId, id: serviceId }, active: true },
  });
  const staff = await tx.employee.findMany({
    where: {
      tenantId,
      branchId,
      active: true,
      ...(employeeId ? { id: employeeId } : {}),
    },
    orderBy: { name: "asc" },
  });
  const hours = await scheduleWindow(tx, tenantId, branchId, day);
  if (hours.closed) return [];
  const base = new Date(`${day}T00:00:00+04:00`).getTime();
  const from = new Date(base),
    to = new Date(base + 86400000);
  const bookings = await tx.appointment.findMany({
    where: {
      tenantId,
      employeeId: { in: staff.map((s) => s.id) },
      status: { notIn: ["cancelled", "no_show"] },
      startsAt: { lt: to },
      endsAt: { gt: from },
    },
  });
  const blocks = await tx.staffBlock.findMany({
    where: {
      tenantId,
      employeeId: { in: staff.map((s) => s.id) },
      startsAt: { lt: to },
      endsAt: { gt: from },
    },
  });
  const slots: {
    employeeId: string;
    name: string;
    startsAt: string;
    label: string;
  }[] = [];
  for (
    let m = hours.open;
    m + service.durationMinutes <= hours.close;
    m += 15
  ) {
    const start = base + m * 60000,
      end = start + service.durationMinutes * 60000;
    if (start < Date.now()) continue;
    for (const s of staff) {
      if (
        [...bookings, ...blocks].some(
          (b) =>
            b.employeeId === s.id &&
            b.startsAt.getTime() < end &&
            b.endsAt.getTime() > start,
        )
      )
        continue;
      const label = `${String(Math.floor(m / 60)).padStart(2, "0")}:${String(m % 60).padStart(2, "0")}`;
      slots.push({
        employeeId: s.id,
        name: s.name,
        startsAt: `${day}T${label}`,
        label,
      });
    }
  }
  return slots;
}

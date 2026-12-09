/**
 * Availability engine for WaitHere appointment booking.
 *
 * Given a tenantId, branchId, list of serviceIds and a date string ("YYYY-MM-DD"),
 * returns an array of available time slots with the first eligible staff member
 * pre-assigned to each slot.
 *
 * Rules:
 *  - Only slots within salon operating hours are considered.
 *  - Total required duration = sum(service.durationMinutes) + bufferMinutes.
 *  - A slot is available if at least one active employee has no overlapping
 *    confirmed appointment window for that slot.
 *  - Walk-in queue load is NOT modelled here (MVP: staff capacity is appointment-only).
 *  - Returns deduplicated startTimes (earliest-available staff assigned).
 */

import type { Tx } from "./db";
import { db } from "./db";

export interface AvailableSlot {
  startTime: number; // minutes from midnight
  endTime: number;
  staffId: string;
  staffName: string;
}

/** Statuses that occupy a staff member's time */
const BLOCKING_STATUSES = ["CONFIRMED", "ARRIVED", "WAITING", "IN_SERVICE", "PAYMENT_PENDING"];

export async function getAvailableSlots(
  txOrDb: Tx | typeof db,
  tenantId: string,
  branchId: string,
  serviceIds: string[],
  date: string, // "YYYY-MM-DD"
): Promise<AvailableSlot[]> {
  if (!serviceIds.length) return [];

  // ── 1. Load everything in parallel ──────────────────────────────────────
  const [hours, settings, services, employees, existingAppointments] = await Promise.all([
    txOrDb.salonHours.findUnique({
      where: { tenantId_branchId: { tenantId, branchId } },
    }),
    txOrDb.bookingSettings.findUnique({
      where: { tenantId_branchId: { tenantId, branchId } },
    }),
    txOrDb.service.findMany({
      where: { tenantId, id: { in: serviceIds }, active: true },
      select: { id: true, durationMinutes: true },
    }),
    txOrDb.employee.findMany({
      where: { tenantId, branchId, active: true },
      select: { id: true, name: true },
    }),
    txOrDb.appointment.findMany({
      where: {
        tenantId,
        branchId,
        appointmentDate: date,
        status: { in: BLOCKING_STATUSES },
      },
      select: { assignedStaffId: true, startTime: true, endTime: true },
    }),
  ]);

  // ── 2. Validate inputs ───────────────────────────────────────────────────
  if (!hours) return []; // No hours configured for this branch
  if (!employees.length) return []; // No staff

  // Check salon is open on this day of week
  const dayOfWeek = new Date(`${date}T12:00:00`).getDay(); // 0=Sun
  if ((hours.closedWeekdays ?? []).includes(dayOfWeek)) return [];

  const openMinute = hours.openMinute ?? 540;
  const closeMinute = hours.closeMinute ?? 1260;

  // ── 3. Calculate required duration ──────────────────────────────────────
  const bufferMinutes = settings?.bufferMinutes ?? 5;
  const slotInterval = settings?.slotIntervalMinutes ?? 30;

  const totalServiceDuration = serviceIds.reduce((sum, sid) => {
    const svc = services.find((s) => s.id === sid);
    return sum + (svc?.durationMinutes ?? 0);
  }, 0);

  if (totalServiceDuration === 0) return []; // Service IDs not found

  const requiredDuration = totalServiceDuration + bufferMinutes;

  // ── 4. Build per-staff reserved windows ─────────────────────────────────
  const reservedByStaff = new Map<string, { start: number; end: number }[]>();
  for (const emp of employees) {
    reservedByStaff.set(emp.id, []);
  }
  for (const appt of existingAppointments) {
    if (!appt.assignedStaffId) continue;
    const windows = reservedByStaff.get(appt.assignedStaffId);
    if (windows) {
      windows.push({ start: appt.startTime, end: appt.endTime });
    }
  }

  // ── 5. Advance booking check: is this date within advanceDays? ──────────
  const advanceDays = settings?.advanceDays ?? 7;
  const sameDayEnabled = settings?.sameDayEnabled ?? true;
  const todayStr = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" });

  if (date < todayStr) return []; // Past dates
  if (date === todayStr && !sameDayEnabled) return [];

  // Calculate max future date
  const maxDate = new Date();
  maxDate.setDate(maxDate.getDate() + advanceDays);
  const maxDateStr = maxDate.toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" });
  if (date > maxDateStr) return [];

  // ── 6. For same-day bookings, start from current time (rounded up) ───────
  let effectiveOpenMinute = openMinute;
  if (date === todayStr) {
    const now = new Date();
    const nowMinutes = now.getHours() * 60 + now.getMinutes();
    // Round up to next slot interval
    const nextSlot = Math.ceil(nowMinutes / slotInterval) * slotInterval;
    effectiveOpenMinute = Math.max(openMinute, nextSlot);
  }

  // ── 7. Iterate slots ─────────────────────────────────────────────────────
  const slots: AvailableSlot[] = [];
  const seenStartTimes = new Set<number>();

  for (
    let slotStart = effectiveOpenMinute;
    slotStart + requiredDuration <= closeMinute;
    slotStart += slotInterval
  ) {
    const slotEnd = slotStart + requiredDuration;

    // Find first available employee for this slot
    for (const emp of employees) {
      const reserved = reservedByStaff.get(emp.id) ?? [];
      const overlaps = reserved.some(
        (w) => slotStart < w.end && slotEnd > w.start,
      );
      if (!overlaps && !seenStartTimes.has(slotStart)) {
        slots.push({
          startTime: slotStart,
          endTime: slotEnd,
          staffId: emp.id,
          staffName: emp.name,
        });
        seenStartTimes.add(slotStart);
        break; // one slot per startTime, first available staff
      }
    }
  }

  return slots;
}

/** Format minutes-from-midnight as "9:30 AM" */
export function formatSlotTime(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const ampm = h < 12 ? "AM" : "PM";
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ampm}`;
}

/** Generate a random 8-char uppercase booking reference */
export function generateBookingRef(): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789"; // no ambiguous chars
  let ref = "";
  for (let i = 0; i < 8; i++) {
    ref += chars[Math.floor(Math.random() * chars.length)];
  }
  return ref;
}

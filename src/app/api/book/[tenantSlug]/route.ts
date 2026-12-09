import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAvailableSlots, generateBookingRef } from "@/lib/availability";

/**
 * POST /api/book/[tenantSlug]
 *
 * Body (JSON):
 * {
 *   branchId?: string,
 *   serviceIds: string[],
 *   date: "YYYY-MM-DD",
 *   startTime: number,        // minutes from midnight
 *   customerName: string,
 *   customerPhone: string,
 *   notes?: string
 * }
 *
 * Returns: { bookingRef, appointmentId }
 *
 * Public (unauthenticated). Uses a serializable transaction to prevent
 * double-booking the same staff slot.
 */
export async function POST(
  req: NextRequest,
  { params }: { params: Promise<{ tenantSlug: string }> },
) {
  const { tenantSlug } = await params;

  let body: {
    branchId?: string;
    serviceIds?: string[];
    date?: string;
    startTime?: number;
    customerName?: string;
    customerPhone?: string;
    notes?: string;
  };

  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const { serviceIds, date, startTime, customerName, customerPhone, notes } = body;

  // ── Validation ───────────────────────────────────────────────────────────
  if (!serviceIds?.length) {
    return NextResponse.json({ error: "serviceIds required" }, { status: 400 });
  }
  if (!date || !/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Valid date required (YYYY-MM-DD)" }, { status: 400 });
  }
  if (typeof startTime !== "number") {
    return NextResponse.json({ error: "startTime required" }, { status: 400 });
  }
  if (!customerName?.trim()) {
    return NextResponse.json({ error: "customerName required" }, { status: 400 });
  }
  if (!customerPhone?.trim()) {
    return NextResponse.json({ error: "customerPhone required" }, { status: 400 });
  }

  // ── Tenant lookup ────────────────────────────────────────────────────────
  const tenant = await db.tenant.findUnique({
    where: { slug: tenantSlug },
    select: { id: true },
  });
  if (!tenant) {
    return NextResponse.json({ error: "Salon not found" }, { status: 404 });
  }

  // ── Branch resolution ────────────────────────────────────────────────────
  let branchId = body.branchId;
  if (!branchId) {
    const branch = await db.branch.findFirst({
      where: { tenantId: tenant.id, active: true },
      orderBy: { name: "asc" },
      select: { id: true },
    });
    if (!branch) {
      return NextResponse.json({ error: "No active branch found" }, { status: 400 });
    }
    branchId = branch.id;
  }

  // ── Atomic booking (serializable transaction) ────────────────────────────
  try {
    const result = await db.$transaction(
      async (tx) => {
        // Re-validate availability inside transaction
        const slots = await getAvailableSlots(tx, tenant.id, branchId!, serviceIds, date);
        const matchedSlot = slots.find((s) => s.startTime === startTime);
        if (!matchedSlot) {
          throw new Error("SLOT_UNAVAILABLE");
        }

        // Load service details for snapshots
        const services = await tx.service.findMany({
          where: { tenantId: tenant.id, id: { in: serviceIds }, active: true },
          select: { id: true, name: true, serviceFee: true, durationMinutes: true },
        });
        if (services.length !== serviceIds.length) {
          throw new Error("SERVICE_NOT_FOUND");
        }

        const totalDuration = services.reduce((s, svc) => s + svc.durationMinutes, 0);
        const totalAmount = services.reduce(
          (s, svc) => s + Number(svc.serviceFee.toString()),
          0,
        );

        // Generate unique booking ref (retry once on collision)
        let bookingRef = generateBookingRef();
        const existing = await tx.appointment.findUnique({
          where: { tenantId_bookingRef: { tenantId: tenant.id, bookingRef } },
        });
        if (existing) bookingRef = generateBookingRef();

        // Check online booking is enabled
        const settings = await tx.bookingSettings.findUnique({
          where: { tenantId_branchId: { tenantId: tenant.id, branchId: branchId! } },
          select: { onlineBookingEnabled: true, autoConfirm: true },
        });
        if (settings && !settings.onlineBookingEnabled) {
          throw new Error("BOOKING_DISABLED");
        }

        // Create appointment + service line items
        const appointment = await tx.appointment.create({
          data: {
            tenantId: tenant.id,
            branchId: branchId!,
            bookingRef,
            customerName: customerName.trim(),
            customerPhone: customerPhone.trim(),
            appointmentDate: date,
            startTime: matchedSlot.startTime,
            endTime: matchedSlot.endTime,
            totalDuration,
            totalAmount: totalAmount.toFixed(2),
            assignedStaffId: matchedSlot.staffId,
            status: "CONFIRMED",
            paymentStatus: "UNPAID",
            notes: notes?.trim() ?? "",
            services: {
              create: serviceIds.map((sid, idx) => {
                const svc = services.find((s) => s.id === sid)!;
                return {
                  tenantId: tenant.id,
                  serviceId: svc.id,
                  serviceNameSnapshot: svc.name,
                  priceSnapshot: svc.serviceFee.toString(),
                  durationSnapshot: svc.durationMinutes,
                  displayOrder: idx,
                };
              }),
            },
          },
          select: { id: true, bookingRef: true },
        });

        return appointment;
      },
      { isolationLevel: "Serializable" },
    );

    return NextResponse.json(
      { bookingRef: result.bookingRef, appointmentId: result.id },
      { status: 201 },
    );
  } catch (err: unknown) {
    const msg = err instanceof Error ? err.message : "UNKNOWN";
    if (msg === "SLOT_UNAVAILABLE") {
      return NextResponse.json(
        { error: "This time slot is no longer available. Please choose another." },
        { status: 409 },
      );
    }
    if (msg === "BOOKING_DISABLED") {
      return NextResponse.json(
        { error: "Online booking is currently disabled for this salon." },
        { status: 403 },
      );
    }
    if (msg === "SERVICE_NOT_FOUND") {
      return NextResponse.json(
        { error: "One or more selected services are not available." },
        { status: 400 },
      );
    }
    console.error("[book] unexpected error:", err);
    return NextResponse.json(
      { error: "Booking failed. Please try again." },
      { status: 500 },
    );
  }
}

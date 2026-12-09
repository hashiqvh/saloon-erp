import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getAvailableSlots } from "@/lib/availability";

/**
 * GET /api/availability/[tenantSlug]?branch=&services=id1,id2&date=YYYY-MM-DD
 *
 * Returns available time slots for the given services and date.
 * Public (unauthenticated) — same pattern as /api/waithere/[tenantSlug].
 */
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ tenantSlug: string }> },
) {
  const { tenantSlug } = await params;
  const sp = req.nextUrl.searchParams;
  const branchParam = sp.get("branch");
  const servicesParam = sp.get("services");
  const date = sp.get("date");

  if (!servicesParam || !date) {
    return NextResponse.json(
      { error: "Missing required params: services, date" },
      { status: 400 },
    );
  }

  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    return NextResponse.json({ error: "Invalid date format" }, { status: 400 });
  }

  const serviceIds = servicesParam.split(",").filter(Boolean);
  if (!serviceIds.length) {
    return NextResponse.json({ error: "No service IDs provided" }, { status: 400 });
  }

  // Look up tenant
  const tenant = await db.tenant.findUnique({
    where: { slug: tenantSlug },
    select: { id: true },
  });
  if (!tenant) {
    return NextResponse.json({ error: "Salon not found" }, { status: 404 });
  }

  // Resolve branch: use provided branchParam or first active branch
  let branchId = branchParam;
  if (!branchId) {
    const branch = await db.branch.findFirst({
      where: { tenantId: tenant.id, active: true },
      orderBy: { name: "asc" },
      select: { id: true },
    });
    if (!branch) {
      return NextResponse.json({ slots: [] });
    }
    branchId = branch.id;
  }

  const slots = await getAvailableSlots(db, tenant.id, branchId, serviceIds, date);

  return NextResponse.json({
    date,
    branchId,
    slots: slots.map((s) => ({
      startTime: s.startTime,
      endTime: s.endTime,
      staffId: s.staffId,
      staffName: s.staffName,
    })),
  });
}

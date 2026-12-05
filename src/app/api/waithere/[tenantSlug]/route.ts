import { NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ tenantSlug: string }> },
) {
  const { tenantSlug } = await params;

  // Find tenant by slug — no RLS needed for public read
  const tenant = await db.tenant.findUnique({
    where: { slug: tenantSlug },
    select: {
      id: true,
      name: true,
      arabicName: true,
      address: true,
      phone: true,
      color: true,
      whatsapp: true,
    },
  });

  if (!tenant) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  // Get first active branch (includes minWaitMinutes)
  const branch = await db.branch.findFirst({
    where: { tenantId: tenant.id, active: true },
    orderBy: { name: "asc" },
    select: {
      id: true,
      name: true,
      address: true,
      phone: true,
      minWaitMinutes: true,
    },
  });

  if (!branch) {
    return NextResponse.json({
      salon: {
        name: tenant.name,
        arabicName: tenant.arabicName,
        address: tenant.address,
        phone: tenant.phone,
        color: tenant.color,
        whatsapp: tenant.whatsapp,
      },
      status: "closed",
      queueWaiting: 0,
      estimatedWaitMinutes: 0,
      reopenAt: null,
      closedReason: "",
      services: [],
    });
  }

  // Shop state + queue events + services — fetch in parallel
  const [shopState, allEvents, services] = await Promise.all([
    db.shopState.findUnique({
      where: { tenantId_branchId: { tenantId: tenant.id, branchId: branch.id } },
    }),
    db.queueEvent.findMany({
      where: { tenantId: tenant.id, branchId: branch.id },
      select: { kind: true, quantity: true },
    }),
    db.service.findMany({
      where: { tenantId: tenant.id, active: true, publicVisible: true },
      orderBy: { name: "asc" },
      select: { id: true, name: true, arabicName: true, category: true, durationMinutes: true },
    }),
  ]);

  const served = allEvents.filter((e) => e.kind === "service_complete").length;
  const netAdditions = allEvents
    .filter((e) => e.kind !== "service_complete")
    .reduce((s, e) => s + (e.quantity ?? 1), 0);
  const queueWaiting = Math.max(0, netAdditions - served);

  // Use branch-specific minWaitMinutes (default 3 if not set)
  const minWaitMinutes = (branch as { minWaitMinutes?: number }).minWaitMinutes ?? 3;
  const estimatedWaitMinutes = queueWaiting * minWaitMinutes;

  // Track page view — one row per day, upsert-increment (no double-count)
  const today = new Date().toISOString().slice(0, 10);
  const pvId = `${tenant.id}-${today}`;
  await db.pageView
    .upsert({
      where: { tenantId_date: { tenantId: tenant.id, date: today } },
      create: { id: pvId, tenantId: tenant.id, date: today, count: 1 },
      update: { count: { increment: 1 } },
    })
    .catch(() => {}); // best-effort

  return NextResponse.json({
    salon: {
      name: tenant.name,
      arabicName: tenant.arabicName,
      address: tenant.address,
      phone: tenant.phone,
      color: tenant.color,
      whatsapp: tenant.whatsapp,
    },
    branch: {
      id: branch.id,
      name: branch.name,
      address: branch.address,
      phone: branch.phone,
      minWaitMinutes,
    },
    status: shopState?.status ?? "closed",
    queueWaiting,
    estimatedWaitMinutes,
    reopenAt: shopState?.reopenAt?.toISOString() ?? null,
    closedReason: shopState?.closedReason ?? "",
    services,
  });
}

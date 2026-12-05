import { NextResponse } from "next/server";
import { withPublicSalon } from "@/lib/public-website";

export async function GET(
  _req: Request,
  { params }: { params: Promise<{ tenantSlug: string }> },
) {
  const { tenantSlug } = await params;

  const branchId = new URL(_req.url).searchParams.get("branch");
  const response = await withPublicSalon(tenantSlug, async (tx, { tenant }) => {
    // Get first active branch (includes minWaitMinutes)
    const branch = await tx.branch.findFirst({
      where: {
        tenantId: tenant.id,
        active: true,
        ...(branchId ? { id: branchId } : {}),
      },
      orderBy: { name: "asc" },
      select: {
        id: true,
        name: true,
        address: true,
        phone: true,
        minWaitMinutes: true,
      },
    });

    if (!branch && branchId)
      return NextResponse.json({ error: "Branch not found" }, { status: 404 });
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
      tx.shopState.findUnique({
        where: {
          tenantId_branchId: { tenantId: tenant.id, branchId: branch.id },
        },
      }),
      tx.queueEvent.findMany({
        where: { tenantId: tenant.id, branchId: branch.id },
        select: { kind: true, quantity: true },
      }),
      tx.service.findMany({
        where: { tenantId: tenant.id, active: true, publicVisible: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          arabicName: true,
          category: true,
          durationMinutes: true,
        },
      }),
    ]);

    const served = allEvents.filter(
      (e) => e.kind === "service_complete",
    ).length;
    const netAdditions = allEvents
      .filter((e) => e.kind !== "service_complete")
      .reduce((s, e) => s + (e.quantity ?? 1), 0);
    const queueWaiting = Math.max(0, netAdditions - served);

    // Use branch-specific minWaitMinutes (default 3 if not set)
    const minWaitMinutes =
      (branch as { minWaitMinutes?: number }).minWaitMinutes ?? 3;
    const estimatedWaitMinutes = queueWaiting * minWaitMinutes;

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
  });
  return response ?? NextResponse.json({ error: "Not found" }, { status: 404 });
}

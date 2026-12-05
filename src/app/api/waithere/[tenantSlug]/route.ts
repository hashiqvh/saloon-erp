import { db } from "@/lib/db";
import { localToday } from "@/lib/paddlecraft-data";

export const runtime = "nodejs";

// Public read-only endpoint: no auth required
// Rate-limited per IP
export async function GET(
  request: Request,
  { params }: { params: Promise<{ tenantSlug: string }> },
) {
  try {
    const { tenantSlug } = await params;

    // Rate limit by IP: 120 requests / minute
    const ip =
      request.headers.get("x-forwarded-for")?.split(",")[0].trim() ??
      "unknown";
    const rateLimitKey = `waithere:${ip}`;
    const now = new Date();
    const windowEnd = new Date(now.getTime() + 60_000);

    const rl = await db.rateLimit.upsert({
      where: { id: rateLimitKey },
      create: { id: rateLimitKey, count: 1, resetsAt: windowEnd },
      update: { count: { increment: 1 } },
    });
    if (rl.resetsAt < now) {
      await db.rateLimit.update({
        where: { id: rateLimitKey },
        data: { count: 1, resetsAt: windowEnd },
      });
    } else if (rl.count > 120) {
      return new Response(JSON.stringify({ error: "Rate limit exceeded" }), {
        status: 429,
        headers: { "Content-Type": "application/json", "Retry-After": "60" },
      });
    }

    const tenant = await db.tenant.findUnique({
      where: { slug: tenantSlug },
      select: { id: true, name: true, address: true, phone: true, status: true },
    });

    if (!tenant || tenant.status !== "active") {
      return new Response(JSON.stringify({ error: "Not found" }), {
        status: 404,
        headers: { "Content-Type": "application/json" },
      });
    }

    const tenantId = tenant.id;

    // Get all branches with their shop state
    const branches = await db.branch.findMany({
      where: { tenantId, active: true },
      select: { id: true, name: true },
      orderBy: { name: "asc" },
    });

    const branchData = await Promise.all(
      branches.map(async (branch) => {
        const shopState = await db.shopState.findUnique({
          where: { tenantId_branchId: { tenantId, branchId: branch.id } },
        });

        const tz = "Asia/Kolkata";
        const today = localToday(tz);
        const dayFrom = new Date(`${today}T00:00:00+05:30`);
        const dayTo = new Date(dayFrom.getTime() + 86_400_000);

        const events = await db.queueEvent.findMany({
          where: { tenantId, branchId: branch.id, createdAt: { gte: dayFrom, lt: dayTo } },
          select: { kind: true },
        });

        const customersIn = events.filter((e) => e.kind === "customer_in").length;
        const served = events.filter((e) => e.kind === "service_complete").length;
        const queueWaiting = Math.max(0, customersIn - served);

        // Estimate wait time: assume average service takes 20 min
        const estimatedWaitMinutes = queueWaiting * 20;

        // Check scheduled reopening
        const isOpen = shopState?.status === "open";
        const reopenAt = shopState?.reopenAt ?? null;

        // If closed but reopenAt is in the past, treat as uncertain
        const confirmedReopen =
          reopenAt && reopenAt > new Date() ? reopenAt.toISOString() : null;

        return {
          branchId: branch.id,
          branchName: branch.name,
          status: isOpen ? "open" : "closed",
          reopenAt: confirmedReopen,
          closedReason: shopState?.closedReason ?? "",
          queueCount: queueWaiting,
          customersServedToday: served,
          estimatedWaitMinutes,
        };
      }),
    );

    // Record page view
    const tz = "Asia/Kolkata";
    const today = localToday(tz);
    await db.pageView.upsert({
      where: { tenantId_date: { tenantId, date: today } },
      create: { tenantId, date: today, count: 1 },
      update: { count: { increment: 1 } },
    });

    // Also record page_view in activity events (use first branch if any)
    if (branches.length > 0) {
      await db.activityEvent.create({
        data: {
          tenantId,
          branchId: branches[0].id,
          kind: "page_view",
          detail: "Customer App page viewed",
        },
      });
    }

    const payload = {
      salon: {
        name: tenant.name,
        address: tenant.address,
        phone: tenant.phone,
      },
      branches: branchData,
      updatedAt: new Date().toISOString(),
    };

    return new Response(JSON.stringify(payload), {
      headers: {
        "Content-Type": "application/json",
        "Cache-Control": "public, max-age=10, stale-while-revalidate=20",
      },
    });
  } catch (e) {
    console.error("WaitHere API error", e instanceof Error ? e.message : e);
    return new Response(JSON.stringify({ error: "Service unavailable" }), {
      status: 503,
      headers: { "Content-Type": "application/json" },
    });
  }
}

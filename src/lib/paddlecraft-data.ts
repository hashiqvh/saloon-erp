import type { PrismaClient } from "@prisma/client";
import { Decimal } from "decimal.js";

export type DateFilter = "daily" | "weekly" | "monthly" | "yearly" | "all";

// Returns YYYY-MM-DD for today in a given IANA timezone
export function localToday(tz = "Asia/Kolkata") {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: tz,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(new Date());
}

// Date range [from, to) for a filter relative to today
export function dateRange(
  filter: DateFilter,
  tz = "Asia/Kolkata",
): { from: Date; to: Date } | null {
  if (filter === "all") return null;
  const today = localToday(tz);
  const now = new Date();

  if (filter === "daily") {
    const from = new Date(`${today}T00:00:00+05:30`);
    const to = new Date(from.getTime() + 86_400_000);
    return { from, to };
  }

  if (filter === "weekly") {
    // Monday-based week
    const d = new Date(`${today}T00:00:00+05:30`);
    const dow = (d.getDay() + 6) % 7; // 0=Mon
    const from = new Date(d.getTime() - dow * 86_400_000);
    const to = new Date(from.getTime() + 7 * 86_400_000);
    return { from, to };
  }

  if (filter === "monthly") {
    const [y, m] = today.split("-").map(Number);
    const from = new Date(`${y}-${String(m).padStart(2, "0")}-01T00:00:00+05:30`);
    const toMonth = m === 12 ? `${y + 1}-01` : `${y}-${String(m + 1).padStart(2, "0")}`;
    const to = new Date(`${toMonth}-01T00:00:00+05:30`);
    return { from, to };
  }

  if (filter === "yearly") {
    const [y] = today.split("-").map(Number);
    const from = new Date(`${y}-01-01T00:00:00+05:30`);
    const to = new Date(`${y + 1}-01-01T00:00:00+05:30`);
    return { from, to };
  }

  return null;
}

type Db = PrismaClient;

export async function dashboardStats(
  db: Db,
  tenantId: string,
  branchId: string,
  tz = "Asia/Kolkata",
) {
  const today = localToday(tz);
  const dayFrom = new Date(`${today}T00:00:00+05:30`);
  const dayTo = new Date(dayFrom.getTime() + 86_400_000);

  const [shopState, allEvents, pageViews] = await Promise.all([
    db.shopState.findUnique({ where: { tenantId_branchId: { tenantId, branchId } } }),
    db.queueEvent.findMany({
      where: { tenantId, branchId, createdAt: { gte: dayFrom, lt: dayTo } },
      orderBy: { createdAt: "desc" },
      take: 500,
    }),
    db.pageView.findUnique({ where: { tenantId_date: { tenantId, date: today } } }),
  ]);

  const completions = allEvents.filter((e) => e.kind === "service_complete");
  const served = completions.length;
  // Sum quantity for all non-service_complete events (customer_in = +1, queue_adjust = -N)
  const netAdditions = allEvents
    .filter((e) => e.kind !== "service_complete")
    .reduce((sum, e) => sum + (e.quantity ?? 1), 0);
  const queueWaiting = Math.max(0, netAdditions - served);
  const todaySales = completions.reduce(
    (sum, e) => sum.plus(e.amountPaid ?? 0),
    new Decimal(0),
  );

  // Recent activity — last 20 activity events
  const recentActivity = await db.activityEvent.findMany({
    where: { tenantId, branchId },
    orderBy: { createdAt: "desc" },
    take: 20,
  });

  return {
    shopStatus: shopState?.status ?? "closed",
    reopenAt: shopState?.reopenAt ?? null,
    closedReason: shopState?.closedReason ?? "",
    queueWaiting,
    customersServedToday: served,
    todaySales: todaySales.toFixed(2),
    pageViewsToday: pageViews?.count ?? 0,
    recentActivity,
  };
}

export async function analyticsData(
  db: Db,
  tenantId: string,
  branchId: string,
  filter: DateFilter,
  tz = "Asia/Kolkata",
) {
  const range = dateRange(filter, tz);
  const where = {
    tenantId,
    branchId,
    kind: "service_complete",
    ...(range ? { createdAt: { gte: range.from, lt: range.to } } : {}),
  };

  const events = await db.queueEvent.findMany({
    where,
    orderBy: { createdAt: "asc" },
    select: { createdAt: true, amountPaid: true },
  });

  const totalSales = events.reduce((s, e) => s.plus(e.amountPaid ?? 0), new Decimal(0));
  const customersServed = events.length;
  const avgPerCustomer =
    customersServed > 0 ? totalSales.div(customersServed).toFixed(2) : "0.00";

  // Page views for the period
  let pageViewTotal = 0;
  if (range) {
    const pvs = await db.pageView.findMany({
      where: { tenantId },
      select: { date: true, count: true },
    });
    // Filter by date range
    const fromStr = range.from.toISOString().slice(0, 10);
    const toStr = range.to.toISOString().slice(0, 10);
    pageViewTotal = pvs
      .filter((p) => p.date >= fromStr && p.date < toStr)
      .reduce((s, p) => s + p.count, 0);
  } else {
    const agg = await db.pageView.aggregate({ where: { tenantId }, _sum: { count: true } });
    pageViewTotal = agg._sum.count ?? 0;
  }

  // Build chart buckets
  const buckets = buildChartBuckets(events, filter, tz);

  return {
    totalSales: totalSales.toFixed(2),
    customersServed,
    avgPerCustomer,
    pageViewTotal,
    buckets,
  };
}

type EventRow = { createdAt: Date; amountPaid: Decimal | null };

function buildChartBuckets(
  events: EventRow[],
  filter: DateFilter,
  tz: string,
) {
  if (filter === "daily") {
    // Bucket by operating hour (0-23)
    const map = new Map<number, { sales: Decimal; customers: number }>();
    for (let h = 0; h < 24; h++) map.set(h, { sales: new Decimal(0), customers: 0 });
    for (const e of events) {
      const h = Number(
        new Intl.DateTimeFormat("en-GB", { timeZone: tz, hour: "2-digit", hour12: false })
          .format(e.createdAt)
          .split(":")[0],
      );
      const b = map.get(h)!;
      b.sales = b.sales.plus(e.amountPaid ?? 0);
      b.customers++;
    }
    return [...map.entries()].map(([h, v]) => ({
      label: `${String(h).padStart(2, "0")}:00`,
      sales: v.sales.toFixed(2),
      customers: v.customers,
    }));
  }

  if (filter === "weekly") {
    const days = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];
    const map = new Map<number, { sales: Decimal; customers: number }>();
    for (let d = 0; d < 7; d++) map.set(d, { sales: new Decimal(0), customers: 0 });
    for (const e of events) {
      const dow = (new Date(e.createdAt).getDay() + 6) % 7;
      const b = map.get(dow)!;
      b.sales = b.sales.plus(e.amountPaid ?? 0);
      b.customers++;
    }
    return [...map.entries()].map(([d, v]) => ({
      label: days[d],
      sales: v.sales.toFixed(2),
      customers: v.customers,
    }));
  }

  if (filter === "monthly") {
    const map = new Map<string, { sales: Decimal; customers: number }>();
    for (const e of events) {
      const key = new Intl.DateTimeFormat("en-CA", { timeZone: tz, year: "numeric", month: "2-digit", day: "2-digit" }).format(e.createdAt);
      if (!map.has(key)) map.set(key, { sales: new Decimal(0), customers: 0 });
      const b = map.get(key)!;
      b.sales = b.sales.plus(e.amountPaid ?? 0);
      b.customers++;
    }
    return [...map.entries()]
      .sort(([a], [b]) => a.localeCompare(b))
      .map(([date, v]) => ({
        label: date.slice(8),
        sales: v.sales.toFixed(2),
        customers: v.customers,
      }));
  }

  if (filter === "yearly") {
    const months = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
    const map = new Map<number, { sales: Decimal; customers: number }>();
    for (let m = 0; m < 12; m++) map.set(m, { sales: new Decimal(0), customers: 0 });
    for (const e of events) {
      const m = new Date(e.createdAt).getMonth();
      const b = map.get(m)!;
      b.sales = b.sales.plus(e.amountPaid ?? 0);
      b.customers++;
    }
    return [...map.entries()].map(([m, v]) => ({
      label: months[m],
      sales: v.sales.toFixed(2),
      customers: v.customers,
    }));
  }

  // all — by year
  const map = new Map<number, { sales: Decimal; customers: number }>();
  for (const e of events) {
    const y = new Date(e.createdAt).getFullYear();
    if (!map.has(y)) map.set(y, { sales: new Decimal(0), customers: 0 });
    const b = map.get(y)!;
    b.sales = b.sales.plus(e.amountPaid ?? 0);
    b.customers++;
  }
  return [...map.entries()]
    .sort(([a], [b]) => a - b)
    .map(([y, v]) => ({
      label: String(y),
      sales: v.sales.toFixed(2),
      customers: v.customers,
    }));
}

export async function ledgerRows(
  db: Db,
  tenantId: string,
  branchId: string,
  filter: DateFilter,
  category: "financial" | "activity" | "all",
  tz = "Asia/Kolkata",
) {
  const range = dateRange(filter, tz);
  const timeFilter = range ? { createdAt: { gte: range.from, lt: range.to } } : {};

  const rows: {
    id: string;
    createdAt: Date;
    kind: string;
    description: string;
    amount: string | null;
    ref: string;
    isFinancial: boolean;
  }[] = [];

  if (category === "financial" || category === "all") {
    const qEvents = await db.queueEvent.findMany({
      where: { tenantId, branchId, kind: "service_complete", ...timeFilter },
      orderBy: { createdAt: "desc" },
      take: 1000,
    });
    for (const e of qEvents) {
      rows.push({
        id: e.id,
        createdAt: e.createdAt,
        kind: "service_complete",
        description: "Service completed",
        amount: e.amountPaid ? e.amountPaid.toFixed(2) : null,
        ref: e.ref,
        isFinancial: true,
      });
    }
  }

  if (category === "activity" || category === "all") {
    const aEvents = await db.activityEvent.findMany({
      where: { tenantId, branchId, ...timeFilter },
      orderBy: { createdAt: "desc" },
      take: 1000,
    });
    for (const e of aEvents) {
      rows.push({
        id: e.id,
        createdAt: e.createdAt,
        kind: e.kind,
        description: e.detail,
        amount: null,
        ref: "",
        isFinancial: false,
      });
    }
  }

  // Sort all combined rows chronologically descending
  rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());

  const financialTotal = rows
    .filter((r) => r.isFinancial && r.amount)
    .reduce((s, r) => s.plus(r.amount!), new Decimal(0))
    .toFixed(2);

  return { rows, financialTotal };
}

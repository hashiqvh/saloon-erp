import Decimal from "decimal.js";
import { db } from "./db";
import type { Tx } from "./db";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface DashboardStats {
  shopStatus: "open" | "closed";
  reopenAt: Date | null;
  closedReason: string;
  bookingsWaiting: number;
  customersServedToday: number;
  todaySales: Decimal;
  pageViewsToday: number;
  todayAppointmentCount: number;
  upcomingAppointmentCount: number;
  recentActivity: {
    id: string;
    kind: string;
    detail: string;
    createdAt: Date;
  }[];
  // Current queue entries with appointment/walk-in distinction
  bookingsEntries: { ref: string; isAppointment: boolean }[];
}

export interface AnalyticsData {
  period: string;
  totalSales: Decimal;
  customersServed: number;
  avgPerCustomer: Decimal;
  pageViews: number;
  chart: { label: string; sales: Decimal; customers: number }[];
}

export interface LedgerRow {
  id: string;
  kind: "financial" | "activity";
  eventKind: string;
  detail: string;
  amount: Decimal | null;
  ref: string;
  createdAt: Date;
}

// ─── Helpers ─────────────────────────────────────────────────────────────────

function todayStr(tz = "Asia/Kolkata"): string {
  return new Date().toLocaleDateString("en-CA", { timeZone: tz });
}

function startOfDay(date: Date): Date {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

function startOf(period: string): Date {
  const now = new Date();
  switch (period) {
    case "daily":
      return startOfDay(now);
    case "weekly": {
      const d = startOfDay(now);
      d.setDate(d.getDate() - d.getDay());
      return d;
    }
    case "monthly": {
      const d = startOfDay(now);
      d.setDate(1);
      return d;
    }
    case "yearly": {
      const d = startOfDay(now);
      d.setMonth(0, 1);
      return d;
    }
    default:
      return new Date(0);
  }
}

// ─── Dashboard Stats ──────────────────────────────────────────────────────────

export async function dashboardStats(
  txOrDb: Tx | typeof db,
  tenantId: string,
  branchId: string,
): Promise<DashboardStats> {
  const today = todayStr();
  const todayStart = new Date(`${today}T00:00:00`);
  const todayEnd = new Date(`${today}T23:59:59.999`);

  const [shopState, allTodayEvents, pageView, recentActivity, todayApptCount, upcomingApptCount] =
    await Promise.all([
      txOrDb.shopState.findUnique({
        where: { tenantId_branchId: { tenantId, branchId } },
      }),
      txOrDb.queueEvent.findMany({
        where: {
          tenantId,
          branchId,
          createdAt: { gte: todayStart, lte: todayEnd },
        },
        orderBy: { createdAt: "asc" },
        take: 500,
      }),
      txOrDb.pageView.findUnique({
        where: { tenantId_date: { tenantId, date: today } },
      }),
      txOrDb.activityEvent.findMany({
        where: { tenantId, branchId },
        orderBy: { createdAt: "desc" },
        take: 10,
      }),
      txOrDb.appointment.count({
        where: {
          tenantId,
          branchId,
          appointmentDate: today,
          status: { notIn: ["CANCELLED", "NO_SHOW"] },
        },
      }),
      txOrDb.appointment.count({
        where: {
          tenantId,
          branchId,
          appointmentDate: { gt: today },
          status: "CONFIRMED",
        },
      }),
    ]);

  const completions = allTodayEvents.filter(
    (e) => e.kind === "service_complete",
  );
  const served = completions.length;

  // Queue: SUM(quantity) for non-service_complete - COUNT(service_complete)
  const netAdditions = allTodayEvents
    .filter((e) => e.kind !== "service_complete")
    .reduce((sum, e) => sum + (e.quantity ?? 1), 0);
  const bookingsWaiting = Math.max(0, netAdditions - served);

  const todaySales = completions.reduce(
    (sum, e) => sum.plus(e.amountPaid ?? 0),
    new Decimal(0),
  );

  // Build queue entries in FIFO order: each unserviced customer_in event
  // becomes one entry. Served completions remove from the front.
  const additionEvents = allTodayEvents.filter((e) => e.kind !== "service_complete");
  const bookingsEntries: { ref: string; isAppointment: boolean }[] = [];
  for (const e of additionEvents) {
    for (let i = 0; i < (e.quantity ?? 1); i++) {
      bookingsEntries.push({ ref: e.ref || "", isAppointment: !!(e.ref && e.ref.length === 8) });
    }
  }
  // Remove completed entries from front
  const activeEntries = bookingsEntries.slice(served);

  return {
    shopStatus: (shopState?.status ?? "closed") as "open" | "closed",
    reopenAt: shopState?.reopenAt ?? null,
    closedReason: shopState?.closedReason ?? "",
    bookingsWaiting,
    customersServedToday: served,
    todaySales,
    pageViewsToday: pageView?.count ?? 0,
    todayAppointmentCount: todayApptCount,
    upcomingAppointmentCount: upcomingApptCount,
    recentActivity: recentActivity.map((a) => ({
      id: a.id,
      kind: a.kind,
      detail: a.detail,
      createdAt: a.createdAt,
    })),
    bookingsEntries: activeEntries,
  };
}

// ─── Analytics Data ───────────────────────────────────────────────────────────

export async function analyticsData(
  txOrDb: Tx | typeof db,
  tenantId: string,
  branchId: string,
  period = "daily",
): Promise<AnalyticsData> {
  const from = startOf(period);
  const now = new Date();

  const [events, pageViews] = await Promise.all([
    txOrDb.queueEvent.findMany({
      where: {
        tenantId,
        branchId,
        kind: "service_complete",
        createdAt: { gte: from, lte: now },
      },
      orderBy: { createdAt: "asc" },
    }),
    period === "daily"
      ? txOrDb.pageView.findUnique({
          where: { tenantId_date: { tenantId, date: todayStr() } },
        })
      : txOrDb.pageView.findMany({
          where: { tenantId },
          orderBy: { date: "asc" },
        }),
  ]);

  const totalSales = events.reduce(
    (s, e) => s.plus(e.amountPaid ?? 0),
    new Decimal(0),
  );
  const customersServed = events.length;
  const avgPerCustomer =
    customersServed > 0
      ? totalSales.div(customersServed).toDecimalPlaces(2)
      : new Decimal(0);

  const pvCount = Array.isArray(pageViews)
    ? pageViews.reduce((s, p) => s + p.count, 0)
    : (pageViews?.count ?? 0);

  // Build chart buckets
  const chart = buildChart(events, period, from, now);

  return {
    period,
    totalSales,
    customersServed,
    avgPerCustomer,
    pageViews: pvCount,
    chart,
  };
}

function buildChart(
  events: { amountPaid: Decimal | null; createdAt: Date }[],
  period: string,
  from: Date,
  now: Date,
): { label: string; sales: Decimal; customers: number }[] {
  if (period === "daily") {
    // Hourly buckets for today (0-23)
    const buckets = Array.from({ length: 24 }, (_, h) => ({
      label: `${h % 12 || 12}${h < 12 ? "am" : "pm"}`,
      sales: new Decimal(0),
      customers: 0,
    }));
    for (const e of events) {
      const h = e.createdAt.getHours();
      buckets[h].sales = buckets[h].sales.plus(e.amountPaid ?? 0);
      buckets[h].customers++;
    }
    return buckets;
  }

  if (period === "weekly") {
    const days = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
    const buckets = days.map((d) => ({
      label: d,
      sales: new Decimal(0),
      customers: 0,
    }));
    for (const e of events) {
      const d = e.createdAt.getDay();
      buckets[d].sales = buckets[d].sales.plus(e.amountPaid ?? 0);
      buckets[d].customers++;
    }
    return buckets;
  }

  if (period === "monthly") {
    const daysInMonth = new Date(
      now.getFullYear(),
      now.getMonth() + 1,
      0,
    ).getDate();
    const buckets = Array.from({ length: daysInMonth }, (_, i) => ({
      label: String(i + 1),
      sales: new Decimal(0),
      customers: 0,
    }));
    for (const e of events) {
      const d = e.createdAt.getDate() - 1;
      if (d >= 0 && d < daysInMonth) {
        buckets[d].sales = buckets[d].sales.plus(e.amountPaid ?? 0);
        buckets[d].customers++;
      }
    }
    return buckets;
  }

  if (period === "yearly") {
    const months = [
      "Jan","Feb","Mar","Apr","May","Jun",
      "Jul","Aug","Sep","Oct","Nov","Dec",
    ];
    const buckets = months.map((m) => ({
      label: m,
      sales: new Decimal(0),
      customers: 0,
    }));
    for (const e of events) {
      const m = e.createdAt.getMonth();
      buckets[m].sales = buckets[m].sales.plus(e.amountPaid ?? 0);
      buckets[m].customers++;
    }
    return buckets;
  }

  // All Time — group by year
  const yearMap = new Map<
    number,
    { sales: Decimal; customers: number }
  >();
  for (const e of events) {
    const y = e.createdAt.getFullYear();
    const existing = yearMap.get(y) ?? { sales: new Decimal(0), customers: 0 };
    existing.sales = existing.sales.plus(e.amountPaid ?? 0);
    existing.customers++;
    yearMap.set(y, existing);
  }
  return Array.from(yearMap.entries())
    .sort((a, b) => a[0] - b[0])
    .map(([y, v]) => ({ label: String(y), ...v }));
}

// ─── All Activity (for the Activity page) ────────────────────────────────────

export type ActivityCategory = "all" | "shop" | "customers" | "bookings";

export interface ActivityRow {
  id: string;
  kind: string;
  detail: string;
  amount: Decimal | null;
  createdAt: Date;
}

/**
 * Returns activity events filtered by optional date range and category.
 * - category "shop"      → shop_opened / shop_closed
 * - category "customers" → customer_in / service_complete / queue_adjust
 * - category "bookings"  → appointment_* kinds
 * - category "all"       → everything
 * dateFrom / dateTo are ISO date strings "YYYY-MM-DD"
 */
export async function allActivityRows(
  txOrDb: Tx | typeof db,
  tenantId: string,
  branchId: string,
  opts: {
    category?: ActivityCategory;
    dateFrom?: string;   // "YYYY-MM-DD"
    dateTo?: string;     // "YYYY-MM-DD"
    take?: number;
    skip?: number;
  } = {},
): Promise<{ rows: ActivityRow[]; total: number }> {
  const { category = "all", dateFrom, dateTo, take = 50, skip = 0 } = opts;

  // ── kind filter ──
  const shopKinds      = ["shop_opened", "shop_closed"];
  const customerKinds  = ["customer_in", "service_complete", "queue_adjust", "page_view"];
  const bookingKinds   = ["appointment_created", "appointment_confirmed",
                          "appointment_cancelled", "appointment_arrived",
                          "appointment_completed", "appointment_no_show"];
  let kindFilter: string[] | undefined;
  if (category === "shop")      kindFilter = shopKinds;
  if (category === "customers") kindFilter = customerKinds;
  if (category === "bookings")  kindFilter = bookingKinds;

  // ── date range ──
  const tz = "Asia/Dubai";
  const fromDate = dateFrom
    ? new Date(new Date(`${dateFrom}T00:00:00`).toLocaleString("en-US", { timeZone: tz }))
    : undefined;
  const toDate = dateTo
    ? new Date(new Date(`${dateTo}T23:59:59.999`).toLocaleString("en-US", { timeZone: tz }))
    : undefined;
  const createdAt: { gte?: Date; lte?: Date } = {};
  if (fromDate) createdAt.gte = fromDate;
  if (toDate)   createdAt.lte = toDate;

  const where = {
    tenantId,
    branchId,
    ...(kindFilter ? { kind: { in: kindFilter } } : {}),
    ...(Object.keys(createdAt).length ? { createdAt } : {}),
  };

  // Count + fetch in parallel
  const [total, events] = await Promise.all([
    txOrDb.activityEvent.count({ where }),
    txOrDb.activityEvent.findMany({
      where,
      orderBy: { createdAt: "desc" },
      take,
      skip,
    }),
  ]);

  // Also pull service_complete revenue from queueEvent for "customers" / "all"
  const rows: ActivityRow[] = [];

  if (category === "all" || category === "customers") {
    // Merge in financial events (service_complete with amount)
    const finWhere = {
      tenantId,
      branchId,
      kind: "service_complete",
      ...(Object.keys(createdAt).length ? { createdAt } : {}),
    };
    const finEvents = await txOrDb.queueEvent.findMany({
      where: finWhere,
      orderBy: { createdAt: "desc" },
      take: take + skip,
    });
    for (const e of finEvents) {
      rows.push({
        id: `q_${e.id}`,
        kind: "service_complete",
        detail: `₹${Number(e.amountPaid ?? 0).toLocaleString("en-AE")} collected${e.ref ? ` (ref ${e.ref})` : ""}`,
        amount: e.amountPaid ? new Decimal(e.amountPaid.toString()) : null,
        createdAt: e.createdAt,
      });
    }
  }

  for (const e of events) {
    // Don't double-add service_complete from activityEvent if we pulled from queueEvent
    if ((category === "all" || category === "customers") && e.kind === "service_complete") continue;
    rows.push({
      id: e.id,
      kind: e.kind,
      detail: e.detail,
      amount: null,
      createdAt: e.createdAt,
    });
  }

  rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return { rows: rows.slice(skip, skip + take), total };
}


export interface AppointmentSummary {
  id: string;
  bookingRef: string;
  customerName: string;
  customerPhone: string;
  startTime: number;
  endTime: number;
  totalDuration: number;
  totalAmount: string;
  status: string;
  branchId: string;
  staffName: string | null;
  services: { serviceNameSnapshot: string; durationSnapshot: number }[];
}

export async function todayAppointments(
  txOrDb: Tx | typeof db,
  tenantId: string,
  branchId: string,
): Promise<AppointmentSummary[]> {
  const today = todayStr();
  const ACTIONABLE = ["CONFIRMED", "ARRIVED", "WAITING", "IN_SERVICE", "PAYMENT_PENDING"];

  const appointments = await txOrDb.appointment.findMany({
    where: {
      tenantId,
      branchId,
      appointmentDate: today,
      status: { in: ACTIONABLE },
    },
    orderBy: { startTime: "asc" },
    take: 5,
    include: {
      services: {
        orderBy: { displayOrder: "asc" },
        select: { serviceNameSnapshot: true, durationSnapshot: true },
      },
    },
  });

  // Load staff names
  const staffIds = [...new Set(appointments.map((a) => a.assignedStaffId).filter(Boolean) as string[])];
  const employees = staffIds.length
    ? await txOrDb.employee.findMany({
        where: { tenantId, id: { in: staffIds } },
        select: { id: true, name: true },
      })
    : [];
  const empById = new Map(employees.map((e) => [e.id, e.name]));

  return appointments.map((a) => ({
    id: a.id,
    bookingRef: a.bookingRef,
    customerName: a.customerName,
    customerPhone: a.customerPhone,
    startTime: a.startTime,
    endTime: a.endTime,
    totalDuration: a.totalDuration,
    totalAmount: a.totalAmount.toFixed(2),
    status: a.status,
    branchId: a.branchId,
    staffName: a.assignedStaffId ? (empById.get(a.assignedStaffId) ?? null) : null,
    services: a.services.map((s) => ({
      serviceNameSnapshot: s.serviceNameSnapshot,
      durationSnapshot: s.durationSnapshot,
    })),
  }));
}

// ─── Ledger Rows ──────────────────────────────────────────────────────────────

export async function ledgerRows(
  txOrDb: Tx | typeof db,
  tenantId: string,
  branchId: string,
  period = "all",
  category = "financial",
): Promise<LedgerRow[]> {
  const from = period === "all" ? new Date(0) : startOf(period);
  const now = new Date();
  const timeFilter = { gte: from, lte: now };

  const rows: LedgerRow[] = [];

  if (category === "financial" || category === "all") {
    const events = await txOrDb.queueEvent.findMany({
      where: {
        tenantId,
        branchId,
        kind: "service_complete",
        createdAt: timeFilter,
      },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    for (const e of events) {
      rows.push({
        id: e.id,
        kind: "financial",
        eventKind: e.kind,
        detail: `Service completed${e.ref ? ` (${e.ref})` : ""}`,
        amount: e.amountPaid ? new Decimal(e.amountPaid.toString()) : null,
        ref: e.ref,
        createdAt: e.createdAt,
      });
    }
  }

  if (category === "activity" || category === "all") {
    const events = await txOrDb.activityEvent.findMany({
      where: { tenantId, branchId, createdAt: timeFilter },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
    for (const e of events) {
      rows.push({
        id: e.id,
        kind: "activity",
        eventKind: e.kind,
        detail: e.detail,
        amount: null,
        ref: "",
        createdAt: e.createdAt,
      });
    }
  }

  // Sort all combined rows by date desc
  rows.sort((a, b) => b.createdAt.getTime() - a.createdAt.getTime());
  return rows;
}

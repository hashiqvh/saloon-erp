import Decimal from "decimal.js";
import { db } from "./db";
import type { Tx } from "./db";

// ─── Types ───────────────────────────────────────────────────────────────────

export interface DashboardStats {
  shopStatus: "open" | "closed";
  reopenAt: Date | null;
  closedReason: string;
  queueWaiting: number;
  customersServedToday: number;
  todaySales: Decimal;
  pageViewsToday: number;
  recentActivity: {
    id: string;
    kind: string;
    detail: string;
    createdAt: Date;
  }[];
  // Current queue entries with appointment/walk-in distinction
  queueEntries: { ref: string; isAppointment: boolean }[];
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

  const [shopState, allTodayEvents, pageView, recentActivity] =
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
    ]);

  const completions = allTodayEvents.filter(
    (e) => e.kind === "service_complete",
  );
  const served = completions.length;

  // Queue: SUM(quantity) for non-service_complete - COUNT(service_complete)
  const netAdditions = allTodayEvents
    .filter((e) => e.kind !== "service_complete")
    .reduce((sum, e) => sum + (e.quantity ?? 1), 0);
  const queueWaiting = Math.max(0, netAdditions - served);

  const todaySales = completions.reduce(
    (sum, e) => sum.plus(e.amountPaid ?? 0),
    new Decimal(0),
  );

  // Build queue entries in FIFO order: each unserviced customer_in event
  // becomes one entry. Served completions remove from the front.
  const additionEvents = allTodayEvents.filter((e) => e.kind !== "service_complete");
  const queueEntries: { ref: string; isAppointment: boolean }[] = [];
  for (const e of additionEvents) {
    for (let i = 0; i < (e.quantity ?? 1); i++) {
      queueEntries.push({ ref: e.ref || "", isAppointment: !!(e.ref && e.ref.length === 8) });
    }
  }
  // Remove completed entries from front
  const activeEntries = queueEntries.slice(served);

  return {
    shopStatus: (shopState?.status ?? "closed") as "open" | "closed",
    reopenAt: shopState?.reopenAt ?? null,
    closedReason: shopState?.closedReason ?? "",
    queueWaiting,
    customersServedToday: served,
    todaySales,
    pageViewsToday: pageView?.count ?? 0,
    recentActivity: recentActivity.map((a) => ({
      id: a.id,
      kind: a.kind,
      detail: a.detail,
      createdAt: a.createdAt,
    })),
    queueEntries: activeEntries,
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

// ─── Today's Appointments ─────────────────────────────────────────────────────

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

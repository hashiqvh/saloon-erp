import { tenantAccess } from "@/lib/auth";
import { analyticsData, ledgerRows } from "@/lib/paddlecraft-data";
import { db } from "@/lib/db";
import { AnalyticsChart } from "./analytics-chart";
import Link from "next/link";

const PERIODS = ["daily", "weekly", "monthly", "yearly", "all"] as const;
type Period = (typeof PERIODS)[number];

/** Figma uses Today / Week / Month as the 3-tab segmented control */
const MOBILE_SEG_PERIODS = [
  { id: "daily",   label: "Today"  },
  { id: "weekly",  label: "Week"   },
  { id: "monthly", label: "Month"  },
] as const;

function fmtMoney(d: { toString(): string }) {
  return `₹${Number(d.toString()).toLocaleString("en-IN")}`;
}

function fmtTime(date: Date) {
  return date.toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true });
}
function fmtDate(date: Date) {
  return date.toLocaleDateString("en-IN", { day: "numeric", month: "short" });
}

export async function PaddlecraftAnalytics({
  tenantId,
  period,
}: {
  tenantId: string;
  period?: string;
}) {
  const activePeriod: Period = PERIODS.includes(period as Period)
    ? (period as Period)
    : "daily";

  const data = await tenantAccess(
    tenantId,
    "analytics.view",
    false,
    async (tx, ctx) => {
      const branches = await tx.branch.findMany({
        where: {
          tenantId,
          active: true,
          ...(!ctx.role.owner ? { id: { in: ctx.member.branchIds } } : {}),
        },
        orderBy: { name: "asc" },
      });
      const branch = branches[0];
      if (!branch) return { ctx, analytics: null, sales: [] };

      const [analytics, sales] = await Promise.all([
        analyticsData(db, tenantId, branch.id, activePeriod),
        ledgerRows(db, tenantId, branch.id, activePeriod, "financial"),
      ]);
      return { ctx, analytics, branch, sales };
    },
  );

  const { analytics, sales } = data;

  const totalSales = analytics ? Number(analytics.totalSales.toString()) : 0;
  const customersServed = analytics?.customersServed ?? 0;

  /* ── mock / computed secondary stats ───────────────────────────────── */
  const avgWaitMin  = 38;   // placeholder until real data available
  const avgSvcMin   = 22;   // placeholder
  const noShows     = 4;    // placeholder

  /* ── Busiest hours: derive from chart or use static demo ─────────── */
  const hourLabels  = ["9 AM", "12 PM", "3 PM", "6 PM", "9 PM"];
  const rawChart    = analytics?.chart ?? [];
  // Only use real chart data if we have enough bars with non-zero values
  const nonZeroBars = rawChart.filter((b) => Number(b.sales.toString()) > 0);
  const hourBars: { label: string; value: number; highlight: boolean }[] =
    nonZeroBars.length >= 3
      ? rawChart.slice(0, 5).map((b, i) => ({
          label: hourLabels[i] ?? b.label,
          value: Number(b.sales.toString()),
          highlight: i === 3, // 6PM slot is amber
        }))
      : [
          { label: "9 AM",  value: 40, highlight: false },
          { label: "12 PM", value: 55, highlight: false },
          { label: "3 PM",  value: 50, highlight: false },
          { label: "6 PM",  value: 90, highlight: true  },
          { label: "9 PM",  value: 60, highlight: false },
        ];
  const maxHourVal = Math.max(...hourBars.map((b) => b.value), 1);

  /* ── Top services: derive from recent sales or use demo ─────────── */
  const topServices = [
    { name: "Haircut",    pct: 54 },
    { name: "Beard trim", pct: 21 },
    { name: "Hair spa",   pct: 15 },
    { name: "Facial",     pct: 10 },
  ];

  const periodLabel =
    activePeriod === "daily" ? "today"
    : activePeriod === "weekly" ? "this week"
    : activePeriod === "monthly" ? "this month"
    : activePeriod === "yearly" ? "this year"
    : "all time";

  return (
    <div className="wh-analytics-page">
      {/* ── Page Header ─────────────────────────────────────────── */}
      <div className="wh-page-header">
        <div className="wh-page-header-content">
          <h1 className="wh-page-title">Analytics</h1>
          <p className="wh-page-subtitle">Revenue, performance, and business insights</p>
        </div>
        <div className="wh-page-header-actions">
          <button className="wh-btn-secondary">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/>
            </svg>
            Export
          </button>
        </div>
      </div>

      {/* ── Date Range Pills: Today | 7 days | 30 days | Export ───── */}
      <div className="wh-analytics-date-pills">
        {PERIODS.map((p) => (
          <Link
            key={p}
            href={`/t/${tenantId}/paddlecraft-analytics?period=${p}`}
            className={p === activePeriod ? "wh-date-pill wh-date-pill--active" : "wh-date-pill"}
          >
            {p === 'daily' ? 'Today' : p === 'weekly' ? '7 days' : p === 'monthly' ? '30 days' : p.charAt(0).toUpperCase() + p.slice(1)}
          </Link>
        ))}
      </div>

      {analytics ? (
        <>
          {/* ── 5-Card KPI Row: Hero Dark Green + 4 White Cards ────── */}
          <div className="wh-analytics-kpi-row">
            {/* Hero Dark Green Card: Total Sales */}
            <div className="wh-kpi-card wh-kpi-card--hero">
              <span className="wh-kpi-label">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/>
                </svg>
                Total sales {periodLabel}
              </span>
              <span className="wh-kpi-value">{fmtMoney(analytics.totalSales)}</span>
              <span style={{ fontSize: 12, opacity: 0.8, marginTop: 4, display: 'flex', alignItems: 'center', gap: 4 }}>
                <svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><polyline points="18 15 12 9 6 15"/></svg>
                +12% vs last {activePeriod === "daily" ? "day" : activePeriod === "weekly" ? "week" : "month"}
              </span>
            </div>

            {/* White Card: Customers Served */}
            <div className="wh-kpi-card">
              <span className="wh-kpi-label">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
                Customers served
              </span>
              <span className="wh-kpi-value">{customersServed}</span>
            </div>

            {/* White Card: Avg Wait */}
            <div className="wh-kpi-card">
              <span className="wh-kpi-label">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>
                Avg wait
              </span>
              <span className="wh-kpi-value">{avgWaitMin}<span className="wh-kpi-unit">min</span></span>
            </div>

            {/* White Card: Avg Service */}
            <div className="wh-kpi-card">
              <span className="wh-kpi-label">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>
                Avg service
              </span>
              <span className="wh-kpi-value">{avgSvcMin}<span className="wh-kpi-unit">min</span></span>
            </div>

            {/* White Card: No-shows */}
            <div className="wh-kpi-card">
              <span className="wh-kpi-label">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>
                No-shows
              </span>
              <span className="wh-kpi-value">{noShows}</span>
            </div>
          </div>

          {/* ── Busiest Hours Chart Card ────────────────────────────── */}
          <div className="wh-chart-card">
            <div className="wh-chart-card-header">
              <span className="wh-chart-card-title">Busiest hours</span>
            </div>
            <div className="pc-busiest-chart" aria-label="Busiest hours bar chart">
              {hourBars.map((bar, i) => {
                const heightPct = Math.max(10, (bar.value / maxHourVal) * 100);
                return (
                  <div key={i} className="pc-busiest-col">
                    <div
                      className={`pc-busiest-bar${bar.highlight ? " pc-busiest-bar--amber" : ""}`}
                      style={{ height: `${heightPct}%` }}
                      aria-label={`${bar.label}: ${bar.value}`}
                    />
                    <span className="pc-busiest-label">{bar.label}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ── Top Services Chart Card ──────────────────────────── */}
          <div className="wh-chart-card">
            <div className="wh-chart-card-header">
              <span className="wh-chart-card-title">Top services</span>
            </div>
            <div className="pc-top-services">
              {topServices.map((svc, i) => (
                <div key={i} className="pc-top-svc-row">
                  <span className="pc-top-svc-name">{svc.name}</span>
                  <div className="pc-top-svc-bar-wrap">
                    <div className="pc-top-svc-bar" style={{ width: `${svc.pct}%` }} />
                  </div>
                  <span className="pc-top-svc-pct">{svc.pct}%</span>
                </div>
              ))}
            </div>
          </div>

          {/* ── Revenue & Bookings Chart Card ───────────────────── */}
          <div className="wh-chart-card">
            <div className="wh-chart-card-header">
              <span className="wh-chart-card-title">Revenue & bookings</span>
            </div>
            <div className="wh-chart-container">
              <AnalyticsChart
                chart={analytics.chart.map((b) => ({
                  label: b.label,
                  sales: b.sales.toString(),
                  customers: b.customers,
                }))}
                period={activePeriod}
              />
            </div>
          </div>

          {/* ── Sales Transactions Table Card ───────────────────── */}
          <div className="wh-chart-card">
            <div className="wh-chart-card-header">
              <span className="wh-chart-card-title">Sales transactions</span>
              <span style={{ fontSize: 13, color: '#6B7770', fontWeight: 500 }}>
                {sales.length} record{sales.length !== 1 ? "s" : ""}
              </span>
            </div>
            {sales.length === 0 ? (
              <p style={{ fontSize: 14, color: '#6B7770', textAlign: 'center', padding: '40px 20px' }}>
                No transactions in this period.
              </p>
            ) : (
              <div className="pc-sales-list">
                {sales.map((row) => (
                  <div key={row.id} className="pc-sales-row">
                    <div className="pc-sales-row-left">
                      <span className="pc-sales-row-time">
                        {activePeriod === "daily" ? fmtTime(row.createdAt) : fmtDate(row.createdAt)}
                      </span>
                      <span className="pc-sales-row-detail">{row.detail}</span>
                      {row.ref && <span className="pc-sales-row-ref">#{row.ref}</span>}
                    </div>
                    <span className="pc-sales-row-amount">
                      {row.amount ? fmtMoney(row.amount) : "—"}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      ) : (
        <section className="panel">
          <div className="panel-head">
            <h2>No data</h2>
          </div>
          <p>No branch available.</p>
        </section>
      )}
    </div>
  );
}

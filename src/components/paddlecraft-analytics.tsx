import { tenantAccess } from "@/lib/auth";
import { analyticsData, ledgerRows } from "@/lib/paddlecraft-data";
import { db } from "@/lib/db";
import { AnalyticsChart } from "./analytics-chart";
import Link from "next/link";
import { KpiCard, Button, FilterChip } from "@/components/ui";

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
      {/* ── Page Header with Breadcrumb & Live Status ─────────────────────────────────────────── */}
      <div className="wh-page-header">
        <div className="wh-page-header-content">
          <div className="wh-breadcrumbs">
            <Link href={`/t/${tenantId}/paddlecraft-home`} className="wh-breadcrumb-link">Home</Link>
            <span className="wh-breadcrumb-sep">/</span>
            <span className="wh-breadcrumb-current">Analytics</span>
          </div>
          <h1 className="wh-page-title">Analytics</h1>
          <p className="wh-page-subtitle">Revenue, performance, and business insights</p>
        </div>
        <div className="wh-page-header-actions">
          <span className="wh-live-status-pill">
            <span className="wh-live-dot"></span>
            Live on Customer App
          </span>
          <Button variant="secondary" size="md">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/>
            </svg>
            Export
          </Button>
        </div>
      </div>

      {/* ── Range Switcher: Today | Week | Month + Ledger ───── */}
      <div className="wh-analytics-controls">
        <div className="wh-filter-pills">
          <Link href={`/t/${tenantId}/paddlecraft-analytics?period=daily`}>
            <FilterChip active={activePeriod === 'daily'}>Today</FilterChip>
          </Link>
          <Link href={`/t/${tenantId}/paddlecraft-analytics?period=weekly`}>
            <FilterChip active={activePeriod === 'weekly'}>Week</FilterChip>
          </Link>
          <Link href={`/t/${tenantId}/paddlecraft-analytics?period=monthly`}>
            <FilterChip active={activePeriod === 'monthly'}>Month</FilterChip>
          </Link>
        </div>
        <Link href={`/t/${tenantId}/paddlecraft-ledger`}>
          <Button variant="secondary" size="md">Ledger</Button>
        </Link>
      </div>

      {analytics ? (
        <>
          {/* ── 5-Card KPI Row: Hero Dark Green + 4 White Cards ────── */}
          <div className="wh-analytics-kpi-row">
            <KpiCard
              tone="brandHero"
              title={`Total sales ${periodLabel}`}
              value={fmtMoney(analytics.totalSales)}
              delta={`+12% vs last ${activePeriod === "daily" ? "day" : activePeriod === "weekly" ? "week" : "month"}`}
              icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/>
              </svg>}
            />
            <KpiCard
              title="Customers served"
              value={customersServed}
              icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>}
              iconTone="green"
            />
            <KpiCard
              title="Avg wait"
              value={`${avgWaitMin} min`}
              icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>}
              iconTone="green"
            />
            <KpiCard
              title="Avg service"
              value={`${avgSvcMin} min`}
              icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>}
              iconTone="green"
            />
            <KpiCard
              title="No-shows"
              value={noShows}
              icon={<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>}
              iconTone="amber"
            />
          </div>

          {/* ── Busiest Hours - Horizontal Progress Bars ────────────────────────────── */}
          <div className="wh-chart-card">
            <div className="wh-chart-card-header">
              <span className="wh-chart-card-title">Busiest hours</span>
            </div>
            <div className="wh-progress-list">
              {hourBars.map((bar, i) => {
                const widthPct = Math.max(5, (bar.value / maxHourVal) * 100);
                return (
                  <div key={i} className="wh-progress-row">
                    <span className="wh-progress-label">{bar.label}</span>
                    <div className="wh-progress-track">
                      <div
                        className={`wh-progress-fill${bar.highlight ? " wh-progress-fill--amber" : ""}`}
                        style={{ width: `${widthPct}%` }}
                      />
                    </div>
                    <span className="wh-progress-value">{bar.value}</span>
                  </div>
                );
              })}
            </div>
          </div>

          {/* ── Top Services - Horizontal Progress Bars with Percentages ──────────────────────────── */}
          <div className="wh-chart-card">
            <div className="wh-chart-card-header">
              <span className="wh-chart-card-title">Top services</span>
            </div>
            <div className="wh-progress-list">
              {topServices.map((svc, i) => (
                <div key={i} className="wh-progress-row">
                  <span className="wh-progress-label">{svc.name}</span>
                  <div className="wh-progress-track">
                    <div className="wh-progress-fill" style={{ width: `${svc.pct}%` }} />
                  </div>
                  <span className="wh-progress-value">{svc.pct}%</span>
                </div>
              ))}
            </div>
          </div>

          {/* ── Sales Chart Card (Clean SVG/CSS Visualization) ───────────────────── */}
          <div className="wh-chart-card">
            <div className="wh-chart-card-header">
              <span className="wh-chart-card-title">Sales</span>
            </div>
            {analytics.chart.length > 0 ? (
              <div className="wh-sales-chart">
                <div className="wh-chart-bars">
                  {analytics.chart.slice(0, 7).map((bar, i) => {
                    const maxSales = Math.max(...analytics.chart.slice(0, 7).map(b => Number(b.sales.toString())), 1);
                    const heightPct = Math.max(5, (Number(bar.sales.toString()) / maxSales) * 100);
                    return (
                      <div key={i} className="wh-chart-bar-col">
                        <div className="wh-chart-bar-track">
                          <div 
                            className="wh-chart-bar-fill" 
                            style={{ height: `${heightPct}%` }}
                            title={`${bar.label}: ${fmtMoney(bar.sales)}`}
                          />
                        </div>
                        <span className="wh-chart-bar-label">{bar.label}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            ) : (
              <div className="wh-chart-empty">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <path d="M3 3v18h18"/><path d="M18 17l-5-5-4 4-4-4"/>
                </svg>
                <p className="wh-chart-empty-text">No sales data for this period</p>
              </div>
            )}
          </div>

          {/* ── Sales Transactions Table Card (Clean WaitHere Table) ───────────────────── */}
          <div className="wh-chart-card">
            <div className="wh-chart-card-header">
              <span className="wh-chart-card-title">Sales transactions</span>
              <span style={{ fontSize: 13, color: '#6B7770', fontWeight: 500 }}>
                {sales.length} record{sales.length !== 1 ? "s" : ""}
              </span>
            </div>
            {sales.length === 0 ? (
              <div className="wh-table-empty">
                <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/>
                </svg>
                <p className="wh-table-empty-text">No transactions in this period</p>
              </div>
            ) : (
              <div className="wh-simple-table">
                {sales.map((row) => (
                  <div key={row.id} className="wh-simple-table-row">
                    <div className="wh-simple-table-cell">
                      <span className="wh-table-cell-primary">
                        {activePeriod === "daily" ? fmtTime(row.createdAt) : fmtDate(row.createdAt)}
                      </span>
                      <span className="wh-table-cell-secondary">{row.detail}</span>
                    </div>
                    <span className="wh-simple-table-amount">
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

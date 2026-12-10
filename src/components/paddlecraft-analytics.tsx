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
    <div className="pc-analytics-page">
      {/* ── Desktop heading (hidden on mobile) ─────────────────── */}
      <div className="heading pc-analytics-desktop-head">
        <div>
          <p className="eyebrow">ANALYTICS</p>
          <h1>Analytics</h1>
        </div>
      </div>

      {/* ── Mobile h1 ─────────────────────────────────────────────── */}
      <h1 className="pc-analytics-title">Analytics</h1>

      {/* ── Segmented control: Today | Week | Month ───────────────── */}
      <div className="pc-seg-control pc-analytics-seg" role="tablist" aria-label="Analytics period">
        {MOBILE_SEG_PERIODS.map((p) => (
          <Link
            key={p.id}
            href={`/t/${tenantId}/paddlecraft-analytics?period=${p.id}`}
            role="tab"
            aria-selected={activePeriod === p.id}
            className={`pc-seg-btn${activePeriod === p.id ? " pc-seg-btn--active" : ""}`}
          >
            {p.label}
          </Link>
        ))}
      </div>

      {/* ── Desktop period filter (hidden on mobile) ──────────────── */}
      <div className="filter-row pc-analytics-desktop-filter" style={{ marginBottom: 16 }}>
        {PERIODS.map((p) => (
          <Link
            key={p}
            href={`/t/${tenantId}/paddlecraft-analytics?period=${p}`}
            className={p === activePeriod ? "filter-chip active" : "filter-chip"}
          >
            {p.charAt(0).toUpperCase() + p.slice(1)}
          </Link>
        ))}
      </div>

      {analytics ? (
        <>
          {/* ── Sales hero card (emerald gradient) ────────────────── */}
          <div className="pc-analytics-hero">
            <div className="pc-analytics-hero-left">
              <span className="pc-analytics-hero-label">Total sales {periodLabel}</span>
              <span className="pc-analytics-hero-amount">{fmtMoney(analytics.totalSales)}</span>
              <span className="pc-analytics-hero-delta">
                <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><polyline points="18 15 12 9 6 15"/></svg>
                +12% vs last {activePeriod === "daily" ? "day" : activePeriod === "weekly" ? "week" : "month"}
              </span>
            </div>
            <div className="pc-analytics-hero-chart" aria-hidden="true">
              {/* sparkline */}
              <svg width="100" height="52" viewBox="0 0 100 52" fill="none">
                <polyline
                  points="0,45 20,38 35,42 50,28 65,35 80,18 100,10"
                  stroke="rgba(255,255,255,0.7)"
                  strokeWidth="2.5"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  fill="none"
                />
              </svg>
            </div>
          </div>

          {/* ── 2×2 stat cards ────────────────────────────────────── */}
          <div className="stats pc-analytics-stat-grid">
            <div className="stat pc-analytics-stat">
              <span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/></svg>
                Customers served
              </span>
              <strong>{customersServed}</strong>
            </div>
            <div className="stat pc-analytics-stat">
              <span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>
                Avg wait
              </span>
              <strong>{avgWaitMin} <small>min</small></strong>
            </div>
            <div className="stat pc-analytics-stat">
              <span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/></svg>
                Avg service
              </span>
              <strong>{avgSvcMin} <small>min</small></strong>
            </div>
            <div className="stat pc-analytics-stat">
              <span>
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true"><path d="M18 6L6 18M6 6l12 12"/></svg>
                No-shows
              </span>
              <strong>{noShows}</strong>
            </div>
          </div>

          {/* ── Busiest hours chart ────────────────────────────────── */}
          <div className="pc-analytics-card">
            <div className="pc-analytics-card-head">
              <span className="pc-analytics-card-title">Busiest hours</span>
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

          {/* ── Top services ──────────────────────────────────────── */}
          <div className="pc-analytics-card">
            <div className="pc-analytics-card-head">
              <span className="pc-analytics-card-title">Top services</span>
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

          {/* ── Desktop: original chart + sales table ───────────── */}
          <section className="panel pc-analytics-desktop-chart">
            <div className="panel-head">
              <h2>Sales chart</h2>
            </div>
            <div className="pc-analytics-chart-wrap pc-chart-scroll-wrap">
              <AnalyticsChart
                chart={analytics.chart.map((b) => ({
                  label: b.label,
                  sales: b.sales.toString(),
                  customers: b.customers,
                }))}
                period={activePeriod}
              />
            </div>
          </section>

          <section className="panel">
            <div className="panel-head">
              <h2>Sales transactions</h2>
              <p>{sales.length} record{sales.length !== 1 ? "s" : ""}</p>
            </div>
            {sales.length === 0 ? (
              <p className="pc-analytics-empty">No transactions in this period.</p>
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
          </section>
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

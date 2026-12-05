import { tenantAccess, requireUser } from "@/lib/auth";
import { paddlecraftLinks } from "@/lib/navigation";
import { analyticsData } from "@/lib/paddlecraft-data";
import { db } from "@/lib/db";
import { PaddlecraftShell } from "./paddlecraft-shell";
import { AnalyticsChart } from "./analytics-chart";

const PERIODS = ["daily", "weekly", "monthly", "yearly", "all"] as const;
type Period = (typeof PERIODS)[number];

function fmtMoney(d: { toString(): string }) {
  return `₹${Number(d.toString()).toLocaleString("en-IN")}`;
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

  const user = await requireUser();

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
      if (!branch) return { ctx, analytics: null };

      const analytics = await analyticsData(db, tenantId, branch.id, activePeriod);
      return { ctx, analytics, branch };
    },
  );

  const links = paddlecraftLinks(tenantId);
  const { analytics } = data;

  return (
    <PaddlecraftShell
      tenantId={tenantId}
      name={data.ctx.tenant.name}
      user={user.name}
      appearance={user.appearance}
      section="paddlecraft-analytics"
      links={links}
      color={data.ctx.tenant.color}
      logo={data.ctx.tenant.logo ? `/t/${tenantId}/logo` : undefined}
    >
      <div className="heading">
        <div>
          <p className="eyebrow">WAITHERE.PADDLECRAFT</p>
          <h1>Analytics</h1>
        </div>
      </div>

      {/* Period filter */}
      <div className="filter-row" style={{ marginBottom: 16 }}>
        {PERIODS.map((p) => (
          <a
            key={p}
            href={`/t/${tenantId}/paddlecraft-analytics?period=${p}`}
            className={p === activePeriod ? "filter-chip active" : "filter-chip"}
          >
            {p.charAt(0).toUpperCase() + p.slice(1)}
          </a>
        ))}
      </div>

      {analytics ? (
        <>
          {/* Metric cards */}
          <div className="stats">
            <div className="stat">
              <span>Total sales</span>
              <strong>{fmtMoney(analytics.totalSales)}</strong>
            </div>
            <div className="stat">
              <span>Customers served</span>
              <strong>{analytics.customersServed}</strong>
            </div>
            <div className="stat">
              <span>Avg per customer</span>
              <strong>{fmtMoney(analytics.avgPerCustomer)}</strong>
            </div>
            <div className="stat">
              <span>Page views</span>
              <strong>{analytics.pageViews}</strong>
            </div>
          </div>

          {/* Chart */}
          <section className="panel">
            <div className="panel-head">
              <h2>Sales chart</h2>
            </div>
            <div className="panel-body">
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
        </>
      ) : (
        <section className="panel">
          <div className="panel-head">
            <h2>No data</h2>
          </div>
          <p>No branch available.</p>
        </section>
      )}
    </PaddlecraftShell>
  );
}

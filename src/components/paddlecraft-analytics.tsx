import { tenantAccess, requireUser } from "@/lib/auth";
import { paddlecraftLinks } from "@/lib/navigation";
import { analyticsData, type DateFilter } from "@/lib/paddlecraft-data";
import { db } from "@/lib/db";
import { PaddlecraftShell } from "./paddlecraft-shell";
import { Stats } from "./ui";
import { AnalyticsChart } from "./analytics-chart";

const FILTERS: { key: DateFilter; label: string }[] = [
  { key: "daily",   label: "Daily" },
  { key: "weekly",  label: "Weekly" },
  { key: "monthly", label: "Monthly" },
  { key: "yearly",  label: "Yearly" },
  { key: "all",     label: "All Time" },
];

function todayISO() {
  return new Date().toISOString().slice(0, 10);
}

export async function PaddlecraftAnalytics({
  tenantId,
  branchId,
  filter,
}: {
  tenantId: string;
  branchId?: string;
  filter?: string;
}) {
  const user = await requireUser();
  const selectedFilter: DateFilter =
    (FILTERS.find((f) => f.key === filter)?.key as DateFilter) ?? "daily";

  const data = await tenantAccess(tenantId, "dashboard.view", false, async (tx, ctx) => {
    const branches = await tx.branch.findMany({
      where: {
        tenantId,
        active: true,
        ...(!ctx.role.owner ? { id: { in: ctx.member.branchIds } } : {}),
      },
      orderBy: { name: "asc" },
    });

    const selectedBranch = branches.find((b) => b.id === branchId) ?? branches[0];
    const analytics = selectedBranch
      ? await analyticsData(db, tenantId, selectedBranch.id, selectedFilter)
      : null;

    return { ctx, branches, selectedBranch, analytics };
  });

  const links = paddlecraftLinks(tenantId, data.ctx.role);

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
      {/* ── Page heading ── */}
      <div className="heading">
        <div>
          <p className="eyebrow">WAITHERE.PADDLECRAFT</p>
          <h1>Analytics</h1>
          <p className="heading-desc">Sales, service completions and customer page traffic</p>
        </div>
      </div>

      {/* ── Branch tabs ── */}
      {data.branches.length > 1 && (
        <div className="filter-row">
          {data.branches.map((b) => (
            <a
              key={b.id}
              href={`/t/${tenantId}/paddlecraft-analytics?branch=${b.id}&filter=${selectedFilter}`}
              className={b.id === data.selectedBranch?.id ? "filter-chip active" : "filter-chip"}
            >
              {b.name}
            </a>
          ))}
        </div>
      )}

      {/* ── Filter card: period chips + reporting date ── */}
      <div className="pc-filter-card">
        <div className="filter-row">
          {FILTERS.map((f) => (
            <a
              key={f.key}
              href={`/t/${tenantId}/paddlecraft-analytics?branch=${data.selectedBranch?.id ?? ""}&filter=${f.key}`}
              className={f.key === selectedFilter ? "filter-chip active" : "filter-chip"}
            >
              {f.label}
            </a>
          ))}
        </div>
        {selectedFilter === "daily" && (
          <div className="pc-date-row">
            <label htmlFor="analytics-date">Reporting date</label>
            <input
              id="analytics-date"
              type="date"
              defaultValue={todayISO()}
              readOnly
            />
          </div>
        )}
      </div>

      {data.analytics ? (
        <>
          {/* ── Stat cards ── */}
          <Stats
            items={[
              {
                label: "Total sales",
                value: `₹${Number(data.analytics.totalSales).toLocaleString("en-IN")}`,
                note: FILTERS.find((f) => f.key === selectedFilter)?.label ?? "",
              },
              {
                label: "Customers served",
                value: data.analytics.customersServed,
                note: "completed services",
              },
              {
                label: "Average sale",
                value: `₹${Number(data.analytics.avgPerCustomer).toLocaleString("en-IN")}`,
                note: "per service",
              },
              {
                label: "Page views",
                value: data.analytics.pageViewTotal,
                note: "WaitHere visits",
              },
            ]}
          />

          {/* ── Chart ── */}
          <section className="panel">
            <div className="panel-head" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
              <h2>Sales by period</h2>
              <span style={{ fontSize: 12, color: "var(--muted)" }}>INR</span>
            </div>
            {data.analytics.buckets.length === 0 ? (
              <p className="empty">Select a bar to see its sales and customer count.</p>
            ) : (
              <AnalyticsChart buckets={data.analytics.buckets} />
            )}
          </section>
        </>
      ) : (
        <section className="panel">
          <div className="panel-head"><h2>No branch available</h2></div>
          <p>No active branch found for analytics.</p>
        </section>
      )}
    </PaddlecraftShell>
  );
}

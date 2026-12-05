import { tenantAccess, requireUser } from "@/lib/auth";
import { paddlecraftLinks } from "@/lib/navigation";
import { analyticsData, type DateFilter } from "@/lib/paddlecraft-data";
import { db } from "@/lib/db";
import { PaddlecraftShell } from "./paddlecraft-shell";
import { Heading, Panel, Stats } from "./ui";
import { AnalyticsChart } from "./analytics-chart";

const FILTERS: { key: DateFilter; label: string }[] = [
  { key: "daily", label: "Today" },
  { key: "weekly", label: "This Week" },
  { key: "monthly", label: "This Month" },
  { key: "yearly", label: "This Year" },
  { key: "all", label: "All Time" },
];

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
    (FILTERS.find((f) => f.key === filter)?.key as DateFilter) ?? "monthly";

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
      <Heading
        eyebrow={`${data.ctx.tenant.name.toUpperCase()} / ANALYTICS`}
        title="Analytics"
      />

      {/* Branch tabs */}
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

      {/* Date filter tabs */}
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

      {data.analytics ? (
        <>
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
                label: "Average per customer",
                value: `₹${data.analytics.avgPerCustomer}`,
                note: "per service",
              },
              {
                label: "Page views",
                value: data.analytics.pageViewTotal,
                note: "WaitHere visits",
              },
            ]}
          />

          <Panel title="Sales chart" description={FILTERS.find((f) => f.key === selectedFilter)?.label}>
            <AnalyticsChart buckets={data.analytics.buckets} />
          </Panel>
        </>
      ) : (
        <Panel title="No branch available">
          <p>No active branch found for analytics.</p>
        </Panel>
      )}
    </PaddlecraftShell>
  );
}

import { tenantAccess, requireUser } from "@/lib/auth";
import { paddlecraftLinks } from "@/lib/navigation";
import { ledgerRows, type DateFilter } from "@/lib/paddlecraft-data";
import { db } from "@/lib/db";
import { PaddlecraftShell } from "./paddlecraft-shell";
import { Heading, Panel, Stats } from "./ui";

const DATE_FILTERS: { key: DateFilter; label: string }[] = [
  { key: "daily", label: "Today" },
  { key: "weekly", label: "This Week" },
  { key: "monthly", label: "This Month" },
  { key: "yearly", label: "This Year" },
  { key: "all", label: "All Time" },
];

type Category = "financial" | "activity" | "all";
const CATEGORIES: { key: Category; label: string }[] = [
  { key: "financial", label: "Financial" },
  { key: "activity", label: "Activity" },
  { key: "all", label: "All Ledger" },
];

const kindLabels: Record<string, string> = {
  service_complete: "Service completed",
  shop_opened: "Shop opened",
  shop_closed: "Shop closed",
  customer_in: "Customer arrived",
  page_view: "Page viewed",
};

function fmt(d: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "short",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

export async function PaddlecraftLedger({
  tenantId,
  branchId,
  filter,
  category,
}: {
  tenantId: string;
  branchId?: string;
  filter?: string;
  category?: string;
}) {
  const user = await requireUser();
  const selectedFilter: DateFilter =
    (DATE_FILTERS.find((f) => f.key === filter)?.key as DateFilter) ?? "monthly";
  const selectedCategory: Category =
    (CATEGORIES.find((c) => c.key === category)?.key as Category) ?? "financial";

  const data = await tenantAccess(tenantId, "finance.view", false, async (tx, ctx) => {
    const branches = await tx.branch.findMany({
      where: {
        tenantId,
        active: true,
        ...(!ctx.role.owner ? { id: { in: ctx.member.branchIds } } : {}),
      },
      orderBy: { name: "asc" },
    });

    const selectedBranch = branches.find((b) => b.id === branchId) ?? branches[0];

    const ledger = selectedBranch
      ? await ledgerRows(db, tenantId, selectedBranch.id, selectedFilter, selectedCategory)
      : null;

    return { ctx, branches, selectedBranch, ledger };
  });

  const links = paddlecraftLinks(tenantId, data.ctx.role);

  const pdfParams = new URLSearchParams({
    branch: data.selectedBranch?.id ?? "",
    filter: selectedFilter,
    category: selectedCategory,
  });

  return (
    <PaddlecraftShell
      tenantId={tenantId}
      name={data.ctx.tenant.name}
      user={user.name}
      appearance={user.appearance}
      section="paddlecraft-ledger"
      links={links}
      color={data.ctx.tenant.color}
      logo={data.ctx.tenant.logo ? `/t/${tenantId}/logo` : undefined}
    >
      <Heading
        eyebrow={`${data.ctx.tenant.name.toUpperCase()} / LEDGER`}
        title="Ledger"
      />

      {/* Branch tabs */}
      {data.branches.length > 1 && (
        <div className="filter-row">
          {data.branches.map((b) => (
            <a
              key={b.id}
              href={`/t/${tenantId}/paddlecraft-ledger?branch=${b.id}&filter=${selectedFilter}&category=${selectedCategory}`}
              className={b.id === data.selectedBranch?.id ? "filter-chip active" : "filter-chip"}
            >
              {b.name}
            </a>
          ))}
        </div>
      )}

      {/* Date filter */}
      <div className="filter-row">
        {DATE_FILTERS.map((f) => (
          <a
            key={f.key}
            href={`/t/${tenantId}/paddlecraft-ledger?branch=${data.selectedBranch?.id ?? ""}&filter=${f.key}&category=${selectedCategory}`}
            className={f.key === selectedFilter ? "filter-chip active" : "filter-chip"}
          >
            {f.label}
          </a>
        ))}
      </div>

      {/* Category filter */}
      <div className="filter-row">
        {CATEGORIES.map((c) => (
          <a
            key={c.key}
            href={`/t/${tenantId}/paddlecraft-ledger?branch=${data.selectedBranch?.id ?? ""}&filter=${selectedFilter}&category=${c.key}`}
            className={c.key === selectedCategory ? "filter-chip active" : "filter-chip"}
          >
            {c.label}
          </a>
        ))}
      </div>

      {data.ledger ? (
        <>
          {(selectedCategory === "financial" || selectedCategory === "all") && (
            <Stats
              items={[
                {
                  label: "Total collected",
                  value: `₹${Number(data.ledger.financialTotal).toLocaleString("en-IN")}`,
                  note: `${DATE_FILTERS.find((f) => f.key === selectedFilter)?.label} · Financial`,
                },
              ]}
            />
          )}

          <Panel title="Ledger entries">
            <div className="ledger-toolbar">
              <a
                href={`/t/${tenantId}/paddlecraft-ledger-pdf?${pdfParams}`}
                className="secondary"
                download
              >
                Download PDF
              </a>
            </div>
            <div className="table-wrap">
              <table>
                <thead>
                  <tr>
                    <th>Date &amp; time</th>
                    <th>Event</th>
                    <th>Description</th>
                    <th>Reference</th>
                    {(selectedCategory === "financial" || selectedCategory === "all") && (
                      <th className="num">Amount (₹)</th>
                    )}
                  </tr>
                </thead>
                <tbody>
                  {data.ledger.rows.map((row) => (
                    <tr key={row.id}>
                      <td>{fmt(row.createdAt)}</td>
                      <td>{kindLabels[row.kind] ?? row.kind}</td>
                      <td>{row.description}</td>
                      <td><code>{row.ref || "—"}</code></td>
                      {(selectedCategory === "financial" || selectedCategory === "all") && (
                        <td className="num">
                          {row.amount ? `₹${Number(row.amount).toLocaleString("en-IN")}` : "—"}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
                {(selectedCategory === "financial" || selectedCategory === "all") &&
                  data.ledger.financialTotal !== "0.00" && (
                    <tfoot>
                      <tr>
                        <td colSpan={4}><strong>Total</strong></td>
                        <td className="num">
                          <strong>₹{Number(data.ledger.financialTotal).toLocaleString("en-IN")}</strong>
                        </td>
                      </tr>
                    </tfoot>
                  )}
              </table>
              {data.ledger.rows.length === 0 && (
                <p className="empty">No records found for this filter combination.</p>
              )}
            </div>
          </Panel>
        </>
      ) : (
        <Panel title="No branch available">
          <p>No active branch found for the ledger.</p>
        </Panel>
      )}
    </PaddlecraftShell>
  );
}

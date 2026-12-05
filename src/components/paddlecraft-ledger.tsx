import { tenantAccess, requireUser } from "@/lib/auth";
import { paddlecraftLinks } from "@/lib/navigation";
import { ledgerRows, type DateFilter } from "@/lib/paddlecraft-data";
import { db } from "@/lib/db";
import { PaddlecraftShell } from "./paddlecraft-shell";
import { Stats } from "./ui";

const DATE_FILTERS: { key: DateFilter; label: string }[] = [
  { key: "daily",   label: "Daily" },
  { key: "weekly",  label: "Weekly" },
  { key: "monthly", label: "Monthly" },
  { key: "yearly",  label: "Yearly" },
  { key: "all",     label: "All Time" },
];

type Category = "financial" | "activity" | "all";
const CATEGORIES: { key: Category; label: string }[] = [
  { key: "financial", label: "Financial" },
  { key: "activity",  label: "Activity" },
  { key: "all",       label: "All Ledger" },
];

const kindLabels: Record<string, string> = {
  service_complete: "Service completed",
  shop_opened:      "Shop opened",
  shop_closed:      "Shop closed",
  customer_in:      "Customer arrived",
  page_view:        "Page viewed",
};

function fmt(d: Date) {
  return new Intl.DateTimeFormat("en-AE", {
    timeZone: "Asia/Dubai",
    year:   "numeric",
    month:  "short",
    day:    "2-digit",
    hour:   "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

function todayISO() {
  return new Date().toISOString().slice(0, 10);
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
    (DATE_FILTERS.find((f) => f.key === filter)?.key as DateFilter) ?? "daily";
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
    branch:   data.selectedBranch?.id ?? "",
    filter:   selectedFilter,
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
      {/* ── Page heading with PDF action ── */}
      <div className="heading">
        <div>
          <p className="eyebrow">WAITHERE.PADDLECRAFT</p>
          <h1>Ledger</h1>
          <p className="heading-desc">Financial transactions and salon activity</p>
        </div>
        <a
          href={`/t/${tenantId}/paddlecraft-ledger-pdf?${pdfParams}`}
          className="pc-heading-action"
          download
        >
          Download<br />PDF
        </a>
      </div>

      {/* ── Branch tabs ── */}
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

      {/* ── Filter card: period chips + date ── */}
      <div className="pc-filter-card">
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
        {selectedFilter === "daily" && (
          <div className="pc-date-row">
            <label htmlFor="ledger-date">Reporting date</label>
            <input
              id="ledger-date"
              type="date"
              defaultValue={todayISO()}
              readOnly
            />
          </div>
        )}
      </div>

      {/* ── Category filter ── */}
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
          {/* ── Transactions ── */}
          <section className="panel">
            {/* Total + category label */}
            {(selectedCategory === "financial" || selectedCategory === "all") && (
              <div className="pc-ledger-total">
                <span className="pc-ledger-total-label">
                  {CATEGORIES.find((c) => c.key === selectedCategory)?.label}
                </span>
                <span className="pc-ledger-total-value">
                  ₹{Number(data.ledger.financialTotal).toLocaleString("en-IN")}
                </span>
              </div>
            )}

            {/* Transaction list */}
            {data.ledger.rows.length === 0 ? (
              <p className="empty">No records found for this filter combination.</p>
            ) : (
              <ul className="pc-txn-list">
                {data.ledger.rows.map((row) => (
                  <li key={row.id} className="pc-txn-item">
                    <div className="pc-txn-info">
                      <div className="pc-txn-name">
                        {kindLabels[row.kind] ?? row.kind}
                        {row.description && row.description !== "Service completed"
                          ? ` · ${row.description}`
                          : ""}
                        {row.ref ? ` · ${row.ref}` : ""}
                      </div>
                      <div className="pc-txn-meta">{fmt(row.createdAt)}</div>
                    </div>
                    {row.amount && (
                      <span className="pc-txn-amount">
                        ₹{Number(row.amount).toLocaleString("en-IN")}
                      </span>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>
        </>
      ) : (
        <section className="panel">
          <div className="panel-head"><h2>No branch available</h2></div>
          <p>No active branch found for the ledger.</p>
        </section>
      )}
    </PaddlecraftShell>
  );
}

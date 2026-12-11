import { tenantAccess } from "@/lib/auth";
import { ledgerRows } from "@/lib/paddlecraft-data";
import { db } from "@/lib/db";
import Decimal from "decimal.js";
import Link from "next/link";
import { Download } from "lucide-react";
import { LedgerPdfButton } from "./ledger-pdf-button";
import { KpiCard, Button, FilterChip } from "@/components/ui";

const PERIODS = ["daily", "weekly", "monthly", "yearly", "all"] as const;
const CATEGORIES = ["financial", "activity", "all"] as const;
type Period = (typeof PERIODS)[number];
type Category = (typeof CATEGORIES)[number];

function fmtDate(d: Date) {
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

const kindLabel: Record<string, string> = {
  service_complete: "Service completed",
  shop_opened: "Shop opened",
  shop_closed: "Shop closed",
  customer_in: "Customer arrived",
  queue_adjust: "Bookings adjustment",
  page_view: "Page viewed",
};

export async function PaddlecraftLedger({
  tenantId,
  period,
  category,
}: {
  tenantId: string;
  period?: string;
  category?: string;
}) {
  const activePeriod: Period = PERIODS.includes(period as Period)
    ? (period as Period)
    : "all";
  const activeCategory: Category = CATEGORIES.includes(category as Category)
    ? (category as Category)
    : "financial";


  const data = await tenantAccess(
    tenantId,
    "ledger.view",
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
      if (!branch) return { ctx, rows: [], branch: null };
      const rows = await ledgerRows(
        db,
        tenantId,
        branch.id,
        activePeriod,
        activeCategory,
      );
      return { ctx, rows, branch };
    },
  );

  const { rows } = data;

  const totalFinancial = rows
    .filter((r) => r.kind === "financial" && r.amount)
    .reduce((s, r) => s.plus(r.amount!.toString()), new Decimal(0));

  // Serialize rows for the client PDF component (Dates → ISO strings)
  const serializedRows = rows.map((r) => ({
    id: r.id,
    createdAt: r.createdAt.toISOString(),
    eventKind: r.eventKind,
    detail: r.detail ?? "",
    kind: r.kind as "financial" | "activity",
    amount: r.amount ? r.amount.toString() : null,
  }));

  return (
    <div className="wh-ledger-page">
      {/* Page Header */}
      <div className="wh-page-header">
        <div className="wh-page-header-content">
          <h1 className="wh-page-title">Ledger</h1>
          <p className="wh-page-subtitle">Financial transactions and activity log</p>
        </div>
        <div className="wh-page-header-actions">
          <LedgerPdfButton
            rows={serializedRows}
            tenantName={data.ctx.tenant.name}
            period={activePeriod}
            category={activeCategory}
          />
        </div>
      </div>

      {/* Filter Pills */}
      <div className="wh-filter-toolbar" style={{ marginBottom: 16 }}>
        <div className="wh-filter-pills">
          {PERIODS.map((p) => (
            <Link
              key={p}
              href={`/t/${tenantId}/paddlecraft-ledger?period=${p}&category=${activeCategory}`}
              className={p === activePeriod ? "wh-filter-pill wh-filter-pill--active" : "wh-filter-pill"}
            >
              {p.charAt(0).toUpperCase() + p.slice(1)}
            </Link>
          ))}
        </div>
        <div className="wh-filter-pills">
          {CATEGORIES.map((c) => (
            <Link
              key={c}
              href={`/t/${tenantId}/paddlecraft-ledger?period=${activePeriod}&category=${c}`}
              className={c === activeCategory ? "wh-filter-pill wh-filter-pill--active" : "wh-filter-pill"}
            >
              {c.charAt(0).toUpperCase() + c.slice(1)}
            </Link>
          ))}
        </div>
      </div>

      {/* 3 KPI Cards in 3-Column Grid */}
      {activeCategory !== "activity" && rows.some((r) => r.kind === "financial") && (
        <div className="wh-ledger-kpi-grid">
          <KpiCard
            title="Total sales"
            value={`₹${Number(totalFinancial).toLocaleString("en-IN")}`}
            subtext={activePeriod === "daily" ? "Today" : activePeriod === "weekly" ? "This week" : activePeriod === "monthly" ? "This month" : "All time"}
            icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/>
            </svg>}
            iconTone="green"
          />
          <KpiCard
            title="Transactions"
            value={rows.filter(r => r.kind === "financial").length}
            subtext="Completed sales"
            icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/>
            </svg>}
            iconTone="green"
          />
          <KpiCard
            title="Average ticket"
            value={rows.filter(r => r.kind === "financial" && r.amount).length > 0 
              ? `₹${Math.round(Number(totalFinancial) / rows.filter(r => r.kind === "financial" && r.amount).length).toLocaleString("en-IN")}`
              : "—"
            }
            subtext="Per transaction"
            icon={<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/>
            </svg>}
            iconTone="green"
          />
        </div>
      )}

      {/* 5-Column WaitHere Table */}
      <div className="wh-ledger-table-card">
        {rows.length === 0 ? (
          <div className="wh-table-empty">
            <svg width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
            <p className="wh-table-empty-text">No {activeCategory} records for this period</p>
          </div>
        ) : (
          <div className="wh-ledger-table">
            <div className="wh-ledger-table-header">
              <span>Date & time</span>
              <span>Event</span>
              <span>Description</span>
              <span>Category</span>
              <span>Amount</span>
            </div>
            {rows.map((row) => (
              <div key={row.id} className="wh-ledger-table-row">
                <span className="wh-ledger-table-date">{fmtDate(row.createdAt)}</span>
                <span className="wh-ledger-table-event">{kindLabel[row.eventKind] ?? row.eventKind}</span>
                <span className="wh-ledger-table-desc">{row.detail || "—"}</span>
                <span className="wh-ledger-table-category">
                  <span className={`wh-ledger-category-badge wh-ledger-category-badge--${row.kind}`}>
                    {row.kind === "financial" ? "Financial" : "Activity"}
                  </span>
                </span>
                <span className="wh-ledger-table-amount">
                  {row.amount ? `₹${Number(row.amount.toString()).toLocaleString("en-IN")}` : "—"}
                </span>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

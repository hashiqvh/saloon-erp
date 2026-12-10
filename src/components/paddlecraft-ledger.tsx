import { tenantAccess } from "@/lib/auth";
import { ledgerRows } from "@/lib/paddlecraft-data";
import { db } from "@/lib/db";
import Decimal from "decimal.js";
import Link from "next/link";
import { LedgerPdfButton } from "./ledger-pdf-button";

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

      {/* Total Sales Card */}
      {activeCategory !== "activity" && rows.some((r) => r.kind === "financial") && (
        <div className="wh-ledger-total-card">
          <div>
            <div className="wh-ledger-total-label">Total sales {activePeriod === "daily" ? "today" : activePeriod === "weekly" ? "this week" : activePeriod === "monthly" ? "this month" : "all time"}</div>
            <div className="wh-ledger-total-value">₹{Number(totalFinancial).toLocaleString("en-IN")}</div>
          </div>
        </div>
      )}

      {/* Activity Timeline */}
      {rows.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#6B7770' }}>
          <p style={{ fontSize: 15, margin: 0 }}>
            No {activeCategory} records for this period.
          </p>
        </div>
      ) : (
        <div className="wh-activity-timeline">
          {rows.map((row) => (
            <div key={row.id} className="wh-activity-item">
              <div className="wh-activity-icon-tile">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  {row.kind === "financial" ? (
                    <path d="M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/>
                  ) : (
                    <circle cx="12" cy="12" r="9"/>
                  )}
                </svg>
              </div>
              <div className="wh-activity-content">
                <div className="wh-activity-label">
                  {kindLabel[row.eventKind] ?? row.eventKind}
                </div>
                {row.detail && (
                  <div className="wh-activity-detail">{row.detail}</div>
                )}
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                {row.amount && (
                  <div style={{ fontWeight: 700, fontSize: 15, color: '#17201B', marginBottom: 2 }}>
                    ₹{Number(row.amount.toString()).toLocaleString("en-IN")}
                  </div>
                )}
                <span className="wh-activity-time">
                  {fmtDate(row.createdAt)}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

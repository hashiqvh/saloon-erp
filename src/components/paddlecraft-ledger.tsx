import { tenantAccess, requireUser } from "@/lib/auth";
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
  queue_adjust: "Queue adjustment",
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

  void (await requireUser());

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
    <>
      <div className="heading">
        <div>
          <p className="eyebrow">LEDGER</p>
          <h1>Ledger</h1>
        </div>
        <LedgerPdfButton
          rows={serializedRows}
          tenantName={data.ctx.tenant.name}
          period={activePeriod}
          category={activeCategory}
        />
      </div>

      {/* Period filter */}
      <div className="filter-row">
        {PERIODS.map((p) => (
          <Link
            key={p}
            href={`/t/${tenantId}/paddlecraft-ledger?period=${p}&category=${activeCategory}`}
            className={p === activePeriod ? "filter-chip active" : "filter-chip"}
          >
            {p.charAt(0).toUpperCase() + p.slice(1)}
          </Link>
        ))}
      </div>

      {/* Category filter */}
      <div className="filter-row" style={{ marginTop: 8 }}>
        {CATEGORIES.map((c) => (
          <Link
            key={c}
            href={`/t/${tenantId}/paddlecraft-ledger?period=${activePeriod}&category=${c}`}
            className={c === activeCategory ? "filter-chip active" : "filter-chip"}
          >
            {c.charAt(0).toUpperCase() + c.slice(1)}
          </Link>
        ))}
      </div>

      {/* Total */}
      {activeCategory !== "activity" && rows.some((r) => r.kind === "financial") && (
        <div className="ledger-total-bar">
          <span>Total sales</span>
          <strong>₹{Number(totalFinancial).toLocaleString("en-IN")}</strong>
        </div>
      )}

      {/* Rows */}
      {rows.length === 0 ? (
        <section className="panel" style={{ marginTop: 16 }}>
          <div className="panel-head">
            <h2>No records</h2>
          </div>
          <p style={{ color: "var(--muted)", fontSize: 13 }}>
            No {activeCategory} records for this period.
          </p>
        </section>
      ) : (
        <ul className="activity-list" style={{ marginTop: 16, listStyle: "none", padding: 0 }}>
          {rows.map((row) => (
            <li key={row.id} className="activity-pill">
              <span
                className="activity-pill-dot"
                style={{
                  background:
                    row.kind === "financial"
                      ? "var(--brand)"
                      : "var(--muted)",
                }}
                aria-hidden="true"
              />
              <div className="activity-pill-body">
                <div className="activity-pill-label">
                  {kindLabel[row.eventKind] ?? row.eventKind}
                </div>
                {row.detail && (
                  <div className="activity-pill-detail">{row.detail}</div>
                )}
              </div>
              <div style={{ textAlign: "right", flexShrink: 0 }}>
                {row.amount && (
                  <div style={{ fontWeight: 700, fontSize: 14 }}>
                    ₹{Number(row.amount.toString()).toLocaleString("en-IN")}
                  </div>
                )}
                <span className="activity-pill-time">
                  {fmtDate(row.createdAt)}
                </span>
              </div>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

import { tenantAccess, requireUser } from "@/lib/auth";
import { paddlecraftLinks } from "@/lib/navigation";
import { ledgerRows } from "@/lib/paddlecraft-data";
import { db } from "@/lib/db";
import { PaddlecraftShell } from "./paddlecraft-shell";
import Decimal from "decimal.js";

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

  const user = await requireUser();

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

  const links = paddlecraftLinks(tenantId);
  const { rows } = data;

  const totalFinancial = rows
    .filter((r) => r.kind === "financial" && r.amount)
    .reduce((s, r) => s.plus(r.amount!.toString()), new Decimal(0));

  const pdfHref = `/t/${tenantId}/paddlecraft-ledger-pdf?period=${activePeriod}&category=${activeCategory}`;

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
      <div className="heading">
        <div>
          <p className="eyebrow">WAITHERE.PADDLECRAFT</p>
          <h1>Ledger</h1>
        </div>
        <a
          href={pdfHref}
          target="_blank"
          rel="noopener noreferrer"
          className="secondary"
          style={{ fontSize: 13, padding: "8px 14px" }}
        >
          ↓ PDF
        </a>
      </div>

      {/* Period filter */}
      <div className="filter-row">
        {PERIODS.map((p) => (
          <a
            key={p}
            href={`/t/${tenantId}/paddlecraft-ledger?period=${p}&category=${activeCategory}`}
            className={p === activePeriod ? "filter-chip active" : "filter-chip"}
          >
            {p.charAt(0).toUpperCase() + p.slice(1)}
          </a>
        ))}
      </div>

      {/* Category filter */}
      <div className="filter-row" style={{ marginTop: 8 }}>
        {CATEGORIES.map((c) => (
          <a
            key={c}
            href={`/t/${tenantId}/paddlecraft-ledger?period=${activePeriod}&category=${c}`}
            className={c === activeCategory ? "filter-chip active" : "filter-chip"}
          >
            {c.charAt(0).toUpperCase() + c.slice(1)}
          </a>
        ))}
      </div>

      {/* Total */}
      {activeCategory !== "activity" && rows.some((r) => r.kind === "financial") && (
        <div
          style={{
            background: "var(--surface)",
            border: "1px solid var(--line)",
            borderRadius: 12,
            padding: "14px 16px",
            marginTop: 16,
            display: "flex",
            justifyContent: "space-between",
            alignItems: "center",
          }}
        >
          <span style={{ fontSize: 13, color: "var(--muted)" }}>Total sales</span>
          <strong style={{ fontSize: 18 }}>
            ₹{Number(totalFinancial).toLocaleString("en-IN")}
          </strong>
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
        <ul
          className="activity-list"
          style={{ marginTop: 16, listStyle: "none", padding: 0 }}
        >
          {rows.map((row) => (
            <li key={row.id} className="activity-pill">
              <span
                className="activity-pill-dot"
                style={{
                  background:
                    row.kind === "financial"
                      ? "var(--brand, #35634e)"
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
    </PaddlecraftShell>
  );
}

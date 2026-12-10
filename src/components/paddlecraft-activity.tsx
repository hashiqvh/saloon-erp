import { tenantAccess } from "@/lib/auth";
import { allActivityRows, type ActivityCategory } from "@/lib/paddlecraft-data";
import { db } from "@/lib/db";
import {
  Store, UserPlus, CheckCircle2, Users, CalendarCheck2,
  ArrowLeft, Activity, ChevronDown,
} from "lucide-react";
import Link from "next/link";

const PAGE_SIZE = 20;

// ── Labels & icons ────────────────────────────────────────────────────────────
const activityLabels: Record<string, string> = {
  shop_opened:            "Shop opened",
  shop_closed:            "Shop closed",
  customer_in:            "Customer arrived",
  service_complete:       "Service completed",
  queue_adjust:           "Bookings adjusted",
  page_view:              "Public page viewed",
  appointment_created:    "Appointment created",
  appointment_confirmed:  "Appointment confirmed",
  appointment_cancelled:  "Appointment cancelled",
  appointment_arrived:    "Appointment arrived",
  appointment_completed:  "Appointment completed",
  appointment_no_show:    "Appointment no-show",
};

const activityIcons: Record<string, React.ReactNode> = {
  shop_opened:            <Store size={18} strokeWidth={1.8} />,
  shop_closed:            <Store size={18} strokeWidth={1.8} />,
  customer_in:            <UserPlus size={18} strokeWidth={1.8} />,
  service_complete:       <CheckCircle2 size={18} strokeWidth={1.8} />,
  queue_adjust:           <Users size={18} strokeWidth={1.8} />,
  page_view:              <Users size={18} strokeWidth={1.8} />,
  appointment_created:    <CalendarCheck2 size={18} strokeWidth={1.8} />,
  appointment_confirmed:  <CalendarCheck2 size={18} strokeWidth={1.8} />,
  appointment_cancelled:  <CalendarCheck2 size={18} strokeWidth={1.8} />,
  appointment_arrived:    <UserPlus size={18} strokeWidth={1.8} />,
  appointment_completed:  <CheckCircle2 size={18} strokeWidth={1.8} />,
  appointment_no_show:    <CalendarCheck2 size={18} strokeWidth={1.8} />,
};

const dotColors: Record<string, string> = {
  shop_opened:            "#0F4D36",
  shop_closed:            "#6B7770",
  customer_in:            "#1A6B9A",
  service_complete:       "#0F4D36",
  queue_adjust:           "#C8913A",
  appointment_created:    "#5B4EB0",
  appointment_confirmed:  "#0F4D36",
  appointment_cancelled:  "#C0262D",
  appointment_arrived:    "#1A6B9A",
  appointment_completed:  "#0F4D36",
  appointment_no_show:    "#C0262D",
};

function fmtTime(d: Date) {
  return new Intl.DateTimeFormat("en-AE", {
    timeZone: "Asia/Dubai", hour: "2-digit", minute: "2-digit", hour12: true,
  }).format(d);
}

function fmtDate(d: Date) {
  const today     = new Date();
  const yesterday = new Date(today); yesterday.setDate(today.getDate() - 1);
  const tz = "Asia/Dubai";
  const dStr = d.toLocaleDateString("en-CA", { timeZone: tz });
  const tStr = today.toLocaleDateString("en-CA", { timeZone: tz });
  const yStr = yesterday.toLocaleDateString("en-CA", { timeZone: tz });
  if (dStr === tStr) return "Today";
  if (dStr === yStr) return "Yesterday";
  return new Intl.DateTimeFormat("en-AE", {
    timeZone: tz, weekday: "short", day: "numeric", month: "short", year: "numeric",
  }).format(d);
}

function groupByDate(rows: { id: string; kind: string; detail: string; amount: import("decimal.js").Decimal | null; createdAt: Date }[]) {
  const groups: { label: string; rows: typeof rows }[] = [];
  let currentLabel = "";
  for (const row of rows) {
    const label = fmtDate(row.createdAt);
    if (label !== currentLabel) {
      groups.push({ label, rows: [] });
      currentLabel = label;
    }
    groups[groups.length - 1].rows.push(row);
  }
  return groups;
}

const CATEGORIES: { value: ActivityCategory; label: string }[] = [
  { value: "all",       label: "All" },
  { value: "shop",      label: "Shop" },
  { value: "customers", label: "Customers" },
  { value: "bookings",  label: "Bookings" },
];

// ── Component ────────────────────────────────────────────────────────────────
export async function PaddlecraftActivity({
  tenantId,
  branchId,
  category,
  dateFrom,
  dateTo,
  page,
}: {
  tenantId: string;
  branchId?: string;
  category?: string;
  dateFrom?: string;
  dateTo?: string;
  page?: string;
}) {
  const cat  = (CATEGORIES.find((c) => c.value === category)?.value ?? "all") as ActivityCategory;
  // "page" here means cumulative pages shown — take = page * PAGE_SIZE
  const pageNum = Math.max(1, parseInt(page ?? "1", 10) || 1);
  const take    = pageNum * PAGE_SIZE;

  const data = await tenantAccess(
    tenantId,
    "dashboard.view",
    false,
    async (tx, ctx) => {
      const branches = await tx.branch.findMany({
        where: {
          tenantId,
          active: true,
          ...(!ctx.role.owner ? { id: { in: ctx.member.branchIds } } : {}),
        },
        orderBy: { name: "asc" },
        select: { id: true, name: true },
      });

      const selectedBranch = branches.find((b) => b.id === branchId) ?? branches[0];

      const { rows, total } = selectedBranch
        ? await allActivityRows(db, tenantId, selectedBranch.id, {
            category: cat,
            dateFrom,
            dateTo,
            take,  // fetch all rows up to current "page"
          })
        : { rows: [], total: 0 };

      return { branches, selectedBranch, rows, total, tenantName: ctx.tenant.name };
    },
  );

  const { branches, selectedBranch, rows, total } = data;
  const groups   = groupByDate(rows);
  const hasMore  = rows.length < total;
  const nextPage = pageNum + 1;

  // ── URL builder ──────────────────────────────────────────────────────────
  function filterHref(overrides: Record<string, string | undefined>) {
    const params = new URLSearchParams();
    if (selectedBranch) params.set("branch", overrides.branch ?? selectedBranch.id);
    const c = overrides.category ?? cat;
    if (c !== "all") params.set("category", c);
    const df = overrides.dateFrom ?? dateFrom;
    if (df) params.set("dateFrom", df);
    const dt = overrides.dateTo ?? dateTo;
    if (dt) params.set("dateTo", dt);
    // Reset page when filters change (unless explicitly passed)
    const pg = overrides.page;
    if (pg && pg !== "1") params.set("page", pg);
    return `/t/${tenantId}/paddlecraft-activity${params.toString() ? `?${params}` : ""}`;
  }

  return (
    <div className="act-page">

      {/* ── Sticky top bar ── */}
      <div className="act-topbar">
        <Link
          href={`/t/${tenantId}/paddlecraft-home${selectedBranch ? `?branch=${selectedBranch.id}` : ""}`}
          className="act-back-btn"
          aria-label="Back to Home"
        >
          <ArrowLeft size={20} strokeWidth={2} />
        </Link>
        <span className="act-title">Activity</span>
        <span className="act-count">{total.toLocaleString()} events</span>
      </div>

      {/* ── Branch tabs ── */}
      {branches.length > 1 && (
        <div className="biz-branch-tabs" style={{ marginBottom: 12 }}>
          {branches.map((b) => (
            <Link
              key={b.id}
              href={filterHref({ branch: b.id })}
              className={`biz-branch-tab${selectedBranch?.id === b.id ? " biz-branch-tab--active" : ""}`}
            >
              <span className="biz-branch-tab-name">{b.name}</span>
            </Link>
          ))}
        </div>
      )}

      {/* ── Category chips ── */}
      <div className="act-filter-row">
        {CATEGORIES.map((c) => (
          <Link
            key={c.value}
            href={filterHref({ category: c.value })}
            className={`act-chip${cat === c.value ? " act-chip--active" : ""}`}
          >
            {c.label}
          </Link>
        ))}
      </div>

      {/* ── Date range ── */}
      <form method="GET" action={`/t/${tenantId}/paddlecraft-activity`} className="act-date-row">
        {selectedBranch && <input type="hidden" name="branch" value={selectedBranch.id} />}
        {cat !== "all"  && <input type="hidden" name="category" value={cat} />}
        <label className="act-date-field">
          <span className="act-date-label">From</span>
          <input type="date" name="dateFrom" defaultValue={dateFrom ?? ""} className="act-date-input" />
        </label>
        <label className="act-date-field">
          <span className="act-date-label">To</span>
          <input type="date" name="dateTo" defaultValue={dateTo ?? ""} className="act-date-input" />
        </label>
        <button type="submit" className="act-date-apply">Apply</button>
        {(dateFrom || dateTo) && (
          <Link href={filterHref({ dateFrom: undefined, dateTo: undefined })} className="act-date-clear">
            Clear
          </Link>
        )}
      </form>

      {/* ── Activity list ── */}
      {rows.length === 0 ? (
        <div className="act-empty">
          <Activity size={40} strokeWidth={1.4} style={{ color: "#DDD5C8" }} />
          <p>No activity found</p>
          {(dateFrom || dateTo || cat !== "all") && (
            <Link
              href={`/t/${tenantId}/paddlecraft-activity${selectedBranch ? `?branch=${selectedBranch.id}` : ""}`}
              className="act-chip act-chip--active"
              style={{ marginTop: 12 }}
            >
              Clear filters
            </Link>
          )}
        </div>
      ) : (
        <>
          {/* Showing N of total pill */}
          <div className="act-showing">
            Showing <strong>{rows.length}</strong> of <strong>{total}</strong> events
          </div>

          <div className="act-groups">
            {groups.map((g) => (
              <div key={g.label} className="act-group">
                <div className="act-group-label">{g.label}</div>
                <ul className="activity-list act-list">
                  {g.rows.map((row) => (
                    <li key={row.id} className="activity-pill act-pill">
                      <span
                        className="activity-pill-dot"
                        style={{ color: dotColors[row.kind] ?? "#6B7770" }}
                        aria-hidden="true"
                      >
                        {activityIcons[row.kind] ?? <Store size={18} strokeWidth={1.8} />}
                      </span>
                      <div className="activity-pill-body">
                        <div className="activity-pill-label">
                          {activityLabels[row.kind] ?? row.kind}
                        </div>
                        {row.detail && (
                          <div className="activity-pill-detail">
                            {row.detail.replace(/\s*\([0-9a-f-]{36}\)\s*$/i, "").trim()}
                          </div>
                        )}
                        {row.amount && (
                          <div className="act-amount">
                            ₹{Number(row.amount).toLocaleString("en-AE")}
                          </div>
                        )}
                      </div>
                      <span className="activity-pill-time">{fmtTime(row.createdAt)}</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>

          {/* ── Load more / end indicator ── */}
          {hasMore ? (
            <Link
              href={filterHref({ page: String(nextPage) })}
              className="act-load-more"
              scroll={false}
            >
              <ChevronDown size={18} strokeWidth={2} />
              Load {Math.min(PAGE_SIZE, total - rows.length)} more
              <span className="act-load-more-sub">
                {rows.length} of {total} shown
              </span>
            </Link>
          ) : (
            <div className="act-end">
              <span className="act-end-line" />
              <span className="act-end-label">All {total} events loaded</span>
              <span className="act-end-line" />
            </div>
          )}
        </>
      )}
    </div>
  );
}

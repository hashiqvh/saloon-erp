import { tenantAccess } from "@/lib/auth";
import { dashboardStats } from "@/lib/paddlecraft-data";
import { db } from "@/lib/db";
import { writable } from "@/lib/permissions";
import { CustomerInForm } from "./customer-in-form";
import { ServiceCompleteDialog } from "./service-complete-dialog";
import Link from "next/link";
import { MoreVertical, ChevronRight } from "lucide-react";

/** Deterministic avatar colour from a string */
function avatarColor(seed: string): string {
  const palette = [
    "#C0392B", "#5B7A56", "#C8913A", "#8E44AD",
    "#2471A3", "#CB4335", "#1A6B45", "#7D6608",
  ];
  let h = 0;
  for (let i = 0; i < seed.length; i++) h = (h * 31 + seed.charCodeAt(i)) & 0xffff;
  return palette[h % palette.length];
}

/** Two-letter initials from a ref or index */
function initials(ref: string, idx: number): string {
  if (ref && ref.length >= 2) return ref.slice(0, 2).toUpperCase();
  const alpha = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  return alpha[idx % 26] + alpha[(idx + 3) % 26];
}

/** Token number string: #07 format */
function token(idx: number): string {
  return "#" + String(idx + 7).padStart(2, "0"); // #07, #08, …
}

export async function PaddlecraftBookings({
  tenantId,
  branchId: branchParam,
}: {
  tenantId: string;
  branchId?: string;
}) {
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
        select: { id: true, name: true, minWaitMinutes: true },
      });

      const branchIds = branches.map((b) => b.id);
      const resolvedBranchId =
        branchParam && branchIds.includes(branchParam)
          ? branchParam
          : branchIds[0] ?? "";

      const stats = resolvedBranchId
        ? await dashboardStats(db, tenantId, resolvedBranchId)
        : null;

      return {
        ctx,
        branches,
        resolvedBranch: branches.find((b) => b.id === resolvedBranchId) ?? null,
        stats,
        editable: writable(ctx.tenant),
      };
    },
  );

  const { branches, resolvedBranch, stats, editable } = data;
  const minWait = resolvedBranch?.minWaitMinutes ?? 3;
  const bookingsWaiting = stats?.bookingsWaiting ?? 0;
  const servedToday = stats?.customersServedToday ?? 0;
  const entries = stats?.bookingsEntries ?? [];

  const waitMin = bookingsWaiting * minWait;
  const waitLabel =
    waitMin >= 60
      ? `~${Math.round(waitMin / 60)} hr wait`
      : waitMin > 0
        ? `~${waitMin} min wait`
        : null;

  // "Now serving" = first entry (index 0); rest = waiting list
  const nowServing = entries[0] ?? null;
  const waitingList = entries.slice(1);

  return (
    <div className="wh-bookings-page">

      {/* ── Page header with Export + Customer In ── */}
      <div className="wh-bookings-header">
        <div>
          <h1 className="wh-page-title">Bookings</h1>
          <p className="wh-page-subtitle">Live queue and walk-in management</p>
        </div>
        <div className="wh-page-header-actions">
          <button className="wh-btn-secondary">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4M7 10l5 5 5-5M12 15V3"/>
            </svg>
            Export
          </button>
          <CustomerInForm
            tenantId={tenantId}
            branchId={resolvedBranch?.id ?? ""}
            editable={editable}
          />
        </div>
      </div>

      {/* KPI Summary Strip */}
      {resolvedBranch && stats && (
        <div className="wh-bookings-summary">
          <div className="wh-summary-metric">
            <div className="wh-summary-metric-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/>
              </svg>
            </div>
            <div className="wh-summary-metric-content">
              <span className="wh-summary-metric-label">Waiting</span>
              <span className="wh-summary-metric-value">{bookingsWaiting}</span>
            </div>
          </div>
          
          <div className="wh-summary-metric">
            <div className="wh-summary-metric-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>
              </svg>
            </div>
            <div className="wh-summary-metric-content">
              <span className="wh-summary-metric-label">Avg wait</span>
              <span className="wh-summary-metric-value">{waitMin >= 60 ? `${Math.round(waitMin/60)}h` : `${waitMin}m`}</span>
            </div>
          </div>
          
          <div className="wh-summary-metric">
            <div className="wh-summary-metric-icon">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                <path d="M17 21v-2a4 4 0 00-4-4H5a4 4 0 00-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 00-3-3.87M16 3.13a4 4 0 010 7.75"/>
              </svg>
            </div>
            <div className="wh-summary-metric-content">
              <span className="wh-summary-metric-label">Served today</span>
              <span className="wh-summary-metric-value">{servedToday}</span>
            </div>
          </div>
        </div>
      )}

      {/* Branch chips */}
      {branches.length > 1 && (
        <div className="wh-filter-pills" style={{ marginBottom: 16 }}>
          {branches.map((b) => (
            <Link
              key={b.id}
              href={`/t/${tenantId}/paddlecraft-bookings?branch=${b.id}`}
              className={b.id === resolvedBranch?.id ? "wh-filter-pill wh-filter-pill--active" : "wh-filter-pill"}
            >
              {b.name}
            </Link>
          ))}
        </div>
      )}

      {resolvedBranch && stats ? (
        <>
          {/* ── Filter Pills: All | Waiting | In chair | Completed ── */}
          <div className="wh-filter-toolbar">
            <div className="wh-filter-pills">
              <Link href={`/t/${tenantId}/paddlecraft-bookings?branch=${resolvedBranch.id}`} className="wh-filter-pill wh-filter-pill--active">
                All <span style={{ marginLeft: 4, fontSize: 11, opacity: 0.7 }}>({entries.length})</span>
              </Link>
              <Link href={`/t/${tenantId}/paddlecraft-bookings?branch=${resolvedBranch.id}&status=waiting`} className="wh-filter-pill">
                Waiting <span style={{ marginLeft: 4, fontSize: 11, opacity: 0.7 }}>({bookingsWaiting})</span>
              </Link>
              <Link href={`/t/${tenantId}/paddlecraft-bookings?branch=${resolvedBranch.id}&status=in-chair`} className="wh-filter-pill">
                In chair <span style={{ marginLeft: 4, fontSize: 11, opacity: 0.7 }}>(1)</span>
              </Link>
              <Link href={`/t/${tenantId}/paddlecraft-bookings?branch=${resolvedBranch.id}&status=completed`} className="wh-filter-pill">
                Completed <span style={{ marginLeft: 4, fontSize: 11, opacity: 0.7 }}>({servedToday})</span>
              </Link>
            </div>
            
            <input 
              type="search" 
              className="wh-search-input" 
              placeholder="Search by name or token..." 
              style={{ position: 'relative' }}
            />
          </div>

          {entries.length > 0 ? (
            <>
              {/* ── Now Serving hero card ── */}
              {nowServing && (
                <div className="pc-now-serving-card">
                  <span className="pc-now-serving-label">Now serving</span>
                  <div className="pc-now-serving-row">
                    <span
                      className="pc-entry-avatar pc-entry-avatar--lg"
                      style={{ background: avatarColor(nowServing.ref || "00") }}
                    >
                      {initials(nowServing.ref, 0)}
                    </span>
                    <div className="pc-now-serving-info">
                      <div className="pc-now-serving-name">
                        {nowServing.isAppointment ? nowServing.ref : "Walk-in"}
                        <span className="pc-entry-token">{token(0)}</span>
                      </div>
                      <div className="pc-now-serving-service">
                        {nowServing.isAppointment ? "Appointment" : "Walk-in"}
                      </div>
                    </div>
                    <span className="pc-now-serving-badge">
                      {minWait} min
                    </span>
                  </div>
                </div>
              )}

              {/* ── Waiting list rows ── */}
              {waitingList.length > 0 && (
                <div className="pc-bk-list">
                  {waitingList.map((entry, i) => {
                    const pos = i + 1; // position in waiting list (1-based)
                    const eta = (pos + 1) * minWait;
                    const etaLabel =
                      eta >= 60
                        ? `~${Math.round(eta / 60)} hr ${eta % 60 > 0 ? `${eta % 60} min` : ""}`.trim()
                        : `~${eta} min`;
                    return (
                      <div key={i} className="pc-bk-entry">
                        {/* Position badge */}
                        <span className="pc-entry-pos">{pos}</span>
                        {/* Avatar */}
                        <span
                          className="pc-entry-avatar"
                          style={{ background: avatarColor(entry.ref || String(i)) }}
                        >
                          {initials(entry.ref, i + 1)}
                        </span>
                        {/* Name + service */}
                        <div className="pc-entry-body">
                          <div className="pc-entry-name">
                            {entry.isAppointment ? entry.ref : "Walk-in"}
                            <span className="pc-entry-token">{token(i + 1)}</span>
                          </div>
                          <div className="pc-entry-service">
                            {entry.isAppointment ? "Appointment" : "Walk-in"}
                          </div>
                        </div>
                        {/* ETA + Call */}
                        <div className="pc-entry-right">
                          <span className="pc-entry-eta">{etaLabel}</span>
                          <ServiceCompleteDialog
                            tenantId={tenantId}
                            branchId={resolvedBranch.id}
                            editable={editable}
                          />
                        </div>
                        <button
                          type="button"
                          className="pc-entry-more"
                          aria-label="More options"
                        >
                          <MoreVertical size={18} strokeWidth={1.6} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              )}

              {/* ── Call next CTA ── */}
              <div className="pc-call-next-wrap">
                <ServiceCompleteDialog
                  tenantId={tenantId}
                  branchId={resolvedBranch.id}
                  editable={editable}
                />
              </div>
            </>
          ) : (
            <div className="pc-bk-empty">
              <p>No active bookings right now.</p>
              <p className="pc-bk-empty-sub">Use <strong>+ Customer In</strong> to add a walk-in.</p>
            </div>
          )}

          {/* Ledger link */}
          <div className="pc-bk-ledger-link">
            <Link href={`/t/${tenantId}/paddlecraft-ledger`}>
              View full ledger <ChevronRight size={14} strokeWidth={2} aria-hidden="true" />
            </Link>
          </div>
        </>
      ) : (
        <section className="panel">
          <div className="panel-head"><h2>No branch available</h2></div>
          <p>No active branch found. Contact an owner to set one up.</p>
        </section>
      )}
    </div>
  );
}

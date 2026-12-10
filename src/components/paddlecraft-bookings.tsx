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
    <div className="pc-booking-page">

      {/* ── Page header: "Bookings" title + "+ Add" button ── */}
<div className="pc-bk-head">
          <div>
            <h1 className="pc-bk-title">Bookings</h1>
          </div>
        <CustomerInForm
          tenantId={tenantId}
          branchId={resolvedBranch?.id ?? ""}
          editable={editable}
        />
      </div>

      {/* Branch chips */}
      {branches.length > 1 && (
        <div className="filter-row pc-bk-branch-row">
          {branches.map((b) => (
            <Link
              key={b.id}
              href={`/t/${tenantId}/paddlecraft-bookings?branch=${b.id}`}
              className={
                b.id === resolvedBranch?.id ? "filter-chip active" : "filter-chip"
              }
            >
              {b.name}
            </Link>
          ))}
        </div>
      )}

      {resolvedBranch && stats ? (
        <>
          {/* ── Segmented control: Waiting | In service | Done ── */}
          <div className="pc-seg-control" role="tablist" aria-label="Bookings filter">
            <button role="tab" aria-selected="true" className="pc-seg-btn pc-seg-btn--active">
              Waiting&nbsp;<span className="pc-seg-count">{bookingsWaiting}</span>
            </button>
            <button role="tab" aria-selected="false" className="pc-seg-btn">
              In service&nbsp;<span className="pc-seg-count">1</span>
            </button>
            <button role="tab" aria-selected="false" className="pc-seg-btn">
              Done&nbsp;<span className="pc-seg-count">{servedToday}</span>
            </button>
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

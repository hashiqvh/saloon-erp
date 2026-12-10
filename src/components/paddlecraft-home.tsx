import { tenantAccess } from "@/lib/auth";
import { can, writable } from "@/lib/permissions";
import { paddlecraftLinks } from "@/lib/navigation";
import { dashboardStats, todayAppointments } from "@/lib/paddlecraft-data";
import { db } from "@/lib/db";
import { ShopToggle } from "./shop-toggle";
import { ServiceCompleteDialog } from "./service-complete-dialog";
import { CustomerInForm } from "./customer-in-form";
import { SalesPrivacyCard } from "./sales-privacy-card";
import { UserPlus, CheckCircle2, Users, CalendarCheck2, ArrowRight, Store } from "lucide-react";
import Link from "next/link";
import { AppointmentActionButtons, StatusBadge } from "./appointments-action-buttons";
import type { AppointmentStatus } from "./appointments-action-buttons";

const activityLabels: Record<string, string> = {
  shop_opened: "Shop opened",
  shop_closed: "Shop closed",
  customer_in: "Customer arrived",
  service_complete: "Service completed",
  queue_adjust: "Bookings adjusted",
  page_view: "Public page viewed",
};

/** Lucide icon name per activity kind (rendered as SVG inline) */
const activityIcons: Record<string, React.ReactNode> = {
  shop_opened:      <Store size={18} strokeWidth={1.8} />,
  shop_closed:      <Store size={18} strokeWidth={1.8} />,
  customer_in:      <UserPlus size={18} strokeWidth={1.8} />,
  service_complete: <CheckCircle2 size={18} strokeWidth={1.8} />,
  queue_adjust:     <Users size={18} strokeWidth={1.8} />,
  page_view:        <Users size={18} strokeWidth={1.8} />,
};

function fmtTime(d: Date) {
  return new Intl.DateTimeFormat("en-AE", {
    timeZone: "Asia/Dubai",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(d);
}

function todayLabel() {
  return new Intl.DateTimeFormat("en-AE", {
    timeZone: "Asia/Dubai",
    weekday: "short",
    day: "numeric",
    month: "short",
  }).format(new Date());
}

export async function PaddlecraftHome({
  tenantId,
  branchId,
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
        select: {
          id: true,
          name: true,
          minWaitMinutes: true,
        },
      });

      const selectedBranch =
        branches.find((b) => b.id === branchId) ?? branches[0];
      const stats = selectedBranch
        ? await dashboardStats(db, tenantId, selectedBranch.id)
        : null;
      const liveAppointments = selectedBranch
        ? await todayAppointments(db, tenantId, selectedBranch.id)
        : [];

      return {
        ctx,
        branches,
        selectedBranch,
        stats,
        liveAppointments,
        tenantSlug: ctx.tenant.slug,
        tenantName: ctx.tenant.name,
        editable: writable(ctx.tenant),
        canManageShop: can(ctx.role, "settings.manage"),
        minWaitMinutes: selectedBranch?.minWaitMinutes ?? 3,
      };
    },
  );

  const links = paddlecraftLinks(tenantId);
  void links;
  const { selectedBranch, stats, branches, liveAppointments } = data;

  const waitMin = (stats?.bookingsWaiting ?? 0) * data.minWaitMinutes;
  const waitLabel =
    waitMin >= 60
      ? `~${Math.round(waitMin / 60)} hr wait`
      : waitMin > 0
        ? `~${waitMin} min wait`
        : null;

  return (
    <>
      {/* ── Desktop heading with greeting ── */}
      <div className="wh-page-header pc-home-desktop-head">
        <div className="wh-page-header-content">
          <h1 className="wh-page-title">
            Good morning{data.ctx.member ? `, ${data.ctx.member.name.split(' ')[0]}` : ''}
          </h1>
          <p className="wh-page-subtitle">
            {todayLabel()}
            {selectedBranch && branches.length === 1 && ` · ${selectedBranch.name}`}
          </p>
        </div>
        <div className="wh-page-header-actions">
          {branches.length > 1 && (
            <select className="wh-input" style={{ width: 'auto', minWidth: '160px' }}>
              {branches.map((b) => (
                <option key={b.id} value={b.id} selected={b.id === selectedBranch?.id}>
                  {b.name}
                </option>
              ))}
            </select>
          )}
          <button className="wh-btn-secondary">+ Appointment</button>
          <CustomerInForm
            tenantId={tenantId}
            branchId={selectedBranch?.id ?? ""}
            editable={data.editable}
          />
          {data.canManageShop && (
            <ShopToggle
              tenantId={tenantId}
              branchId={selectedBranch?.id ?? ""}
              status={stats?.shopStatus ?? ""}
              reopenAt={stats?.reopenAt?.toISOString() ?? null}
              closedReason={stats?.closedReason ?? null}
              canManage={data.canManageShop}
              editable={data.editable}
            />
          )}
        </div>
      </div>

      {!data.editable && (
        <p className="notice warning">
          Subscription expired — workspace is read-only.
        </p>
      )}

      {/* Branch chips — only shown when multiple branches */}
      {branches.length > 1 && (
        <div className="filter-row">
          {branches.map((b) => (
            <Link
              key={b.id}
              href={`/t/${tenantId}/paddlecraft-home?branch=${b.id}`}
              className={
                b.id === selectedBranch?.id
                  ? "filter-chip active"
                  : "filter-chip"
              }
            >
              {b.name}
            </Link>
          ))}
        </div>
      )}

      {selectedBranch && stats ? (
        <>
          {/* ══════════════════════════════════════════════════════
              MOBILE-ONLY inline header: "WaitHere" + Shop toggle
              (desktop keeps the .heading block above)
          ══════════════════════════════════════════════════════ */}
          <div className="pc-home-toprow">
            <h1 className="pc-home-brand">WaitHere</h1>
            {/* ShopToggle renders .pc-shop-card — we wrap it in a slim pill on mobile */}
            <ShopToggle
              tenantId={tenantId}
              branchId={selectedBranch.id}
              status={stats.shopStatus}
              reopenAt={stats.reopenAt?.toISOString() ?? null}
              closedReason={stats.closedReason}
              canManage={data.canManageShop}
              editable={data.editable}
            />
          </div>

          {/* ══════════════════════════════════════════════════════
              LIVE QUEUE HERO CARD — emerald gradient
          ══════════════════════════════════════════════════════ */}
          <div className="pc-hero-card">
              <div className="pc-hero-top">
                <span className="pc-hero-label">Live bookings</span>
                {waitLabel && (
                  <span className="pc-hero-wait-badge">{waitLabel}</span>
                )}
              </div>
              <div className="pc-hero-count">
                <span className="pc-hero-number">{stats.bookingsWaiting}</span>
                <span className="pc-hero-unit"> waiting</span>
              </div>
              {stats.bookingsEntries.length > 0 && (
                <div className="pc-hero-avatars">
                  {stats.bookingsEntries.slice(0, 6).map((entry, i) => {
                    // Pick a consistent colour from a palette
                    const avatarColors = ["#C0392B","#5B7A56","#C8913A","#8E44AD","#2471A3","#CB4335"];
                    const initials = entry.isAppointment
                      ? (entry.ref ?? "?").slice(0, 2).toUpperCase()
                      : "W" + (i + 1);
                    return (
                      <span
                        key={i}
                        className="pc-hero-avatar"
                        style={{ background: avatarColors[i % avatarColors.length] }}
                        aria-hidden="true"
                      >
                        {initials}
                      </span>
                    );
                  })}
                </div>
              )}
              <Link
                href={`/t/${tenantId}/paddlecraft-bookings`}
                className="pc-hero-link"
              >
                View bookings <ArrowRight size={14} strokeWidth={2} aria-hidden="true" />
              </Link>
            </div>

          {/* ══════════════════════════════════════════════════════
              ACTION BUTTONS: Customer in + Service complete
          ══════════════════════════════════════════════════════ */}
          <div className="pc-quick-grid">
            <CustomerInForm
              tenantId={tenantId}
              branchId={selectedBranch.id}
              editable={data.editable}
            />
            <ServiceCompleteDialog
              tenantId={tenantId}
              branchId={selectedBranch.id}
              editable={data.editable}
            />
          </div>

          {/* ══════════════════════════════════════════════════════
              TODAY STATS — 4-column KPI grid
          ══════════════════════════════════════════════════════ */}
          <div className="wh-kpi-grid">
            <div className="wh-kpi-card wh-kpi-card--hero">
              <span className="wh-kpi-label">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M12 2v20M17 5H9.5a3.5 3.5 0 000 7h5a3.5 3.5 0 010 7H6"/>
                </svg>
                Today's revenue
              </span>
              <span className="wh-kpi-value">
                ₹{Number(stats.todaySales).toLocaleString("en-AE")}
              </span>
            </div>
            
            <div className="wh-kpi-card">
              <span className="wh-kpi-label">
                <Users size={16} strokeWidth={1.6} aria-hidden="true" />
                Live bookings
              </span>
              <span className="wh-kpi-value">
                {stats.bookingsWaiting}
                <span className="wh-kpi-unit">waiting</span>
              </span>
            </div>
            
            <div className="wh-kpi-card">
              <span className="wh-kpi-label">
                <CalendarCheck2 size={16} strokeWidth={1.6} aria-hidden="true" />
                Appointments today
              </span>
              <span className="wh-kpi-value">{stats.todayAppointmentCount}</span>
            </div>
            
            <div className="wh-kpi-card">
              <span className="wh-kpi-label">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" aria-hidden="true">
                  <circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>
                </svg>
                Avg wait time
              </span>
              <span className="wh-kpi-value">
                {waitMin >= 60 ? Math.round(waitMin / 60) : waitMin}
                <span className="wh-kpi-unit">{waitMin >= 60 ? 'hr' : 'min'}</span>
              </span>
            </div>
          </div>

          {/* ══════════════════════════════════════════════════════
              LIVE APPOINTMENTS (today's actionable bookings)
          ══════════════════════════════════════════════════════ */}
          {liveAppointments.length > 0 && (
            <div>
              <div className="pc-section-heading-row">
                <p className="pc-section-heading" style={{ margin: 0 }}>Live appointments</p>
                <Link
                  href={`/t/${tenantId}/paddlecraft-appointments?tab=today${selectedBranch ? `&branch=${selectedBranch.id}` : ""}`}
                  className="pc-section-link"
                >
                  View all →
                </Link>
              </div>
              <div style={{ display: "flex", flexDirection: "column", gap: 8, marginTop: 8 }}>
                {liveAppointments.slice(0, 3).map((appt) => {
                  const fmtT = (m: number) => {
                    const h = Math.floor(m / 60);
                    const mn = m % 60;
                    return `${h % 12 || 12}:${String(mn).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
                  };
                  return (
                    <div
                      key={appt.id}
                      className="pc-appt-card"
                      style={{ padding: "12px 14px", display: "flex", flexDirection: "column", gap: 8 }}
                    >
                      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
                        <div>
                          <span style={{ fontWeight: 700, fontSize: 14, color: "var(--wh-ink, #17201B)" }}>{appt.customerName}</span>
                          <span style={{ fontSize: 12, color: "var(--wh-muted, #6B7770)", marginLeft: 8 }}>{fmtT(appt.startTime)}</span>
                        </div>
                        <StatusBadge status={appt.status} />
                      </div>
                      <div style={{ fontSize: 12, color: "var(--wh-muted, #6B7770)" }}>
                        {appt.services.map((s) => s.serviceNameSnapshot).join(", ")}
                        {" · "}{appt.totalDuration} min
                        {appt.staffName ? ` · ${appt.staffName}` : ""}
                      </div>
                      <AppointmentActionButtons
                        appointmentId={appt.id}
                        tenantId={tenantId}
                        branchId={appt.branchId}
                        status={appt.status as AppointmentStatus}
                        totalAmount={appt.totalAmount}
                        compact
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          )}

          {/* ══════════════════════════════════════════════════════
              RECENT ACTIVITY — capped at 5, "View all" links out
          ══════════════════════════════════════════════════════ */}
          {stats.recentActivity.length > 0 && (
            <div>
              <div className="pc-section-heading-row">
                <p className="pc-section-heading" style={{ margin: 0 }}>Recent activity</p>
                <Link
                  href={`/t/${tenantId}/paddlecraft-activity${selectedBranch ? `?branch=${selectedBranch.id}` : ""}`}
                  className="pc-section-link"
                >
                  View all →
                </Link>
              </div>
              <ul className="activity-list">
                {stats.recentActivity.slice(0, 5).map((a) => (
                  <li key={a.id} className="activity-pill">
                    <span className="activity-pill-dot" aria-hidden="true">
                      {activityIcons[a.kind] ?? <Store size={18} strokeWidth={1.8} />}
                    </span>
                    <div className="activity-pill-body">
                      <div className="activity-pill-label">
                        {activityLabels[a.kind] ?? a.kind}
                      </div>
                      {a.detail && (
                        <div className="activity-pill-detail">
                          {a.detail.replace(/\s*\([0-9a-f-]{36}\)\s*$/i, "").trim()}
                        </div>
                      )}
                    </div>
                    <span className="activity-pill-time">
                      {fmtTime(a.createdAt)}
                    </span>
                  </li>
                ))}
              </ul>
              {stats.recentActivity.length > 5 && (
                <Link
                  href={`/t/${tenantId}/paddlecraft-activity${selectedBranch ? `?branch=${selectedBranch.id}` : ""}`}
                  className="pc-view-all-btn"
                >
                  View all activity →
                </Link>
              )}
            </div>
          )}
        </>
      ) : (
        <section className="panel">
          <div className="panel-head">
            <h2>No branch available</h2>
          </div>
          <p>No active branch found. Contact an owner to set one up.</p>
        </section>
      )}
    </>
  );
}

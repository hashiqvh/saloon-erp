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
  queue_adjust: "Bookings adjustment",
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
      {/* ── Desktop heading with controls ── */}
      <div className="wh-home-header">
        <div className="wh-home-header-left">
          <h1 className="wh-home-greeting">
            Good morning, <span className="wh-home-name">{data.tenantName.split(' ')[0]}</span>
          </h1>
          <p className="wh-home-subtitle" suppressHydrationWarning>
            {new Intl.DateTimeFormat("en-AE", {
              timeZone: "Asia/Dubai",
              weekday: "long",
              day: "numeric",
              month: "long",
              year: "numeric",
            }).format(new Date())}
            {selectedBranch && ` · ${selectedBranch.name}`}
          </p>
        </div>
        <div className="wh-home-header-actions">
          {selectedBranch && (
            <>
              <ShopToggle
                tenantId={tenantId}
                branchId={selectedBranch.id}
                status={stats?.shopStatus ?? "closed"}
                reopenAt={stats?.reopenAt?.toISOString() ?? null}
                closedReason={stats?.closedReason ?? ""}
                canManage={data.canManageShop}
                editable={data.editable}
              />
              <button type="button" className="wh-btn-secondary">
                📅 Appointment
              </button>
              <CustomerInForm
                tenantId={tenantId}
                branchId={selectedBranch.id}
                editable={data.editable}
              />
            </>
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
              4-CARD KPI ROW
          ══════════════════════════════════════════════════════ */}
          <div className="wh-kpi-grid">
            <div className="wh-kpi-card">
              <div className="wh-kpi-icon wh-kpi-icon--green">
                ₹
              </div>
              <div className="wh-kpi-content">
                <span className="wh-kpi-label">Today's revenue</span>
                <span className="wh-kpi-value">₹{Number(stats.todaySales).toLocaleString("en-AE")}</span>
                <span className="wh-kpi-trend wh-kpi-trend--up">+12% from yesterday</span>
              </div>
            </div>
            <div className="wh-kpi-card">
              <div className="wh-kpi-icon wh-kpi-icon--amber">
                <Users size={18} strokeWidth={1.8} aria-hidden="true" />
              </div>
              <div className="wh-kpi-content">
                <span className="wh-kpi-label">Live bookings</span>
                <span className="wh-kpi-value">{stats.bookingsWaiting}</span>
                <span className="wh-kpi-sublabel">{stats.bookingsEntries.length > 0 ? `${Math.min(2, stats.bookingsEntries.length)} in chair` : "0 in chair"}</span>
              </div>
            </div>
            <div className="wh-kpi-card">
              <div className="wh-kpi-icon wh-kpi-icon--blue">
                <CalendarCheck2 size={18} strokeWidth={1.8} aria-hidden="true" />
              </div>
              <div className="wh-kpi-content">
                <span className="wh-kpi-label">Appointments today</span>
                <span className="wh-kpi-value">{stats.todayAppointmentCount}</span>
                <span className="wh-kpi-sublabel">{stats.upcomingAppointmentCount} upcoming</span>
              </div>
            </div>
            <div className="wh-kpi-card">
              <div className="wh-kpi-icon wh-kpi-icon--rose">
                ⏱
              </div>
              <div className="wh-kpi-content">
                <span className="wh-kpi-label">Avg wait time</span>
                <span className="wh-kpi-value">{waitMin > 0 ? `${waitMin} min` : "—"}</span>
                <span className="wh-kpi-trend wh-kpi-trend--down">-5 min from avg</span>
              </div>
            </div>
          </div>

          {/* ══════════════════════════════════════════════════════
              2-COLUMN MAIN GRID
          ══════════════════════════════════════════════════════ */}
          <div className="wh-main-grid">
            {/* Left: Live bookings table */}
            <div className="wh-card">
              <div className="wh-card-header">
                <div className="wh-card-header-left">
                  <div className="wh-kpi-icon wh-kpi-icon--amber" style={{ width: 32, height: 32 }}>
                    <Users size={16} strokeWidth={1.8} aria-hidden="true" />
                  </div>
                  <h2 className="wh-card-title">Live bookings</h2>
                </div>
                <div className="wh-card-header-right">
                  <span className="wh-pill-badge">{Math.min(2, stats.bookingsEntries.length)} in chair · {stats.bookingsWaiting} waiting</span>
                  <Link href={`/t/${tenantId}/paddlecraft-bookings`} className="wh-link">
                    View bookings →
                  </Link>
                </div>
              </div>
              <div className="wh-table">
                {stats.bookingsEntries.length > 0 ? (
                  stats.bookingsEntries.slice(0, 5).map((entry, i) => {
                    const initials = entry.isAppointment
                      ? (entry.ref ?? "?").slice(0, 2).toUpperCase()
                      : "W" + (i + 1);
                    const inChair = i < 2;
                    return (
                      <div key={i} className="wh-table-row">
                        <span className="wh-token-pill">#{String(i + 1).padStart(2, "0")}</span>
                        <span className="wh-avatar-sm">{initials}</span>
                        <div className="wh-table-cell-main">
                          <span className="wh-table-name">{entry.isAppointment ? `Customer ${entry.ref}` : "Walk-in"}</span>
                          <span className="wh-table-subtitle">{entry.isAppointment ? "Appointment" : "Walk-in"}</span>
                        </div>
                        <div className="wh-table-cell-service">
                          <span className="wh-table-service">Haircut · Rashid</span>
                          <span className="wh-table-price">₹150</span>
                        </div>
                        <span className="wh-table-wait">{waitMin > 0 ? `${waitMin} min` : "—"}</span>
                        <span className={`wh-status-pill ${inChair ? "wh-status-pill--green" : "wh-status-pill--amber"}`}>
                          {inChair ? "• In chair" : "• Waiting"}
                        </span>
                        <button className={inChair ? "wh-btn-primary wh-btn-sm" : "wh-btn-secondary wh-btn-sm"}>
                          {inChair ? "✓ Done" : "▷ Start"}
                        </button>
                      </div>
                    );
                  })
                ) : (
                  <div className="wh-empty-state">
                    <Users size={40} strokeWidth={1.5} aria-hidden="true" />
                    <p className="wh-empty-title">No live bookings</p>
                    <p className="wh-empty-subtitle">New bookings will appear here</p>
                  </div>
                )}
              </div>
            </div>

            {/* Right: Stacked cards */}
            <div className="wh-stack-col">
              {/* Upcoming appointments */}
              <div className="wh-card">
                <div className="wh-card-header">
                  <div className="wh-card-header-left">
                    <div className="wh-kpi-icon wh-kpi-icon--blue" style={{ width: 32, height: 32 }}>
                      <CalendarCheck2 size={16} strokeWidth={1.8} aria-hidden="true" />
                    </div>
                    <h2 className="wh-card-title">Upcoming appointments</h2>
                  </div>
                  <Link href={`/t/${tenantId}/paddlecraft-appointments`} className="wh-link">
                    All →
                  </Link>
                </div>
                <div className="wh-list">
                  {liveAppointments.length > 0 ? (
                    liveAppointments.slice(0, 4).map((appt) => {
                      const fmtT = (m: number) => {
                        const h = Math.floor(m / 60);
                        const mn = m % 60;
                        return `${h % 12 || 12}:${String(mn).padStart(2, "0")} ${h < 12 ? "AM" : "PM"}`;
                      };
                      return (
                        <div key={appt.id} className="wh-list-row">
                          <div className="wh-list-time">{fmtT(appt.startTime)}</div>
                          <div className="wh-list-content">
                            <span className="wh-list-name">{appt.customerName}</span>
                            <span className="wh-list-subtitle">
                              {appt.services.map((s) => s.serviceNameSnapshot).join(", ")} · {appt.totalDuration} min
                              {appt.staffName ? ` · ${appt.staffName}` : ""}
                            </span>
                          </div>
                          <span className={`wh-status-pill ${appt.status === "arrived" ? "wh-status-pill--green" : "wh-status-pill--slate"}`}>
                            {appt.status === "arrived" ? "• Arrived" : "• Confirmed"}
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <div className="wh-empty-state wh-empty-state--compact">
                      <CalendarCheck2 size={32} strokeWidth={1.5} aria-hidden="true" />
                      <p className="wh-empty-title">No upcoming appointments</p>
                    </div>
                  )}
                </div>
              </div>

              {/* Chair status */}
              <div className="wh-card">
                <div className="wh-card-header">
                  <div className="wh-card-header-left">
                    <div className="wh-kpi-icon wh-kpi-icon--rose" style={{ width: 32, height: 32 }}>
                      <Users size={16} strokeWidth={1.8} aria-hidden="true" />
                    </div>
                    <h2 className="wh-card-title">Chair status</h2>
                  </div>
                  <span className="wh-pill-badge">{Math.min(2, stats.bookingsEntries.length)} of 4 busy</span>
                </div>
                <div className="wh-list">
                  {stats.recentActivity.length > 0 ? (
                    stats.recentActivity.slice(0, 4).map((a, i) => {
                      const names = ["Rashid", "Ahmed", "Hassan", "Khalid"];
                      const isBusy = i < Math.min(2, stats.bookingsEntries.length);
                      return (
                        <div key={a.id} className="wh-list-row">
                          <span className="wh-avatar-sm">{names[i]?.charAt(0) ?? "S"}</span>
                          <div className="wh-list-content">
                            <span className="wh-list-name">{names[i] ?? "Staff"}</span>
                            <span className="wh-list-subtitle">
                              {isBusy ? (a.detail?.split(" ")[0] ?? "Customer") : "Available"}
                            </span>
                          </div>
                          <span className={`wh-status-pill ${isBusy ? "wh-status-pill--amber" : "wh-status-pill--green"}`}>
                            {isBusy ? "• Busy" : "• Free"}
                          </span>
                        </div>
                      );
                    })
                  ) : (
                    <div className="wh-empty-state wh-empty-state--compact">
                      <Users size={32} strokeWidth={1.5} aria-hidden="true" />
                      <p className="wh-empty-title">No staff data</p>
                    </div>
                  )}
                </div>
              </div>
            </div>
          </div>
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

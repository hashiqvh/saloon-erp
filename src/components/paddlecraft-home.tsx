import { tenantAccess } from "@/lib/auth";
import { can, writable } from "@/lib/permissions";
import { paddlecraftLinks } from "@/lib/navigation";
import { dashboardStats, todayAppointments } from "@/lib/paddlecraft-data";
import { db } from "@/lib/db";
import { ShopToggleCompact } from "./shop-toggle-compact";
import { ServiceCompleteDialog } from "./service-complete-dialog";
import { CustomerInForm } from "./customer-in-form";
import { SalesPrivacyCard } from "./sales-privacy-card";
import { UserPlus, CheckCircle2, Users, CalendarCheck2, ArrowRight, Store, CalendarPlus } from "lucide-react";
import Link from "next/link";
import { AppointmentActionButtons, StatusBadge } from "./appointments-action-buttons";
import type { AppointmentStatus } from "./appointments-action-buttons";
import { KpiCard, Button, StatusBadge as WaitHereStatusBadge, IconTile, Avatar } from "@/components/ui";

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

  const dubaiHour = Number(
    new Intl.DateTimeFormat("en-GB", { timeZone: "Asia/Dubai", hour: "2-digit", hour12: false }).format(new Date()),
  );
  const greeting = dubaiHour < 12 ? "Good morning" : dubaiHour < 17 ? "Good afternoon" : "Good evening";
  const firstName = data.tenantName.split(" ")[0];

  return (
    <>
      {/* ══════════════════════════════════════════════════════
          WAITHERE MOBILE HOME (< 768px only)
      ══════════════════════════════════════════════════════ */}
      <section className="whm-only whm-home" aria-label="Today at a glance">
        <div className="whm-home-head">
          <div className="whm-home-head-text">
            <h1 className="whm-home-greeting" suppressHydrationWarning>
              {greeting}, <span>{firstName}</span>
            </h1>
            <p className="whm-home-date" suppressHydrationWarning>
              {todayLabel()}
              {selectedBranch && ` · ${selectedBranch.name}`}
            </p>
          </div>
          {selectedBranch && (
            <div className="wh-shop-status-pill whm-shop-pill">
              <span className={`wh-shop-status-label${stats?.shopStatus === "open" ? "" : " is-closed"}`}>
                <i className="wh-shop-status-dot" aria-hidden="true" />
                {stats?.shopStatus === "open" ? "Shop open" : "Shop closed"}
              </span>
              <ShopToggleCompact
                tenantId={tenantId}
                branchId={selectedBranch.id}
                status={stats?.shopStatus ?? "closed"}
                reopenAt={stats?.reopenAt?.toISOString() ?? null}
                closedReason={stats?.closedReason ?? ""}
                canManage={data.canManageShop}
                editable={data.editable}
              />
            </div>
          )}
        </div>

        {selectedBranch && stats && (
          <Link href={`/t/${tenantId}/paddlecraft-bookings`} className="whm-hero">
            <span className="whm-hero-label">Live bookings</span>
            <span className="whm-hero-row">
              <span className="whm-hero-value">
                {stats.bookingsWaiting}
                <small>waiting</small>
              </span>
              {waitLabel && <span className="whm-hero-chip">{waitLabel}</span>}
            </span>
            {stats.bookingsEntries.length > 0 && (
              <span className="whm-hero-avatars" aria-hidden="true">
                {stats.bookingsEntries.slice(0, 6).map((entry, i) => (
                  <span key={i} className="whm-hero-avatar" data-tone={i % 6}>
                    {entry.isAppointment
                      ? (entry.ref ?? "?").slice(0, 2).toUpperCase()
                      : `W${i + 1}`}
                  </span>
                ))}
              </span>
            )}
            <span className="whm-hero-link">
              View bookings <ArrowRight size={16} strokeWidth={2} aria-hidden="true" />
            </span>
          </Link>
        )}

        {selectedBranch && (
          <div className="whm-home-actions">
            <div className="whm-home-action-primary">
              <CustomerInForm
                tenantId={tenantId}
                branchId={selectedBranch.id}
                editable={data.editable}
              />
            </div>
            <Link
              href={`/t/${tenantId}/paddlecraft-appointments?tab=today&new=1&branch=${selectedBranch.id}`}
              className="whm-btn-outline"
            >
              <CalendarPlus size={17} strokeWidth={2} aria-hidden="true" />
              Appointment
            </Link>
          </div>
        )}

        {selectedBranch && stats && <h2 className="whm-section-title">Today</h2>}
      </section>

      {/* ── Desktop heading with controls ── */}
      <div className="wh-home-header whd-only" style={{ marginBottom: 24 }}>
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
        <div className="wh-home-header-actions" style={{ gap: 12 }}>
          {selectedBranch && (
            <>
              {/* Compact Shop status pill with inline toggle */}
              <div className="wh-shop-status-pill">
                <span className={`wh-shop-status-label${stats?.shopStatus === "open" ? "" : " is-closed"}`}>
                  <i className="wh-shop-status-dot" aria-hidden="true" />
                  {stats?.shopStatus === "open" ? "Shop open" : "Shop closed"}
                </span>
                <ShopToggleCompact
                  tenantId={tenantId}
                  branchId={selectedBranch.id}
                  status={stats?.shopStatus ?? "closed"}
                  reopenAt={stats?.reopenAt?.toISOString() ?? null}
                  closedReason={stats?.closedReason ?? ""}
                  canManage={data.canManageShop}
                  editable={data.editable}
                />
              </div>
              <Button variant="secondary" size="md" icon={<CalendarPlus size={15} strokeWidth={2} />}>
                Appointment
              </Button>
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
          <KpiCard
            title="Today's revenue"
            value={`₹${Number(stats.todaySales).toLocaleString("en-AE")}`}
            icon="₹"
            iconTone="green"
          >
            <div className="wh-delta-row">
              <span className="wh-delta-chip wh-delta-chip--up">
                <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                  <polyline points="18 15 12 9 6 15"/>
                </svg>
                +12%
              </span>
              <span className="wh-delta-text">from yesterday</span>
            </div>
          </KpiCard>
          <KpiCard
            title="Live bookings"
            value={stats.bookingsWaiting}
            subtext={stats.bookingsEntries.length > 0 ? `${Math.min(2, stats.bookingsEntries.length)} in chair` : "0 in chair"}
            icon={<Users size={18} strokeWidth={1.8} />}
            iconTone="amber"
          />
          <KpiCard
            title="Appointments today"
            value={stats.todayAppointmentCount}
            subtext={`${stats.upcomingAppointmentCount} upcoming`}
            icon={<CalendarCheck2 size={18} strokeWidth={1.8} />}
            iconTone="green"
          />
          <KpiCard
            title="Avg wait time"
            value={waitMin > 0 ? `${waitMin} min` : "—"}
            icon="⏱"
            iconTone="amber"
          >
            {waitMin > 0 && (
              <div className="wh-delta-row">
                <span className="wh-delta-chip wh-delta-chip--down">
                  <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" aria-hidden="true">
                    <polyline points="6 9 12 15 18 9"/>
                  </svg>
                  -5 min
                </span>
                <span className="wh-delta-text">from avg</span>
              </div>
            )}
          </KpiCard>
          </div>

          {/* ══════════════════════════════════════════════════════
              2-COLUMN MAIN GRID
          ══════════════════════════════════════════════════════ */}
          <div className="wh-main-grid">
            {/* Left: Live bookings table */}
            <div className="wh-card">
              <div className="wh-card-header">
                <div className="wh-card-header-left">
                  <IconTile tone="amber" icon={<Users size={16} strokeWidth={1.8} />} size={32} />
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
                  <>
                    <div className="wh-table-header">
                      <span></span>
                      <span></span>
                      <span>Customer</span>
                      <span>Service · Barber</span>
                      <span>Wait</span>
                      <span>Status</span>
                      <span>Action</span>
                    </div>
                    {stats.bookingsEntries.slice(0, 5).map((entry, i) => {
                      const initials = entry.isAppointment
                        ? (entry.ref ?? "?").slice(0, 2).toUpperCase()
                        : "W" + (i + 1);
                      const inChair = i < 2;
                      return (
                        <div key={i} className="wh-table-row">
                          <span className="wh-token-chip">#{String(i + 1).padStart(2, "0")}</span>
                          <Avatar variant="brand" initial={initials} size={32} />
                          <div className="wh-table-cell-main">
                            <span className="wh-table-name">{entry.isAppointment ? `Customer ${entry.ref}` : "Walk-in"}</span>
                            <span className="wh-table-subtitle">{entry.isAppointment ? "Appointment" : "Walk-in"}</span>
                          </div>
                          <div className="wh-table-cell-service">
                            <span className="wh-table-service">Haircut · Rashid</span>
                            <span className="wh-table-price">₹150</span>
                          </div>
                          <span className="wh-table-wait">{waitMin > 0 ? `${waitMin} min` : "—"}</span>
                          <WaitHereStatusBadge status={inChair ? "inChair" : "waiting"} />
                          <Button variant={inChair ? "primary" : "secondary"} size="sm">
                            {inChair ? "✓ Done" : "▷ Start"}
                          </Button>
                        </div>
                      );
                    })}
                  </>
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
                    <IconTile tone="green" icon={<CalendarCheck2 size={16} strokeWidth={1.8} />} size={32} />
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
                    <IconTile tone="amber" icon={<Users size={16} strokeWidth={1.8} />} size={32} />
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
                          <Avatar variant="neutral" initial={names[i] ?? "S"} size={32} />
                          <div className="wh-list-content">
                            <span className="wh-list-name">{names[i] ?? "Staff"}</span>
                            <span className="wh-list-subtitle">
                              {isBusy ? (a.detail?.split(" ")[0] ?? "Customer") : "Available"}
                            </span>
                          </div>
                          <WaitHereStatusBadge status={isBusy ? "waiting" : "live"} label={isBusy ? "Busy" : "Free"} />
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

          {/* Mobile: Recent activity (< 768px only) */}
          <div className="wh-card whm-only whm-activity-card">
            <div className="wh-card-header">
              <div className="wh-card-header-left">
                <h2 className="wh-card-title">Recent activity</h2>
              </div>
              <Link href={`/t/${tenantId}/paddlecraft-activity`} className="wh-link">
                All →
              </Link>
            </div>
            {stats.recentActivity.length > 0 ? (
              <div className="whm-activity-list">
                {stats.recentActivity.slice(0, 4).map((a) => (
                  <div key={a.id} className="whm-activity-row">
                    <span className="whm-activity-icon" aria-hidden="true">
                      {activityIcons[a.kind] ?? <Users size={18} strokeWidth={1.8} />}
                    </span>
                    <span className="whm-activity-text">
                      <span className="whm-activity-title">{activityLabels[a.kind] ?? a.kind}</span>
                      {a.detail && a.detail !== (activityLabels[a.kind] ?? a.kind) && (
                        <span className="whm-activity-sub">{a.detail}</span>
                      )}
                    </span>
                    <span className="whm-activity-time" suppressHydrationWarning>{fmtTime(a.createdAt)}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="whm-empty-note">No activity yet today.</p>
            )}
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

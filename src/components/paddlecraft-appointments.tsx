import { tenantAccess } from "@/lib/auth";
import { AppointmentActionButtons, StatusBadge } from "./appointments-action-buttons";
import type { AppointmentStatus } from "./appointments-action-buttons";
import Link from "next/link";
import { AppointmentFilters } from "./appointment-filters";
import { AppointmentsWithModal } from "./appointments-with-modal";

// ── Helpers ───────────────────────────────────────────────────────────────────

function fmtTime(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const ap = h < 12 ? "AM" : "PM";
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ap}`;
}

function fmtDate(d: string) {
  return new Date(`${d}T12:00:00`).toLocaleDateString("en-AE", {
    weekday: "short", day: "numeric", month: "short",
  });
}

function todayStr() {
  return new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" });
}

function tomorrowStr() {
  const d = new Date();
  d.setDate(d.getDate() + 1);
  return d.toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" });
}

// ── Types ─────────────────────────────────────────────────────────────────────

interface AppointmentRow {
  id: string;
  bookingRef: string;
  customerName: string;
  customerPhone: string;
  appointmentDate: string;
  startTime: number;
  endTime: number;
  totalDuration: number;
  totalAmount: string;
  assignedStaffId: string | null;
  status: string;
  paymentStatus: string;
  notes: string;
  branchId: string;
  branchName: string;
  staffName: string | null;
  services: { serviceNameSnapshot: string; priceSnapshot: string; durationSnapshot: number; displayOrder: number }[];
}

// ── Card component ────────────────────────────────────────────────────────────

function AppointmentCard({
  appt,
  tenantId,
  defaultBranchId,
}: {
  appt: AppointmentRow;
  tenantId: string;
  defaultBranchId: string;
}) {
  const services = [...appt.services].sort((a, b) => a.displayOrder - b.displayOrder);
  return (
    <div
      className="pc-appt-card"
    >
      {/* Header row */}
      <div className="pc-appt-card-header" style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontWeight: 700, fontSize: 15, color: "var(--ink, #1c1917)" }}>{appt.customerName}</span>
            <StatusBadge status={appt.status} />
          </div>
          <div style={{ fontSize: 12, color: "var(--muted, #78716c)", marginTop: 2 }}>
            {appt.customerPhone} · Ref: <strong>{appt.bookingRef}</strong>
          </div>
        </div>
        <div className="pc-appt-card-meta" style={{ textAlign: "right", flexShrink: 0 }}>
          <div style={{ fontWeight: 700, fontSize: 14, color: "var(--ink, #1c1917)" }}>
            {fmtDate(appt.appointmentDate)} · {fmtTime(appt.startTime)}
          </div>
          <div style={{ fontSize: 12, color: "var(--muted, #78716c)" }}>
            {appt.branchName}
            {appt.staffName ? ` · ${appt.staffName}` : ""}
          </div>
        </div>
      </div>

      {/* Services */}
      <div className="pc-appt-services" style={{ background: "var(--surface-gray, #fafaf9)", borderRadius: 8, padding: "10px 12px" }}>
        {services.map((s, i) => (
          <div key={i} style={{ display: "flex", justifyContent: "space-between", fontSize: 13, padding: "2px 0" }}>
            <span style={{ color: "var(--ink, #1c1917)" }}>{s.serviceNameSnapshot}</span>
            <span style={{ color: "var(--muted, #78716c)" }}>
              ₹{Number(s.priceSnapshot).toLocaleString()} · {s.durationSnapshot} min
            </span>
          </div>
        ))}
        <div style={{ display: "flex", justifyContent: "space-between", fontSize: 13, fontWeight: 700, paddingTop: 6, marginTop: 4, borderTop: "1px solid var(--line, #e5e7eb)" }}>
          <span>Total · {appt.totalDuration} min</span>
          <span>₹{Number(appt.totalAmount).toLocaleString()}</span>
        </div>
      </div>

      {appt.notes && (
        <p style={{ fontSize: 12, color: "var(--muted, #78716c)", fontStyle: "italic", margin: 0 }}>
          Note: {appt.notes}
        </p>
      )}

      {/* Actions */}
      <div className="pc-appt-card-actions">
        <AppointmentActionButtons
          appointmentId={appt.id}
          tenantId={tenantId}
          branchId={appt.branchId || defaultBranchId}
          status={appt.status as AppointmentStatus}
          totalAmount={appt.totalAmount}
        />
      </div>
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export async function PaddlecraftAppointments({
  tenantId,
  tab = "today",
  branchId: branchParam,
  search,
  statusFilter,
  dateFilter,
}: {
  tenantId: string;
  tab?: string;
  branchId?: string;
  search?: string;
  statusFilter?: string;
  dateFilter?: string;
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
        select: { id: true, name: true },
      });

      const branchIds = branches.map((b) => b.id);
      const resolvedBranchId = branchParam && branchIds.includes(branchParam)
        ? branchParam
        : branchIds[0] ?? "";

      const today = todayStr();
      const tomorrow = tomorrowStr();

      let dateWhere: { equals?: string; gte?: string } = {};
      let statusWhere: string[] | undefined;

      if (tab === "today") {
        dateWhere = { equals: today };
      } else if (tab === "upcoming") {
        dateWhere = { gte: tomorrow };
        statusWhere = ["CONFIRMED", "ARRIVED", "WAITING"];
      } else {
        // history
        statusWhere = ["COMPLETED", "CANCELLED", "NO_SHOW"];
      }

      // User-supplied overrides
      if (statusFilter) statusWhere = [statusFilter];
      if (dateFilter && tab === "history") dateWhere = { equals: dateFilter };

      // Search: OR across customerName / customerPhone
      const searchWhere = search?.trim()
        ? {
            OR: [
              { customerName: { contains: search.trim(), mode: "insensitive" as const } },
              { customerPhone: { contains: search.trim(), mode: "insensitive" as const } },
              { bookingRef: { contains: search.trim().toUpperCase(), mode: "insensitive" as const } },
            ],
          }
        : {};

      const appointments = await tx.appointment.findMany({
        where: {
          tenantId,
          branchId: resolvedBranchId || undefined,
          ...(dateWhere.equals ? { appointmentDate: dateWhere.equals } : {}),
          ...(dateWhere.gte ? { appointmentDate: { gte: dateWhere.gte } } : {}),
          ...(statusWhere ? { status: { in: statusWhere } } : {}),
          ...searchWhere,
        },
        orderBy: [{ appointmentDate: "asc" }, { startTime: "asc" }],
        take: 100,
        include: {
          services: {
            orderBy: { displayOrder: "asc" },
            select: {
              serviceNameSnapshot: true,
              priceSnapshot: true,
              durationSnapshot: true,
              displayOrder: true,
            },
          },
        },
      });

      // Build employee lookup
      const staffIds = [...new Set(appointments.map((a) => a.assignedStaffId).filter(Boolean) as string[])];
      const employees = staffIds.length
        ? await tx.employee.findMany({
            where: { tenantId, id: { in: staffIds } },
            select: { id: true, name: true },
          })
        : [];
      const empById = new Map(employees.map((e) => [e.id, e.name]));
      const branchById = new Map(branches.map((b) => [b.id, b.name]));

      // Daily summary for Today tab
      const todayAppointments = tab === "today" ? appointments : [];
      const summary = {
        total: todayAppointments.length,
        completed: todayAppointments.filter((a) => a.status === "COMPLETED").length,
        arrived: todayAppointments.filter((a) => ["ARRIVED", "WAITING", "IN_SERVICE"].includes(a.status)).length,
        upcoming: todayAppointments.filter((a) => a.status === "CONFIRMED").length,
      };

      // Fetch services and employees for the modal
      const services = await tx.service.findMany({
        where: { tenantId, kind: "single", active: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
          arabicName: true,
          category: true,
          serviceFee: true,
          durationMinutes: true,
        },
      });

      const allEmployees = await tx.employee.findMany({
        where: { tenantId, active: true },
        orderBy: { name: "asc" },
        select: {
          id: true,
          name: true,
        },
      });

      return {
        ctx,
        branches,
        resolvedBranchId,
        summary,
        appointments: appointments.map((a) => ({
          id: a.id,
          bookingRef: a.bookingRef,
          customerName: a.customerName,
          customerPhone: a.customerPhone,
          appointmentDate: a.appointmentDate,
          startTime: a.startTime,
          endTime: a.endTime,
          totalDuration: a.totalDuration,
          totalAmount: a.totalAmount.toFixed(2),
          assignedStaffId: a.assignedStaffId,
          status: a.status,
          paymentStatus: a.paymentStatus,
          notes: a.notes,
          branchId: a.branchId,
          branchName: branchById.get(a.branchId) ?? "Branch",
          staffName: a.assignedStaffId ? (empById.get(a.assignedStaffId) ?? null) : null,
          services: a.services.map((s) => ({
            serviceNameSnapshot: s.serviceNameSnapshot,
            priceSnapshot: s.priceSnapshot.toFixed(2),
            durationSnapshot: s.durationSnapshot,
            displayOrder: s.displayOrder,
          })),
        })),
        services: services.map((s) => ({
          id: s.id,
          name: s.name,
          arabicName: s.arabicName,
          category: s.category,
          serviceFee: s.serviceFee.toString(),
          durationMinutes: s.durationMinutes,
        })),
        employees: allEmployees,
      };
    },
  );

  const { branches, resolvedBranchId, summary, appointments } = data;
  const defaultBranchId = branches[0]?.id ?? "";

  /* ── 7-day strip helpers ─────────────────────────────────────────── */
  function getWeekDays() {
    const days: { dayName: string; date: number; dateStr: string }[] = [];
    const today = new Date();
    const todayDow = today.getDay(); // 0=Sun
    // Find the most recent Mon
    const mondayOffset = todayDow === 0 ? -6 : 1 - todayDow;
    for (let i = 0; i < 7; i++) {
      const d = new Date(today);
      d.setDate(today.getDate() + mondayOffset + i);
      days.push({
        dayName: d.toLocaleDateString("en-AE", { weekday: "short", timeZone: "Asia/Dubai" }).slice(0, 3),
        date: d.getDate(),
        dateStr: d.toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" }),
      });
    }
    return days;
  }
  const weekDays = getWeekDays();
  const todayDateStr = new Date().toLocaleDateString("en-CA", { timeZone: "Asia/Dubai" });
  // selectedDate defaults to today (from dateFilter or tab === "today")
  const selectedDate = (tab === "today" || !dateFilter) ? todayDateStr : (dateFilter ?? todayDateStr);
  // Which days have appointments
  const datesWithAppts = new Set(appointments.map((a) => a.appointmentDate));

  /* ── Free slot rows (2 static rows for today, shown when tab=today) ─ */
  const freeSlots = tab === "today" ? [
    { time: "6:00\nPM" },
    { time: "7:30\nPM" },
  ] : [];

  const tabs = [
    { id: "today", label: "Today" },
    { id: "upcoming", label: "Upcoming" },
    { id: "history", label: "History" },
  ];

  return (
    <div className="wh-appointments-page">

      {/* ══════════════════════════════════════════════════════════
          PAGE HEADER with Date Navigator
      ══════════════════════════════════════════════════════════ */}
      <div className="wh-page-header">
        <div className="wh-page-header-content">
          <h1 className="wh-page-title">Appointments</h1>
          <p className="wh-page-subtitle">Manage bookings and customer check-ins</p>
        </div>
        <div className="wh-page-header-actions">
          {branches.length > 1 && (
            <select className="wh-input" style={{ width: 'auto', minWidth: '160px' }} defaultValue={resolvedBranchId}>
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          )}
          <Link
            href={`/t/${tenantId}/paddlecraft-appointments?tab=today&new=1${resolvedBranchId ? `&branch=${resolvedBranchId}` : ""}`}
            className="wh-btn-primary"
            style={{ textDecoration: "none", display: "inline-flex", alignItems: "center", gap: 7 }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            New appointment
          </Link>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════
          VIEW TABS: Today | Upcoming | History
      ══════════════════════════════════════════════════════════ */}
      <div className="wh-filter-pills" style={{ marginBottom: 16 }}>
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={`/t/${tenantId}/paddlecraft-appointments?tab=${t.id}${resolvedBranchId ? `&branch=${resolvedBranchId}` : ""}`}
            className={tab === t.id ? "wh-filter-pill wh-filter-pill--active" : "wh-filter-pill"}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {/* ══════════════════════════════════════════════════════════
          KPI SUMMARY STRIP (Today view)
      ══════════════════════════════════════════════════════════ */}
      {tab === "today" && (summary.total > 0 || summary.upcoming > 0) && (
        <div className="wh-bookings-summary">
          {summary.total > 0 && (
            <div className="wh-summary-metric">
              <div className="wh-summary-metric-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <rect x="3" y="4" width="18" height="18" rx="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
                </svg>
              </div>
              <div className="wh-summary-metric-content">
                <span className="wh-summary-metric-label">Today</span>
                <span className="wh-summary-metric-value">{summary.total}</span>
              </div>
            </div>
          )}
          {summary.completed > 0 && (
            <div className="wh-summary-metric">
              <div className="wh-summary-metric-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <path d="M22 11.08V12a10 10 0 11-5.93-9.14"/><polyline points="22 4 12 14.01 9 11.01"/>
                </svg>
              </div>
              <div className="wh-summary-metric-content">
                <span className="wh-summary-metric-label">Completed</span>
                <span className="wh-summary-metric-value">{summary.completed}</span>
              </div>
            </div>
          )}
          {summary.upcoming > 0 && (
            <div className="wh-summary-metric">
              <div className="wh-summary-metric-icon">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                  <circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 3"/>
                </svg>
              </div>
              <div className="wh-summary-metric-content">
                <span className="wh-summary-metric-label">Pending</span>
                <span className="wh-summary-metric-value">{summary.upcoming}</span>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          7-DAY WEEK STRIP
      ══════════════════════════════════════════════════════════ */}
      <div className="wh-week-strip" role="tablist" aria-label="Week navigation">
        {weekDays.map((d) => {
          const isToday = d.dateStr === todayDateStr;
          const isSelected = d.dateStr === selectedDate;
          const hasAppt = datesWithAppts.has(d.dateStr);
          return (
            <Link
              key={d.dateStr}
              href={`/t/${tenantId}/paddlecraft-appointments?tab=today&date=${d.dateStr}${resolvedBranchId ? `&branch=${resolvedBranchId}` : ""}`}
              role="tab"
              aria-selected={isSelected}
              className={`wh-day-cell${isSelected ? " wh-day-cell--selected" : ""}${isToday && !isSelected ? " wh-day-cell--today" : ""}`}
            >
              <span className="wh-day-name">{d.dayName}</span>
              <span className="wh-day-number">{d.date}</span>
              {hasAppt && <span className="wh-day-dot" aria-hidden="true" />}
            </Link>
          );
        })}
      </div>


      {/* ══════════════════════════════════════════════════════════
          FILTER TOOLBAR with Search
      ══════════════════════════════════════════════════════════ */}
      <div className="wh-filter-toolbar">
        <input 
          type="search" 
          className="wh-search-input" 
          placeholder="Search by customer name, phone, or ref..." 
          defaultValue={search}
        />
        <AppointmentFilters
          tab={tab}
          search={search}
          statusFilter={statusFilter}
          dateFilter={dateFilter}
          branchId={resolvedBranchId}
        />
      </div>

      {/* ══════════════════════════════════════════════════════════
          APPOINTMENT SCHEDULE
      ══════════════════════════════════════════════════════════ */}
      {appointments.length === 0 ? (
        <div style={{ padding: 40, textAlign: 'center', color: '#6B7770' }}>
          <p style={{ fontSize: 15, margin: 0 }}>
            {tab === "today" && "No appointments for today."}
            {tab === "upcoming" && "No upcoming confirmed appointments."}
            {tab === "history" && "No appointment history yet."}
          </p>
        </div>
      ) : (
        <div className="wh-appointment-schedule">
          {appointments.map((appt) => (
            <div key={appt.id} className="wh-appointment-slot">
              <div className="wh-appointment-time">
                {fmtTime(appt.startTime)}
              </div>
              <div className="wh-appointment-divider" aria-hidden="true" />
              <div className="wh-appointment-details">
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginBottom: 6 }}>
                  <span className="wh-appointment-customer">{appt.customerName}</span>
                  <StatusBadge status={appt.status} />
                </div>
                <div className="wh-appointment-service">
                  {appt.services.map((s) => s.serviceNameSnapshot).join(", ")} · {appt.totalDuration} min
                  {appt.staffName && ` · ${appt.staffName}`}
                </div>
              </div>
              <div className="wh-appointment-actions">
                <AppointmentActionButtons
                  appointmentId={appt.id}
                  tenantId={tenantId}
                  branchId={appt.branchId || defaultBranchId}
                  status={appt.status as AppointmentStatus}
                  totalAmount={appt.totalAmount}
                  compact
                />
              </div>
            </div>
          ))}

          {/* Free slots */}
          {freeSlots.map((slot, i) => (
            <div key={`free-${i}`} className="wh-appointment-slot" style={{ background: '#FDFBF8', borderStyle: 'dashed' }}>
              <div className="wh-appointment-time">
                {slot.time.replace('\n', ' ')}
              </div>
              <div className="wh-appointment-divider" aria-hidden="true" />
              <div className="wh-appointment-details">
                <span style={{ fontSize: 14, color: '#6B7770', fontStyle: 'italic' }}>Free slot — tap to book</span>
              </div>
              <button type="button" className="wh-btn-soft-green" aria-label="Book this slot">
                <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
                Book
              </button>
            </div>
          ))}
        </div>
      )}

      {/* Desktop: original appointment cards (full detail) */}
      <div className="pc-appt-desktop-list">
        {appointments.map((appt) => (
          <AppointmentCard
            key={appt.id}
            appt={appt as AppointmentRow}
            tenantId={tenantId}
            defaultBranchId={defaultBranchId}
          />
        ))}
      </div>
      
      {/* New Appointment Modal */}
      <AppointmentsWithModal
        tenantId={tenantId}
        tenantSlug={data.ctx.tenant.slug}
        branches={branches.map((b) => ({ id: b.id, name: b.name }))}
        services={data.services}
        employees={data.employees}
        defaultBranchId={resolvedBranchId}
      />
    </div>
  );
}

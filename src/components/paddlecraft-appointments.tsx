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
    <div className="pc-appt-page">

      {/* ══════════════════════════════════════════════════════════
          MOBILE PAGE HEADER: 'Appointments' h1 + calendar + '+ New'
      ══════════════════════════════════════════════════════════ */}
      <div className="pc-appt-toprow">
        <h1 className="pc-appt-title">Appointments</h1>
        <div className="pc-appt-toprow-actions">
          <button type="button" className="pc-appt-cal-btn" aria-label="Calendar view">
            <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <rect x="3" y="4" width="18" height="18" rx="2" ry="2"/><line x1="16" y1="2" x2="16" y2="6"/><line x1="8" y1="2" x2="8" y2="6"/><line x1="3" y1="10" x2="21" y2="10"/>
            </svg>
          </button>
          <Link
            href={`/t/${tenantId}/paddlecraft-appointments?tab=today&new=1${resolvedBranchId ? `&branch=${resolvedBranchId}` : ""}`}
            className="pc-appt-new-btn"
          >
            + New
          </Link>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════
          DESKTOP header (hidden on mobile)
      ══════════════════════════════════════════════════════════ */}
      <div className="fr-page-head pc-appt-desktop-head">
        <div>
          <h2 className="fr-page-head-title">Appointments</h2>
          <p className="fr-page-head-sub">Manage bookings and customer check-ins</p>
        </div>
        <div style={{ display: "flex", alignItems: "center", gap: 10 }}>
          {branches.length > 1 && (
            <select
              defaultValue={resolvedBranchId}
              style={{ fontSize: 13, padding: "6px 10px", borderRadius: 7, border: "1px solid var(--pc-line,rgba(236,228,217,.9))", background: "var(--pc-surface,#fff)", color: "var(--pc-text,#17201B)", fontFamily: "inherit" }}
            >
              {branches.map((b) => (
                <option key={b.id} value={b.id}>{b.name}</option>
              ))}
            </select>
          )}
          <Link
            href={`/t/${tenantId}/paddlecraft-appointments?tab=today&new=1${resolvedBranchId ? `&branch=${resolvedBranchId}` : ""}`}
            className="pc-cta-btn"
            style={{ textDecoration: "none" }}
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
            Add Appointment
          </Link>
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════
          7-DAY HORIZONTAL STRIP (mobile only)
      ══════════════════════════════════════════════════════════ */}
      <div className="pc-appt-week-strip" role="tablist" aria-label="Week navigation">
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
              className={`pc-appt-day-cell${isSelected ? " pc-appt-day-cell--selected" : ""}${isToday && !isSelected ? " pc-appt-day-cell--today" : ""}`}
            >
              <span className="pc-appt-day-name">{d.dayName}</span>
              <span className="pc-appt-day-num">{d.date}</span>
              {hasAppt && <span className="pc-appt-day-dot" aria-hidden="true" />}
            </Link>
          );
        })}
      </div>

      {/* ══════════════════════════════════════════════════════════
          SUMMARY CHIPS: '3 today' + '1 pending'
      ══════════════════════════════════════════════════════════ */}
      {tab === "today" && (summary.total > 0 || summary.upcoming > 0) && (
        <div className="pc-appt-chips">
          {summary.total > 0 && (
            <span className="pc-appt-chip pc-appt-chip--green">{summary.total} today</span>
          )}
          {summary.upcoming > 0 && (
            <span className="pc-appt-chip pc-appt-chip--amber">{summary.upcoming} pending</span>
          )}
        </div>
      )}

      {/* ══════════════════════════════════════════════════════════
          DESKTOP: Search + filter bar + tab navigation
      ══════════════════════════════════════════════════════════ */}
      <div className="pc-appt-desktop-filters">
        <AppointmentFilters
          tab={tab}
          search={search}
          statusFilter={statusFilter}
          dateFilter={dateFilter}
          branchId={resolvedBranchId}
        />
        <div style={{ display: "flex", gap: 4, marginBottom: 20, borderBottom: "1px solid var(--line, #e5e7eb)", paddingBottom: 0 }}>
          {tabs.map((t) => (
            <Link
              key={t.id}
              href={`/t/${tenantId}/paddlecraft-appointments?tab=${t.id}${resolvedBranchId ? `&branch=${resolvedBranchId}` : ""}`}
              style={{
                padding: "10px 16px", fontSize: 13, fontWeight: 600,
                color: tab === t.id ? "var(--brand, #34363a)" : "var(--muted, #78716c)",
                textDecoration: "none",
                borderBottom: tab === t.id ? "2px solid var(--brand, #34363a)" : "2px solid transparent",
                marginBottom: -1, transition: "color 0.15s",
              }}
            >
              {t.label}
            </Link>
          ))}
        </div>
      </div>

      {/* ══════════════════════════════════════════════════════════
          APPOINTMENT CARDS
      ══════════════════════════════════════════════════════════ */}
      {appointments.length === 0 ? (
        <div className="pc-appt-empty">
          <p>
            {tab === "today" && "No appointments for today."}
            {tab === "upcoming" && "No upcoming confirmed appointments."}
            {tab === "history" && "No appointment history yet."}
          </p>
        </div>
      ) : (
        <div className="pc-appt-list">
          {appointments.map((appt) => (
            <div key={appt.id} className="pc-appt-card-figma">
              {/* Time column */}
              <div className="pc-appt-time-col">
                {fmtTime(appt.startTime).split(" ").map((part, i) => (
                  <span key={i}>{part}</span>
                ))}
              </div>
              {/* Vertical divider */}
              <div className="pc-appt-divider" aria-hidden="true" />
              {/* Body */}
              <div className="pc-appt-body">
                <div className="pc-appt-body-top">
                  <span className="pc-appt-cust-name">{appt.customerName}</span>
                  <StatusBadge status={appt.status} />
                </div>
                <div className="pc-appt-svc-line">
                  {appt.services.map((s) => s.serviceNameSnapshot).join(", ")}
                </div>
                <div className="pc-appt-dur-line">{appt.totalDuration} min</div>
                {/* Accept / Decline for PENDING */}
                {appt.status === "PENDING" && (
                  <div className="pc-appt-action-row">
                    <AppointmentActionButtons
                      appointmentId={appt.id}
                      tenantId={tenantId}
                      branchId={appt.branchId || defaultBranchId}
                      status={appt.status as AppointmentStatus}
                      totalAmount={appt.totalAmount}
                      compact
                    />
                  </div>
                )}
                {/* For confirmed/completed, show minimal actions */}
                {appt.status !== "PENDING" && (
                  <div className="pc-appt-action-row pc-appt-action-row--minimal">
                    <AppointmentActionButtons
                      appointmentId={appt.id}
                      tenantId={tenantId}
                      branchId={appt.branchId || defaultBranchId}
                      status={appt.status as AppointmentStatus}
                      totalAmount={appt.totalAmount}
                      compact
                    />
                  </div>
                )}
              </div>
              {/* Desktop full card (original) — hidden on mobile */}
              <div className="pc-appt-desktop-card-extra" style={{ display: "none" }}>
                <AppointmentCard
                  appt={appt as AppointmentRow}
                  tenantId={tenantId}
                  defaultBranchId={defaultBranchId}
                />
              </div>
            </div>
          ))}

          {/* Free slots */}
          {freeSlots.map((slot, i) => (
            <div key={`free-${i}`} className="pc-appt-free-slot">
              <div className="pc-appt-time-col">
                {slot.time.split("\n").map((part, j) => (
                  <span key={j}>{part}</span>
                ))}
              </div>
              <div className="pc-appt-divider" aria-hidden="true" />
              <div className="pc-appt-free-label">Free slot, tap to book</div>
              <button type="button" className="pc-appt-free-add" aria-label="Book this slot">
                <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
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

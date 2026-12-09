import { tenantAccess } from "@/lib/auth";
import { AppointmentActionButtons, StatusBadge } from "./appointments-action-buttons";
import type { AppointmentStatus } from "./appointments-action-buttons";
import Link from "next/link";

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
      style={{
        background: "var(--surface, #fff)",
        border: "1px solid var(--line, #e5e7eb)",
        borderRadius: 14,
        padding: "18px 20px",
        display: "flex",
        flexDirection: "column",
        gap: 12,
      }}
    >
      {/* Header row */}
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
        <div>
          <div style={{ display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap" }}>
            <span style={{ fontWeight: 700, fontSize: 15, color: "var(--ink, #1c1917)" }}>{appt.customerName}</span>
            <StatusBadge status={appt.status} />
          </div>
          <div style={{ fontSize: 12, color: "var(--muted, #78716c)", marginTop: 2 }}>
            {appt.customerPhone} · Ref: <strong>{appt.bookingRef}</strong>
          </div>
        </div>
        <div style={{ textAlign: "right", flexShrink: 0 }}>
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
      <div style={{ background: "var(--surface-gray, #fafaf9)", borderRadius: 8, padding: "10px 12px" }}>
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
      <AppointmentActionButtons
        appointmentId={appt.id}
        tenantId={tenantId}
        branchId={appt.branchId || defaultBranchId}
        status={appt.status as AppointmentStatus}
        totalAmount={appt.totalAmount}
      />
    </div>
  );
}

// ── Main component ────────────────────────────────────────────────────────────

export async function PaddlecraftAppointments({
  tenantId,
  tab = "today",
  branchId: branchParam,
}: {
  tenantId: string;
  tab?: string;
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
        select: { id: true, name: true },
      });

      const branchIds = branches.map((b) => b.id);
      const resolvedBranchId = branchParam && branchIds.includes(branchParam)
        ? branchParam
        : branchIds[0] ?? "";

      const today = todayStr();
      const tomorrow = tomorrowStr();

      let dateFilter: { gte?: string; lte?: string; equals?: string } = {};
      let statusFilter: string[] | undefined;

      if (tab === "today") {
        dateFilter = { equals: today };
      } else if (tab === "upcoming") {
        dateFilter = { gte: tomorrow };
        statusFilter = ["CONFIRMED", "ARRIVED", "WAITING"];
      } else {
        // history
        statusFilter = ["COMPLETED", "CANCELLED", "NO_SHOW"];
      }

      const appointments = await tx.appointment.findMany({
        where: {
          tenantId,
          branchId: resolvedBranchId || undefined,
          ...(dateFilter.equals ? { appointmentDate: dateFilter.equals } : {}),
          ...(dateFilter.gte ? { appointmentDate: { gte: dateFilter.gte } } : {}),
          ...(statusFilter ? { status: { in: statusFilter } } : {}),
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
      };
    },
  );

  const { branches, resolvedBranchId, summary, appointments } = data;
  const defaultBranchId = branches[0]?.id ?? "";
  const tabs = [
    { id: "today", label: "Today" },
    { id: "upcoming", label: "Upcoming" },
    { id: "history", label: "History" },
  ];

  return (
    <div>
      {/* Page header */}
      <div className="fr-page-head">
        <div>
          <h2 className="fr-page-head-title">Appointments</h2>
          <p className="fr-page-head-sub">Manage bookings and customer check-ins</p>
        </div>
        {branches.length > 1 && (
          <select
            defaultValue={resolvedBranchId}
            style={{ fontSize: 13, padding: "6px 10px", borderRadius: 7, border: "1px solid var(--line)", background: "var(--surface)", fontFamily: "inherit" }}
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>{b.name}</option>
            ))}
          </select>
        )}
      </div>

      {/* Tab navigation */}
      <div style={{ display: "flex", gap: 4, marginBottom: 24, borderBottom: "1px solid var(--line, #e5e7eb)", paddingBottom: 0 }}>
        {tabs.map((t) => (
          <Link
            key={t.id}
            href={`/t/${tenantId}/paddlecraft-appointments?tab=${t.id}${resolvedBranchId ? `&branch=${resolvedBranchId}` : ""}`}
            style={{
              padding: "10px 16px",
              fontSize: 13,
              fontWeight: 600,
              color: tab === t.id ? "var(--brand, #34363a)" : "var(--muted, #78716c)",
              textDecoration: "none",
              borderBottom: tab === t.id ? "2px solid var(--brand, #34363a)" : "2px solid transparent",
              marginBottom: -1,
              transition: "color 0.15s",
            }}
          >
            {t.label}
          </Link>
        ))}
      </div>

      {/* Daily summary (Today tab only) */}
      {tab === "today" && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", gap: 12, marginBottom: 24 }}>
          {[
            { label: "Completed", value: summary.completed, color: "#16a34a" },
            { label: "In Progress", value: summary.arrived, color: "#d97706" },
            { label: "Upcoming", value: summary.upcoming, color: "#2563eb" },
          ].map((s) => (
            <div key={s.label} style={{
              background: "var(--surface, #fff)", border: "1px solid var(--line, #e5e7eb)",
              borderRadius: 12, padding: "14px 16px", textAlign: "center",
            }}>
              <div style={{ fontSize: 24, fontWeight: 800, color: s.color }}>{s.value}</div>
              <div style={{ fontSize: 11, fontWeight: 600, color: "var(--muted, #78716c)", marginTop: 2 }}>{s.label}</div>
            </div>
          ))}
        </div>
      )}

      {/* Appointment list */}
      {appointments.length === 0 ? (
        <div style={{
          background: "var(--surface, #fff)", border: "1px solid var(--line, #e5e7eb)",
          borderRadius: 14, padding: "48px 24px", textAlign: "center",
        }}>
          <p style={{ fontSize: 14, color: "var(--muted, #78716c)", margin: 0 }}>
            {tab === "today" && "No appointments for today."}
            {tab === "upcoming" && "No upcoming confirmed appointments."}
            {tab === "history" && "No appointment history yet."}
          </p>
        </div>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 12 }}>
          {appointments.map((appt) => (
            <AppointmentCard
              key={appt.id}
              appt={appt as AppointmentRow}
              tenantId={tenantId}
              defaultBranchId={defaultBranchId}
            />
          ))}
        </div>
      )}
    </div>
  );
}

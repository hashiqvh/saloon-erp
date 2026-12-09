"use client";
import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { operate } from "@/app/operations-actions";

export type AppointmentStatus =
  | "CONFIRMED"
  | "ARRIVED"
  | "WAITING"
  | "IN_SERVICE"
  | "PAYMENT_PENDING"
  | "COMPLETED"
  | "CANCELLED"
  | "NO_SHOW";

interface Props {
  appointmentId: string;
  tenantId: string;
  branchId: string;
  status: AppointmentStatus;
  totalAmount: string;
  compact?: boolean; // show single primary action only
}

function newKey() {
  return typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `pay-${Date.now()}`;
}

export function AppointmentActionButtons({
  appointmentId,
  tenantId,
  branchId,
  status,
  totalAmount,
  compact = false,
}: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [payOpen, setPayOpen] = useState(false);
  const [payAmount, setPayAmount] = useState(totalAmount);
  const [err, setErr] = useState("");

  async function run(op: string, extra?: Record<string, string>) {
    setErr("");
    const f = new FormData();
    f.append("tenantId", tenantId);
    f.append("op", op);
    f.append("appointmentId", appointmentId);
    f.append("branchId", branchId);
    if (extra) Object.entries(extra).forEach(([k, v]) => f.append(k, v));
    const result = await operate({}, f);
    if ("error" in result) {
      setErr(typeof result.error === "string" ? result.error : "Action failed");
    } else {
      router.refresh();
    }
  }

  function btn(label: string, cb: () => void, variant: "primary" | "ghost" | "danger" = "primary") {
    const bg = variant === "primary" ? "var(--brand, #34363a)" : variant === "danger" ? "#dc2626" : "transparent";
    const color = variant === "ghost" ? "#57534e" : "#fff";
    const border = variant === "ghost" ? "1.5px solid #d6d3d1" : "none";
    return (
      <button
        type="button"
        disabled={pending}
        onClick={cb}
        style={{
          padding: compact ? "6px 14px" : "8px 16px",
          borderRadius: 7, border, background: bg, color,
          fontSize: compact ? 12 : 13, fontWeight: 600, cursor: "pointer",
          fontFamily: "inherit", opacity: pending ? 0.6 : 1,
          transition: "opacity 0.15s",
        }}
      >
        {label}
      </button>
    );
  }

  const actions: React.ReactNode[] = [];

  if (status === "CONFIRMED") {
    actions.push(btn("Check In", () => startTransition(() => run("appointment.checkIn"))));
    if (!compact) actions.push(btn("No Show", () => startTransition(() => run("appointment.noShow")), "danger"));
    if (!compact) actions.push(btn("Cancel", () => startTransition(() => run("appointment.cancel")), "ghost"));
  }

  if (status === "ARRIVED" || status === "WAITING") {
    actions.push(btn("Start Service", () => startTransition(() => run("appointment.startService"))));
    if (!compact) actions.push(btn("Cancel", () => startTransition(() => run("appointment.cancel")), "ghost"));
  }

  if (status === "IN_SERVICE") {
    actions.push(btn("Service Complete", () => startTransition(() => run("appointment.complete"))));
  }

  if (status === "PAYMENT_PENDING") {
    actions.push(btn("Record Payment", () => setPayOpen(true)));
  }

  if (status === "COMPLETED") {
    actions.push(
      <span key="paid" style={{ fontSize: 12, fontWeight: 600, color: "#16a34a", padding: "6px 12px", background: "#dcfce7", borderRadius: 6 }}>
        Paid ✓
      </span>,
    );
  }

  if (status === "CANCELLED") {
    actions.push(
      <span key="cancelled" style={{ fontSize: 12, fontWeight: 600, color: "#6b7280", padding: "6px 12px", background: "#f3f4f6", borderRadius: 6 }}>
        Cancelled
      </span>,
    );
  }

  if (status === "NO_SHOW") {
    actions.push(
      <span key="noshow" style={{ fontSize: 12, fontWeight: 600, color: "#92400e", padding: "6px 12px", background: "#fef3c7", borderRadius: 6 }}>
        No Show
      </span>,
    );
  }

  return (
    <>
      {err && (
        <p style={{ fontSize: 12, color: "#dc2626", margin: "0 0 6px" }}>{err}</p>
      )}
      <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center" }}>
        {actions}
      </div>

      {/* Payment dialog */}
      {payOpen && (
        <>
          <div
            style={{ position: "fixed", inset: 0, background: "rgba(0,0,0,0.4)", zIndex: 200 }}
            onClick={() => setPayOpen(false)}
          />
          <div style={{
            position: "fixed", bottom: 0, left: 0, right: 0, zIndex: 201,
            background: "var(--surface, #fff)", borderRadius: "16px 16px 0 0",
            padding: "24px", maxWidth: 480, margin: "0 auto",
            boxShadow: "0 -4px 24px rgba(0,0,0,0.12)",
          }}>
            <div style={{ width: 36, height: 4, background: "#e5e7eb", borderRadius: 2, margin: "0 auto 20px" }} />
            <h3 style={{ fontWeight: 700, fontSize: 16, marginBottom: 4 }}>Record Payment</h3>
            <p style={{ fontSize: 13, color: "var(--muted, #6b7280)", marginBottom: 20 }}>Enter the amount collected</p>
            <label style={{ display: "block", fontSize: 12, fontWeight: 600, marginBottom: 6 }}>Amount (₹)</label>
            <input
              type="number"
              value={payAmount}
              onChange={(e) => setPayAmount(e.target.value)}
              min="0" step="0.01"
              autoFocus
              style={{
                display: "block", width: "100%", padding: "12px 16px",
                border: "1.5px solid #d1d5db", borderRadius: 8,
                fontSize: 20, fontWeight: 700, fontFamily: "inherit",
                marginBottom: 20,
              }}
            />
            {err && <p style={{ fontSize: 12, color: "#dc2626", marginBottom: 12 }}>{err}</p>}
            <button
              type="button"
              disabled={pending || !payAmount}
              onClick={() =>
                startTransition(async () => {
                  await run("appointment.recordPayment", {
                    amount: payAmount,
                    requestKey: newKey(),
                  });
                  setPayOpen(false);
                })
              }
              style={{
                width: "100%", padding: "14px", borderRadius: 10, border: "none",
                background: "var(--brand, #34363a)", color: "#fff",
                fontSize: 15, fontWeight: 700, cursor: "pointer", fontFamily: "inherit",
                opacity: pending ? 0.6 : 1,
              }}
            >
              {pending ? "Processing…" : "Confirm Payment"}
            </button>
          </div>
        </>
      )}
    </>
  );
}

// ── Status badge ──────────────────────────────────────────────────────────────

const STATUS_STYLES: Record<AppointmentStatus, { bg: string; color: string; label: string }> = {
  CONFIRMED:       { bg: "#dbeafe", color: "#1e40af", label: "Confirmed" },
  ARRIVED:         { bg: "#fef9c3", color: "#854d0e", label: "Arrived" },
  WAITING:         { bg: "#fef9c3", color: "#854d0e", label: "Waiting" },
  IN_SERVICE:      { bg: "#dcfce7", color: "#166534", label: "In Service" },
  PAYMENT_PENDING: { bg: "#fef3c7", color: "#92400e", label: "Payment Due" },
  COMPLETED:       { bg: "#d1fae5", color: "#065f46", label: "Completed" },
  CANCELLED:       { bg: "#f3f4f6", color: "#6b7280", label: "Cancelled" },
  NO_SHOW:         { bg: "#fce7f3", color: "#9d174d", label: "No Show" },
};

export function StatusBadge({ status }: { status: string }) {
  const s = STATUS_STYLES[status as AppointmentStatus] ?? { bg: "#f3f4f6", color: "#6b7280", label: status };
  return (
    <span style={{
      fontSize: 11, fontWeight: 700, padding: "3px 8px", borderRadius: 5,
      background: s.bg, color: s.color, letterSpacing: "0.04em",
      whiteSpace: "nowrap",
    }}>
      {s.label}
    </span>
  );
}

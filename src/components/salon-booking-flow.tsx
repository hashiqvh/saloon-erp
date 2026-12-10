"use client";
import { useState, useCallback } from "react";
import styles from "./salon-website.module.css";

// ── Types ────────────────────────────────────────────────────────────────────

export interface BookingService {
  id: string;
  name: string;
  arabicName: string;
  category: string;
  durationMinutes: number;
  serviceFee: string;
}

export interface BookingBranch {
  id: string;
  name: string;
  address: string;
}

interface Slot {
  startTime: number;
  endTime: number;
  staffId: string;
  staffName: string;
}

type Step = 1 | 2 | 3 | 4 | 5;

// ── Helpers ──────────────────────────────────────────────────────────────────

function fmtTime(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const ap = h < 12 ? "AM" : "PM";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${ap}`;
}

function fmtDate(d: string) {
  return new Date(`${d}T12:00:00`).toLocaleDateString("en-AE", {
    weekday: "long", day: "numeric", month: "long",
  });
}

function dateRange(advanceDays: number) {
  const dates: string[] = [];
  const today = new Date();
  for (let i = 0; i <= advanceDays; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    dates.push(d.toLocaleDateString("en-CA"));
  }
  return dates;
}

// ── Shared micro-styles (all using CSS vars from the module) ─────────────────

const card: React.CSSProperties = {
  background: "var(--paper)",
  border: "1px solid var(--line)",
  borderRadius: 13,
  padding: "18px 20px",
};

const pill = (active: boolean, accent = "var(--site-accent)"): React.CSSProperties => ({
  display: "inline-flex",
  alignItems: "center",
  justifyContent: "center",
  padding: "9px 16px",
  borderRadius: 9,
  border: `1.5px solid ${active ? accent : "var(--line)"}`,
  background: active ? accent : "var(--paper)",
  color: active ? "#fff" : "var(--muted)",
  fontFamily: "inherit",
  fontSize: 13,
  fontWeight: 600,
  cursor: "pointer",
  transition: "all 0.15s",
  flexShrink: 0,
});

const inputCss: React.CSSProperties = {
  display: "block",
  width: "100%",
  padding: "11px 14px",
  border: "1.5px solid var(--line)",
  borderRadius: 9,
  fontFamily: "inherit",
  fontSize: 14,
  color: "var(--ink)",
  background: "var(--paper)",
  outline: "none",
  transition: "border-color 0.15s",
};

const labelCss: React.CSSProperties = {
  display: "block",
  fontSize: 11,
  fontWeight: 700,
  color: "var(--muted)",
  letterSpacing: "0.08em",
  textTransform: "uppercase",
  marginBottom: 7,
};

function PrimaryBtn({ onClick, disabled, children, style }: {
  onClick?: () => void; disabled?: boolean;
  children: React.ReactNode; style?: React.CSSProperties;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      style={{
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "13px 24px", borderRadius: 10, border: "none",
        background: disabled ? "var(--wash)" : "var(--ink)",
        color: disabled ? "var(--muted)" : "var(--paper)",
        fontFamily: "inherit", fontSize: 14, fontWeight: 700,
        cursor: disabled ? "default" : "pointer",
        transition: "background 0.15s, opacity 0.15s",
        ...style,
      }}
    >
      {children}
    </button>
  );
}

function GhostBtn({ onClick, children, style }: {
  onClick?: () => void; children: React.ReactNode; style?: React.CSSProperties;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      style={{
        display: "flex", alignItems: "center", justifyContent: "center",
        padding: "13px 24px", borderRadius: 10,
        border: "1.5px solid var(--line)",
        background: "transparent", color: "var(--muted)",
        fontFamily: "inherit", fontSize: 14, fontWeight: 600,
        cursor: "pointer", transition: "border-color 0.15s, color 0.15s",
        ...style,
      }}
    >
      {children}
    </button>
  );
}

// ── Main Component ────────────────────────────────────────────────────────────

export function SalonBookingFlow({
  slug,
  services,
  branches,
  advanceDays = 7,
}: {
  slug: string;
  services: BookingService[];
  branches: BookingBranch[];
  advanceDays?: number;
  brand?: string; // kept for compat but unused — we use CSS vars
}) {
  const [step, setStep] = useState<Step>(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [selectedBranch, setSelectedBranch] = useState(branches[0]?.id ?? "");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [bookingRef, setBookingRef] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const selectedServices = services.filter((s) => selectedIds.includes(s.id));
  const totalDuration = selectedServices.reduce((s, x) => s + x.durationMinutes, 0);
  const totalAmount = selectedServices.reduce((s, x) => s + Number(x.serviceFee), 0);
  const dates = dateRange(advanceDays);
  const categories = Array.from(new Set(services.map((s) => s.category || "Services")));

  const fetchSlots = useCallback(async (date: string, branchId: string) => {
    if (!selectedIds.length || !date) return;
    setSlotsLoading(true);
    setSlots([]);
    setSelectedSlot(null);
    try {
      const res = await fetch(
        `/api/availability/${slug}?branch=${branchId}&services=${selectedIds.join(",")}&date=${date}`,
      );
      if (res.ok) setSlots((await res.json()).slots ?? []);
    } catch { /* silent */ } finally {
      setSlotsLoading(false);
    }
  }, [slug, selectedIds]);

  async function submitBooking() {
    setSubmitting(true);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/book/${slug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: selectedBranch,
          serviceIds: selectedIds,
          date: selectedDate,
          startTime: selectedSlot!.startTime,
          customerName: name.trim(),
          customerPhone: phone.trim(),
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) { setErrorMsg(data.error ?? "Booking failed."); return; }
      setBookingRef(data.bookingRef);
      setStep(5);
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function reset() {
    setStep(1); setSelectedIds([]); setSelectedDate("");
    setSelectedSlot(null); setName(""); setPhone(""); setNotes("");
    setSlots([]); setErrorMsg(""); setBookingRef("");
  }

  const STEP_LABELS = ["Select services", "Date & time", "Your details", "Confirm"];

  return (
    <div className={styles.site} style={{ background: "transparent" }}>
      <section id="book" style={{ padding: "32px 0 0" }}>
        {/* Section title */}
        <div className={styles.sectionTitle} style={{ marginBottom: 20 }}>
          <h2>Book an appointment</h2>
        </div>

        {/* Step stepper */}
        {step < 5 && (
          <div style={{ display: "flex", alignItems: "center", gap: 0, marginBottom: 28, overflowX: "auto" }}>
            {STEP_LABELS.map((label, i) => {
              const s = (i + 1) as Step;
              const done = step > s;
              const active = step === s;
              return (
                <div key={s} style={{ display: "flex", alignItems: "center", flexShrink: 0 }}>
                  <div style={{
                    display: "flex", alignItems: "center", gap: 8,
                    padding: "6px 12px 6px 6px",
                    borderRadius: 20,
                    background: active ? "var(--ink)" : done ? "var(--wash)" : "transparent",
                    transition: "background 0.2s",
                  }}>
                    <div style={{
                      width: 26, height: 26, borderRadius: "50%", flexShrink: 0,
                      background: active ? "var(--paper)" : done ? "var(--site-accent)" : "var(--wash)",
                      color: active ? "var(--ink)" : done ? "#fff" : "var(--muted)",
                      display: "flex", alignItems: "center", justifyContent: "center",
                      fontSize: 11, fontWeight: 800,
                    }}>
                      {done ? "✓" : s}
                    </div>
                    {active && (
                      <span style={{ fontSize: 12, fontWeight: 600, color: "var(--paper)", whiteSpace: "nowrap" }}>
                        {label}
                      </span>
                    )}
                  </div>
                  {s < 4 && (
                    <div style={{ width: 20, height: 1, background: "var(--line)", flexShrink: 0 }} />
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* ── STEP 1: Service Selection ─────────────────────────── */}
        {step === 1 && (
          <div>
            {branches.length > 1 && (
              <div style={{ marginBottom: 20 }}>
                <label style={labelCss}>Branch</label>
                <select
                  style={{ ...inputCss, minHeight: 44 }}
                  value={selectedBranch}
                  onChange={(e) => setSelectedBranch(e.target.value)}
                >
                  {branches.map((b) => <option key={b.id} value={b.id}>{b.name}</option>)}
                </select>
              </div>
            )}

            <div className={styles.serviceList}>
              {categories.map((cat) => (
                <div key={cat}>
                  <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", textTransform: "uppercase", color: "var(--muted)", margin: "16px 0 10px" }}>
                    {cat}
                  </p>
                  {services.filter((s) => (s.category || "Services") === cat).map((svc) => {
                    const checked = selectedIds.includes(svc.id);
                    return (
                      <label
                        key={svc.id}
                        style={{
                          display: "flex", alignItems: "center", gap: 14,
                          ...card,
                          marginBottom: 8, cursor: "pointer",
                          borderColor: checked ? "var(--site-accent)" : "var(--line)",
                          boxShadow: checked ? "0 0 0 1px var(--site-accent)" : "none",
                          transition: "border-color 0.15s, box-shadow 0.15s",
                        }}
                      >
                        <div style={{
                          width: 22, height: 22, borderRadius: 6, flexShrink: 0,
                          border: `2px solid ${checked ? "var(--site-accent)" : "var(--line)"}`,
                          background: checked ? "var(--site-accent)" : "var(--paper)",
                          display: "flex", alignItems: "center", justifyContent: "center",
                          transition: "all 0.15s",
                        }}>
                          {checked && <span style={{ color: "#fff", fontSize: 13, lineHeight: 1 }}>✓</span>}
                        </div>
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={() =>
                            setSelectedIds((prev) =>
                              prev.includes(svc.id) ? prev.filter((id) => id !== svc.id) : [...prev, svc.id],
                            )
                          }
                          style={{ position: "absolute", opacity: 0, pointerEvents: "none" }}
                        />
                        <div style={{ flex: 1, minWidth: 0 }}>
                          <div style={{ fontWeight: 600, fontSize: 15, color: "var(--ink)" }}>{svc.name}</div>
                          {svc.arabicName && (
                            <div style={{ fontSize: 12, color: "var(--muted)", direction: "rtl", marginTop: 1 }}>{svc.arabicName}</div>
                          )}
                          <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>{svc.durationMinutes} min</div>
                        </div>
                        <div style={{ textAlign: "right", flexShrink: 0 }}>
                          <div style={{ fontWeight: 700, fontSize: 15, color: "var(--ink)" }}>
                            {Number(svc.serviceFee) > 0 ? `₹${Number(svc.serviceFee).toLocaleString()}` : "Free"}
                          </div>
                        </div>
                      </label>
                    );
                  })}
                </div>
              ))}
            </div>

            {/* Running total bar */}
            {selectedIds.length > 0 && (
              <div style={{
                ...card,
                marginTop: 16, marginBottom: 20,
                display: "flex", justifyContent: "space-between", alignItems: "center",
                background: "var(--wash)", borderColor: "var(--site-accent)",
              }}>
                <div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>
                    {selectedIds.length} service{selectedIds.length > 1 ? "s" : ""} · {totalDuration} min total
                  </div>
                </div>
                <div style={{ fontWeight: 800, fontSize: 18, color: "var(--ink)" }}>
                  ₹{totalAmount.toLocaleString()}
                </div>
              </div>
            )}

            <PrimaryBtn
              onClick={() => setStep(2)}
              disabled={!selectedIds.length}
              style={{ width: "100%" }}
            >
              Continue →
            </PrimaryBtn>
          </div>
        )}

        {/* ── STEP 2: Date & Time ────────────────────────────────── */}
        {step === 2 && (
          <div>
            <div style={{ marginBottom: 24 }}>
              <label style={labelCss}>Select a date</label>
              <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
                {dates.map((d) => {
                  const dt = new Date(`${d}T12:00:00`);
                  const dayName = dt.toLocaleDateString("en-AE", { weekday: "short" });
                  const dayNum = dt.getDate();
                  const isSelected = d === selectedDate;
                  return (
                    <button
                      key={d}
                      type="button"
                      style={{
                        ...pill(isSelected),
                        flexDirection: "column", gap: 2,
                        padding: "10px 14px", minWidth: 56,
                      }}
                      onClick={() => { setSelectedDate(d); fetchSlots(d, selectedBranch); }}
                    >
                      <span style={{ fontSize: 10, opacity: 0.75, fontWeight: 700, letterSpacing: "0.06em" }}>{dayName}</span>
                      <span style={{ fontSize: 18, fontWeight: 800, lineHeight: 1 }}>{dayNum}</span>
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedDate && (
              <div style={{ marginBottom: 24 }}>
                <label style={labelCss}>Available times · {fmtDate(selectedDate)}</label>
                {slotsLoading && (
                  <p style={{ fontSize: 13, color: "var(--muted)", padding: "12px 0" }}>Checking availability…</p>
                )}
                {!slotsLoading && slots.length === 0 && (
                  <div style={{ ...card, background: "var(--wash)", textAlign: "center", padding: "20px" }}>
                    <p style={{ fontSize: 13, color: "var(--muted)" }}>
                      No slots available on this date. Please try another day.
                    </p>
                  </div>
                )}
                {!slotsLoading && slots.length > 0 && (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(90px, 1fr))", gap: 8 }}>
                    {slots.map((slot) => (
                      <button
                        key={slot.startTime}
                        type="button"
                        style={pill(selectedSlot?.startTime === slot.startTime)}
                        onClick={() => setSelectedSlot(slot)}
                      >
                        {fmtTime(slot.startTime)}
                      </button>
                    ))}
                  </div>
                )}
                {selectedSlot && (
                  <p style={{ fontSize: 12, color: "var(--muted)", marginTop: 10 }}>
                    with {selectedSlot.staffName} · ends at {fmtTime(selectedSlot.endTime)}
                  </p>
                )}
              </div>
            )}

            <div style={{ display: "flex", gap: 10 }}>
              <GhostBtn onClick={() => setStep(1)} style={{ flex: 1 }}>← Back</GhostBtn>
              <PrimaryBtn onClick={() => setStep(3)} disabled={!selectedSlot} style={{ flex: 2 }}>
                Continue →
              </PrimaryBtn>
            </div>
          </div>
        )}

        {/* ── STEP 3: Customer Details ──────────────────────────── */}
        {step === 3 && (
          <div>
            <div style={{ display: "flex", flexDirection: "column", gap: 16, marginBottom: 24 }}>
              <div>
                <label style={labelCss} htmlFor="bf-name">
                  Your name <span style={{ color: "#c0392b" }}>*</span>
                </label>
                <input
                  id="bf-name"
                  style={inputCss}
                  type="text"
                  placeholder="Full name"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  autoComplete="name"
                />
              </div>
              <div>
                <label style={labelCss} htmlFor="bf-phone">
                  Mobile number <span style={{ color: "#c0392b" }}>*</span>
                </label>
                <input
                  id="bf-phone"
                  style={inputCss}
                  type="tel"
                  placeholder="+91 98765 43210"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  autoComplete="tel"
                />
              </div>
              <div>
                <label style={labelCss} htmlFor="bf-notes">Notes (optional)</label>
                <textarea
                  id="bf-notes"
                  style={{ ...inputCss, height: 80, resize: "none" }}
                  placeholder="Any special requests…"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                />
              </div>
            </div>
            <div style={{ display: "flex", gap: 10 }}>
              <GhostBtn onClick={() => setStep(2)} style={{ flex: 1 }}>← Back</GhostBtn>
              <PrimaryBtn
                onClick={() => setStep(4)}
                disabled={!name.trim() || !phone.trim()}
                style={{ flex: 2 }}
              >
                Review booking →
              </PrimaryBtn>
            </div>
          </div>
        )}

        {/* ── STEP 4: Confirm ───────────────────────────────────── */}
        {step === 4 && (
          <div>
            <div style={{ ...card, marginBottom: 16 }}>
              {/* Date + time */}
              <div style={{ marginBottom: 14, paddingBottom: 14, borderBottom: "1px solid var(--line)" }}>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--muted)", marginBottom: 4 }}>
                  Appointment
                </div>
                <div style={{ fontWeight: 700, fontSize: 16, color: "var(--ink)" }}>
                  {fmtDate(selectedDate)} · {fmtTime(selectedSlot!.startTime)}
                </div>
                {selectedSlot && (
                  <div style={{ fontSize: 12, color: "var(--muted)", marginTop: 2 }}>with {selectedSlot.staffName}</div>
                )}
              </div>

              {/* Services */}
              <div style={{ marginBottom: 14, paddingBottom: 14, borderBottom: "1px solid var(--line)" }}>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", textTransform: "uppercase", color: "var(--muted)", marginBottom: 8 }}>
                  Services
                </div>
                {selectedServices.map((svc) => (
                  <div
                    key={svc.id}
                    style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", fontSize: 14 }}
                  >
                    <span style={{ color: "var(--ink)" }}>{svc.name}</span>
                    <span style={{ color: "var(--muted)" }}>
                      ₹{Number(svc.serviceFee).toLocaleString()} · {svc.durationMinutes} min
                    </span>
                  </div>
                ))}
              </div>

              {/* Total + customer */}
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
                <div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>Total · {totalDuration} min</div>
                  <div style={{ fontWeight: 800, fontSize: 22, color: "var(--ink)", letterSpacing: "-0.5px" }}>
                    ₹{totalAmount.toLocaleString()}
                  </div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>Booked for</div>
                  <div style={{ fontWeight: 600, fontSize: 14, color: "var(--ink)" }}>{name}</div>
                  <div style={{ fontSize: 12, color: "var(--muted)" }}>{phone}</div>
                </div>
              </div>
            </div>

            {errorMsg && (
              <div style={{
                background: "#fdf0ef", border: "1px solid #e8b9b4",
                borderRadius: 10, padding: "12px 16px", marginBottom: 14,
              }}>
                <p style={{ fontSize: 13, color: "#a93226", margin: 0 }}>{errorMsg}</p>
              </div>
            )}

            <div style={{ display: "flex", gap: 10 }}>
              <GhostBtn onClick={() => setStep(3)} style={{ flex: 1 }}>← Back</GhostBtn>
              <PrimaryBtn
                onClick={submitBooking}
                disabled={submitting}
                style={{ flex: 2, opacity: submitting ? 0.6 : 1 }}
              >
                {submitting ? "Confirming…" : "Confirm booking"}
              </PrimaryBtn>
            </div>
          </div>
        )}

        {/* ── STEP 5: Confirmed ─────────────────────────────────── */}
        {step === 5 && (
          <div style={{ textAlign: "center", padding: "16px 0 24px" }}>
            <div style={{
              width: 60, height: 60, borderRadius: "50%",
              background: "var(--wash)", margin: "0 auto 20px",
              display: "flex", alignItems: "center", justifyContent: "center",
              fontSize: 26, color: "var(--site-accent)",
            }}>
              ✓
            </div>
            <h3 style={{ fontSize: 20, fontWeight: 700, color: "var(--ink)", marginBottom: 6 }}>
              Booking confirmed!
            </h3>
            <p style={{ fontSize: 14, color: "var(--muted)", marginBottom: 24 }}>
              {fmtDate(selectedDate)} · {fmtTime(selectedSlot!.startTime)}
            </p>

            <div style={{ ...card, display: "inline-block", marginBottom: 20, minWidth: 180 }}>
              <div style={{ fontSize: 10, fontWeight: 700, letterSpacing: "0.12em", textTransform: "uppercase", color: "var(--muted)", marginBottom: 6 }}>
                Booking reference
              </div>
              <div style={{
                fontFamily: "monospace", fontSize: 26, fontWeight: 800,
                color: "var(--site-accent)", letterSpacing: "0.1em",
              }}>
                {bookingRef}
              </div>
            </div>

            <p style={{ fontSize: 13, color: "var(--muted)", marginBottom: 24 }}>
              Show this reference when you arrive.
            </p>

            <GhostBtn onClick={reset}>Book another appointment</GhostBtn>
          </div>
        )}
      </section>
    </div>
  );
}

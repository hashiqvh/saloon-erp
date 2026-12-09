"use client";
import { useState, useCallback } from "react";

// ── Types ────────────────────────────────────────────────────────────────────

export interface BookingService {
  id: string;
  name: string;
  arabicName: string;
  category: string;
  durationMinutes: number;
  serviceFee: string; // decimal string
}

export interface BookingBranch {
  id: string;
  name: string;
  address: string;
}

interface Slot {
  startTime: number; // minutes from midnight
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
  const h12 = h % 12 || 12;
  return `${h12}:${String(m).padStart(2, "0")} ${ap}`;
}

function fmtDate(d: string) {
  return new Date(`${d}T12:00:00`).toLocaleDateString("en-AE", {
    weekday: "short", day: "numeric", month: "short", year: "numeric",
  });
}

function dateRange(advanceDays: number): string[] {
  const dates: string[] = [];
  const today = new Date();
  for (let i = 0; i <= advanceDays; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    dates.push(d.toLocaleDateString("en-CA")); // "YYYY-MM-DD"
  }
  return dates;
}

// ── Main Component ────────────────────────────────────────────────────────────

export function SalonBookingFlow({
  slug,
  services,
  branches,
  advanceDays = 7,
  brand = "#1c1917",
}: {
  slug: string;
  services: BookingService[];
  branches: BookingBranch[];
  advanceDays?: number;
  brand?: string;
}) {
  const [step, setStep] = useState<Step>(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState<string>("");
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [selectedBranch, setSelectedBranch] = useState<string>(branches[0]?.id ?? "");
  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [bookingRef, setBookingRef] = useState("");
  const [errorMsg, setErrorMsg] = useState("");

  const selectedServices = services.filter((s) => selectedIds.includes(s.id));
  const totalDuration = selectedServices.reduce((s, svc) => s + svc.durationMinutes, 0);
  const totalAmount = selectedServices.reduce((s, svc) => s + Number(svc.serviceFee), 0);
  const dates = dateRange(advanceDays);

  // ── Fetch slots ───────────────────────────────────────────────────────────
  const fetchSlots = useCallback(
    async (date: string, branchId: string) => {
      if (!selectedIds.length || !date) return;
      setSlotsLoading(true);
      setSlots([]);
      setSelectedSlot(null);
      try {
        const url = `/api/availability/${slug}?branch=${branchId}&services=${selectedIds.join(",")}&date=${date}`;
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          setSlots(data.slots ?? []);
        }
      } catch {
        // silent
      } finally {
        setSlotsLoading(false);
      }
    },
    [slug, selectedIds],
  );

  // ── Submit booking ────────────────────────────────────────────────────────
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
      if (!res.ok) {
        setErrorMsg(data.error ?? "Booking failed. Please try again.");
        setSubmitting(false);
        return;
      }
      setBookingRef(data.bookingRef);
      setStep(5);
    } catch {
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  function resetFlow() {
    setStep(1);
    setSelectedIds([]);
    setSelectedDate("");
    setSelectedSlot(null);
    setName("");
    setPhone("");
    setNotes("");
    setSlots([]);
    setErrorMsg("");
    setBookingRef("");
  }

  // ── Category grouping ─────────────────────────────────────────────────────
  const categories = Array.from(new Set(services.map((s) => s.category || "Services")));

  // ── Render ────────────────────────────────────────────────────────────────
  return (
    <section id="book" style={{ padding: "72px 24px", background: "#f5f5f4", borderTop: "1px solid #e7e5e4" }}>
      <div style={{ maxWidth: 680, margin: "0 auto" }}>
        {/* Header */}
        <div style={{ marginBottom: 36 }}>
          <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", color: "#78716c", textTransform: "uppercase", marginBottom: 8 }}>
            Online booking
          </p>
          <h2 style={{ fontFamily: "'Bodoni Moda', serif", fontSize: "clamp(1.8rem,3vw,2.6rem)", fontWeight: 700, letterSpacing: "-0.01em", color: "#0c0a09" }}>
            Book your appointment
          </h2>
        </div>

        {/* Step indicator */}
        {step < 5 && (
          <div style={{ display: "flex", gap: 8, marginBottom: 32, alignItems: "center" }}>
            {([1, 2, 3, 4] as const).map((s) => (
              <div key={s} style={{ display: "flex", alignItems: "center", gap: 8 }}>
                <div style={{
                  width: 28, height: 28, borderRadius: "50%",
                  background: step >= s ? brand : "#e7e5e4",
                  color: step >= s ? "#fff" : "#a8a29e",
                  display: "flex", alignItems: "center", justifyContent: "center",
                  fontSize: 12, fontWeight: 700, flexShrink: 0,
                }}>{s}</div>
                {s < 4 && <div style={{ width: 24, height: 1, background: "#e7e5e4" }} />}
              </div>
            ))}
            <div style={{ marginLeft: 12, fontSize: 12, color: "#78716c" }}>
              {step === 1 && "Select services"}
              {step === 2 && "Choose date & time"}
              {step === 3 && "Your details"}
              {step === 4 && "Confirm"}
            </div>
          </div>
        )}

        {/* ── STEP 1: Service Selection ────────────────────────────────── */}
        {step === 1 && (
          <div>
            {/* Branch picker if multiple */}
            {branches.length > 1 && (
              <div style={{ marginBottom: 24 }}>
                <label style={labelStyle}>Branch</label>
                <select
                  style={inputStyle}
                  value={selectedBranch}
                  onChange={(e) => setSelectedBranch(e.target.value)}
                >
                  {branches.map((b) => (
                    <option key={b.id} value={b.id}>{b.name}</option>
                  ))}
                </select>
              </div>
            )}

            {categories.map((cat) => (
              <div key={cat} style={{ marginBottom: 28 }}>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", color: "#78716c", textTransform: "uppercase", marginBottom: 12, paddingBottom: 8, borderBottom: `2px solid ${brand}` }}>
                  {cat}
                </div>
                {services.filter((s) => (s.category || "Services") === cat).map((svc) => {
                  const checked = selectedIds.includes(svc.id);
                  return (
                    <label key={svc.id} style={{
                      display: "flex", alignItems: "center", gap: 14,
                      padding: "14px 16px", borderRadius: 10,
                      background: checked ? "#fff" : "#fafaf9",
                      border: `1.5px solid ${checked ? brand : "#e7e5e4"}`,
                      marginBottom: 8, cursor: "pointer",
                      transition: "border-color 0.15s, background 0.15s",
                    }}>
                      <input
                        type="checkbox"
                        checked={checked}
                        onChange={() => {
                          setSelectedIds((prev) =>
                            prev.includes(svc.id)
                              ? prev.filter((id) => id !== svc.id)
                              : [...prev, svc.id],
                          );
                        }}
                        style={{ width: 18, height: 18, accentColor: brand, flexShrink: 0 }}
                      />
                      <div style={{ flex: 1 }}>
                        <div style={{ fontWeight: 600, fontSize: 14, color: "#1c1917" }}>{svc.name}</div>
                        {svc.arabicName && <div style={{ fontSize: 12, color: "#78716c", direction: "rtl" }}>{svc.arabicName}</div>}
                      </div>
                      <div style={{ textAlign: "right", flexShrink: 0 }}>
                        <div style={{ fontWeight: 700, fontSize: 14, color: "#1c1917" }}>₹{Number(svc.serviceFee).toLocaleString()}</div>
                        <div style={{ fontSize: 11, color: "#78716c" }}>{svc.durationMinutes} min</div>
                      </div>
                    </label>
                  );
                })}
              </div>
            ))}

            {/* Running total */}
            {selectedIds.length > 0 && (
              <div style={{ background: "#fff", border: `1.5px solid ${brand}`, borderRadius: 12, padding: "16px 20px", marginBottom: 24, display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 8 }}>
                <div>
                  <span style={{ fontSize: 13, color: "#78716c" }}>{selectedIds.length} service{selectedIds.length > 1 ? "s" : ""} · {totalDuration} min</span>
                </div>
                <div style={{ fontWeight: 700, fontSize: 16, color: "#1c1917" }}>₹{totalAmount.toLocaleString()}</div>
              </div>
            )}

            <button
              className="sw-btn sw-btn-primary"
              style={{ width: "100%", justifyContent: "center", opacity: selectedIds.length ? 1 : 0.4 }}
              disabled={!selectedIds.length}
              onClick={() => setStep(2)}
            >
              Continue →
            </button>
          </div>
        )}

        {/* ── STEP 2: Date & Time ──────────────────────────────────────── */}
        {step === 2 && (
          <div>
            <div style={{ marginBottom: 24 }}>
              <label style={labelStyle}>Select date</label>
              <div style={{ display: "flex", gap: 8, overflowX: "auto", paddingBottom: 4 }}>
                {dates.map((d) => {
                  const dayName = new Date(`${d}T12:00:00`).toLocaleDateString("en-AE", { weekday: "short" });
                  const dayNum = new Date(`${d}T12:00:00`).getDate();
                  const isSelected = d === selectedDate;
                  return (
                    <button
                      key={d}
                      type="button"
                      style={{
                        padding: "10px 14px", borderRadius: 10, border: `1.5px solid ${isSelected ? brand : "#e7e5e4"}`,
                        background: isSelected ? brand : "#fff", color: isSelected ? "#fff" : "#1c1917",
                        cursor: "pointer", flexShrink: 0, fontFamily: "inherit", textAlign: "center", minWidth: 60,
                        transition: "all 0.15s",
                      }}
                      onClick={() => {
                        setSelectedDate(d);
                        fetchSlots(d, selectedBranch);
                      }}
                    >
                      <div style={{ fontSize: 10, fontWeight: 600, letterSpacing: "0.06em", opacity: 0.75 }}>{dayName}</div>
                      <div style={{ fontSize: 18, fontWeight: 700 }}>{dayNum}</div>
                    </button>
                  );
                })}
              </div>
            </div>

            {selectedDate && (
              <div style={{ marginBottom: 24 }}>
                <label style={labelStyle}>Available times on {fmtDate(selectedDate)}</label>
                {slotsLoading && <p style={{ fontSize: 13, color: "#78716c", padding: "16px 0" }}>Loading available slots…</p>}
                {!slotsLoading && slots.length === 0 && (
                  <div style={{ background: "#fef9f0", border: "1px solid #fde68a", borderRadius: 10, padding: "14px 16px" }}>
                    <p style={{ fontSize: 13, color: "#92400e" }}>No slots available on this date. Please try another day.</p>
                  </div>
                )}
                {!slotsLoading && slots.length > 0 && (
                  <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(100px, 1fr))", gap: 8 }}>
                    {slots.map((slot) => {
                      const isSelected = selectedSlot?.startTime === slot.startTime;
                      return (
                        <button
                          key={slot.startTime}
                          type="button"
                          style={{
                            padding: "10px 8px", borderRadius: 8, border: `1.5px solid ${isSelected ? brand : "#e7e5e4"}`,
                            background: isSelected ? brand : "#fff", color: isSelected ? "#fff" : "#1c1917",
                            cursor: "pointer", fontFamily: "inherit", fontWeight: 600, fontSize: 13,
                            transition: "all 0.15s",
                          }}
                          onClick={() => setSelectedSlot(slot)}
                        >
                          {fmtTime(slot.startTime)}
                        </button>
                      );
                    })}
                  </div>
                )}
              </div>
            )}

            <div style={{ display: "flex", gap: 12 }}>
              <button className="sw-btn sw-btn-ghost" style={{ flex: 1, justifyContent: "center" }} onClick={() => setStep(1)}>← Back</button>
              <button
                className="sw-btn sw-btn-primary"
                style={{ flex: 1, justifyContent: "center", opacity: selectedSlot ? 1 : 0.4 }}
                disabled={!selectedSlot}
                onClick={() => setStep(3)}
              >
                Continue →
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 3: Customer Details ─────────────────────────────────── */}
        {step === 3 && (
          <div>
            <div style={{ display: "flex", flexDirection: "column", gap: 16, marginBottom: 28 }}>
              <div>
                <label style={labelStyle} htmlFor="bf-name">Your name <span style={{ color: "#dc2626" }}>*</span></label>
                <input id="bf-name" style={inputStyle} type="text" placeholder="Full name" value={name} onChange={(e) => setName(e.target.value)} autoComplete="name" />
              </div>
              <div>
                <label style={labelStyle} htmlFor="bf-phone">Mobile number <span style={{ color: "#dc2626" }}>*</span></label>
                <input id="bf-phone" style={inputStyle} type="tel" placeholder="+91 9876543210" value={phone} onChange={(e) => setPhone(e.target.value)} autoComplete="tel" />
              </div>
              <div>
                <label style={labelStyle} htmlFor="bf-notes">Notes (optional)</label>
                <textarea id="bf-notes" style={{ ...inputStyle, height: 80, resize: "none" }} placeholder="Any special requests or notes…" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
            </div>
            <div style={{ display: "flex", gap: 12 }}>
              <button className="sw-btn sw-btn-ghost" style={{ flex: 1, justifyContent: "center" }} onClick={() => setStep(2)}>← Back</button>
              <button
                className="sw-btn sw-btn-primary"
                style={{ flex: 1, justifyContent: "center", opacity: name.trim() && phone.trim() ? 1 : 0.4 }}
                disabled={!name.trim() || !phone.trim()}
                onClick={() => setStep(4)}
              >
                Review booking →
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 4: Confirm ──────────────────────────────────────────── */}
        {step === 4 && (
          <div>
            <div style={{ background: "#fff", border: "1px solid #e7e5e4", borderRadius: 14, padding: "24px", marginBottom: 24 }}>
              <div style={{ marginBottom: 16, paddingBottom: 16, borderBottom: "1px solid #f5f5f4" }}>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", color: "#78716c", textTransform: "uppercase", marginBottom: 4 }}>Appointment</div>
                <div style={{ fontWeight: 700, fontSize: 15, color: "#1c1917" }}>{fmtDate(selectedDate)} at {fmtTime(selectedSlot!.startTime)}</div>
                {selectedSlot && <div style={{ fontSize: 12, color: "#78716c", marginTop: 2 }}>with {selectedSlot.staffName}</div>}
              </div>
              <div style={{ marginBottom: 16, paddingBottom: 16, borderBottom: "1px solid #f5f5f4" }}>
                <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.1em", color: "#78716c", textTransform: "uppercase", marginBottom: 8 }}>Services</div>
                {selectedServices.map((svc) => (
                  <div key={svc.id} style={{ display: "flex", justifyContent: "space-between", padding: "4px 0", fontSize: 14 }}>
                    <span style={{ color: "#1c1917" }}>{svc.name}</span>
                    <span style={{ color: "#57534e" }}>₹{Number(svc.serviceFee).toLocaleString()} · {svc.durationMinutes} min</span>
                  </div>
                ))}
              </div>
              <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}>
                <div>
                  <div style={{ fontSize: 12, color: "#78716c" }}>Total · {totalDuration} min</div>
                  <div style={{ fontWeight: 800, fontSize: 20, color: "#1c1917" }}>₹{totalAmount.toLocaleString()}</div>
                </div>
                <div style={{ textAlign: "right" }}>
                  <div style={{ fontSize: 12, color: "#78716c" }}>Booked by</div>
                  <div style={{ fontWeight: 600, fontSize: 14, color: "#1c1917" }}>{name}</div>
                  <div style={{ fontSize: 12, color: "#78716c" }}>{phone}</div>
                </div>
              </div>
            </div>

            {errorMsg && (
              <div style={{ background: "#fef2f2", border: "1px solid #fecaca", borderRadius: 10, padding: "12px 16px", marginBottom: 16 }}>
                <p style={{ fontSize: 13, color: "#dc2626", margin: 0 }}>{errorMsg}</p>
              </div>
            )}

            <div style={{ display: "flex", gap: 12 }}>
              <button className="sw-btn sw-btn-ghost" style={{ flex: 1, justifyContent: "center" }} onClick={() => setStep(3)}>← Back</button>
              <button
                className="sw-btn sw-btn-primary"
                style={{ flex: 2, justifyContent: "center", opacity: submitting ? 0.6 : 1 }}
                disabled={submitting}
                onClick={submitBooking}
              >
                {submitting ? "Confirming…" : "Confirm booking"}
              </button>
            </div>
          </div>
        )}

        {/* ── STEP 5: Confirmed ────────────────────────────────────────── */}
        {step === 5 && (
          <div style={{ textAlign: "center", padding: "32px 0" }}>
            <div style={{
              width: 64, height: 64, borderRadius: "50%", background: "#dcfce7",
              display: "flex", alignItems: "center", justifyContent: "center",
              margin: "0 auto 20px", fontSize: 28,
            }}>✓</div>
            <h3 style={{ fontFamily: "'Bodoni Moda', serif", fontSize: 24, fontWeight: 700, color: "#0c0a09", marginBottom: 8 }}>
              Booking confirmed!
            </h3>
            <p style={{ fontSize: 14, color: "#57534e", marginBottom: 20 }}>
              {fmtDate(selectedDate)} at {fmtTime(selectedSlot!.startTime)}
            </p>
            <div style={{ background: "#fff", border: "1px solid #e7e5e4", borderRadius: 14, padding: "20px", display: "inline-block", marginBottom: 24, minWidth: 200 }}>
              <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", color: "#78716c", textTransform: "uppercase", marginBottom: 4 }}>Booking reference</div>
              <div style={{ fontFamily: "monospace", fontSize: 28, fontWeight: 800, color: "#1c1917", letterSpacing: "0.1em" }}>{bookingRef}</div>
            </div>
            <p style={{ fontSize: 13, color: "#78716c", marginBottom: 24 }}>
              Please mention this reference when you arrive.
            </p>
            <button className="sw-btn sw-btn-ghost" onClick={resetFlow} style={{ margin: "0 auto" }}>
              Book another appointment
            </button>
          </div>
        )}
      </div>
    </section>
  );
}

// ── Style helpers ─────────────────────────────────────────────────────────────

const labelStyle: React.CSSProperties = {
  display: "block",
  fontSize: 12,
  fontWeight: 700,
  color: "#57534e",
  letterSpacing: "0.06em",
  textTransform: "uppercase",
  marginBottom: 6,
};

const inputStyle: React.CSSProperties = {
  display: "block",
  width: "100%",
  padding: "10px 14px",
  border: "1.5px solid #d6d3d1",
  borderRadius: 8,
  fontFamily: "inherit",
  fontSize: 14,
  color: "#1c1917",
  background: "#fff",
  outline: "none",
};

"use client";
import { useState, useCallback, useEffect } from "react";
import { X } from "lucide-react";

interface Service {
  id: string;
  name: string;
  arabicName: string;
  category: string;
  durationMinutes: number;
  serviceFee: string;
}

interface Employee {
  id: string;
  name: string;
}

interface Branch {
  id: string;
  name: string;
}

interface Slot {
  startTime: number;
  endTime: number;
  staffId: string;
  staffName: string;
}

interface NewAppointmentDialogProps {
  tenantId: string;
  tenantSlug: string;
  branches: Branch[];
  services: Service[];
  employees: Employee[];
  onClose: () => void;
  onSuccess?: () => void;
  defaultBranchId?: string;
}

function fmtTime(minutes: number) {
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  const ap = h < 12 ? "AM" : "PM";
  return `${h % 12 || 12}:${String(m).padStart(2, "0")} ${ap}`;
}

function dateRange(days: number) {
  const dates: string[] = [];
  const today = new Date();
  for (let i = 0; i <= days; i++) {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    dates.push(d.toLocaleDateString("en-CA"));
  }
  return dates;
}

export function NewAppointmentDialog({
  tenantId,
  tenantSlug,
  branches,
  services,
  employees,
  onClose,
  onSuccess,
  defaultBranchId,
}: NewAppointmentDialogProps) {
  const [step, setStep] = useState<1 | 2 | 3>(1);
  const [selectedBranchId, setSelectedBranchId] = useState(defaultBranchId ?? branches[0]?.id ?? "");
  const [selectedServiceIds, setSelectedServiceIds] = useState<string[]>([]);
  const [selectedDate, setSelectedDate] = useState("");
  const [selectedSlot, setSelectedSlot] = useState<Slot | null>(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [notes, setNotes] = useState("");
  const [slots, setSlots] = useState<Slot[]>([]);
  const [slotsLoading, setSlotsLoading] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  const selectedServices = services.filter((s) => selectedServiceIds.includes(s.id));
  const totalDuration = selectedServices.reduce((s, x) => s + x.durationMinutes, 0);
  const totalAmount = selectedServices.reduce((s, x) => s + Number(x.serviceFee), 0);
  const dates = dateRange(14); // 14 days advance

  const fetchSlots = useCallback(async (date: string, branchId: string) => {
    if (!selectedServiceIds.length || !date) return;
    setSlotsLoading(true);
    setSlots([]);
    setSelectedSlot(null);
    try {
      const res = await fetch(
        `/api/availability/${tenantSlug}?branch=${branchId}&services=${selectedServiceIds.join(",")}&date=${date}`,
      );
      if (res.ok) {
        const data = await res.json();
        setSlots(data.slots ?? []);
      }
    } catch (err) {
      console.error("Error fetching slots:", err);
    } finally {
      setSlotsLoading(false);
    }
  }, [tenantSlug, selectedServiceIds]);

  useEffect(() => {
    if (selectedDate && selectedBranchId) {
      fetchSlots(selectedDate, selectedBranchId);
    }
  }, [selectedDate, selectedBranchId, fetchSlots]);

  async function submitAppointment() {
    if (!selectedSlot || !customerName.trim() || !customerPhone.trim()) {
      setErrorMsg("Please fill in all required fields");
      return;
    }

    setSubmitting(true);
    setErrorMsg("");
    try {
      const res = await fetch(`/api/book/${tenantSlug}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          branchId: selectedBranchId,
          serviceIds: selectedServiceIds,
          date: selectedDate,
          startTime: selectedSlot.startTime,
          customerName: customerName.trim(),
          customerPhone: customerPhone.trim(),
          notes: notes.trim(),
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setErrorMsg(data.error ?? "Failed to create appointment");
        return;
      }
      onSuccess?.();
      onClose();
    } catch (err) {
      console.error("Error creating appointment:", err);
      setErrorMsg("Network error. Please try again.");
    } finally {
      setSubmitting(false);
    }
  }

  const categories = Array.from(new Set(services.map((s) => s.category || "Services")));

  return (
    <div className="wh-modal-backdrop" onClick={onClose}>
      <div className="wh-modal" onClick={(e) => e.stopPropagation()}>
        <div className="wh-modal-header">
          <h2 className="wh-modal-title">New Appointment</h2>
          <button type="button" className="wh-modal-close" onClick={onClose} aria-label="Close">
            <X size={20} strokeWidth={2} />
          </button>
        </div>

        <div className="wh-modal-body">
          {/* Step indicators */}
          <div className="wh-steps">
            <div className={`wh-step ${step >= 1 ? "wh-step--active" : ""}`}>1. Services</div>
            <div className={`wh-step ${step >= 2 ? "wh-step--active" : ""}`}>2. Date & Time</div>
            <div className={`wh-step ${step >= 3 ? "wh-step--active" : ""}`}>3. Customer Info</div>
          </div>

          {errorMsg && (
            <div className="wh-alert wh-alert--error">
              {errorMsg}
            </div>
          )}

          {/* Step 1: Services */}
          {step === 1 && (
            <div className="wh-step-content">
              {branches.length > 1 && (
                <div className="wh-field">
                  <label className="wh-label">Branch</label>
                  <select
                    className="wh-input"
                    value={selectedBranchId}
                    onChange={(e) => setSelectedBranchId(e.target.value)}
                  >
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </div>
              )}

              <div className="wh-field">
                <label className="wh-label">Select Services</label>
                <div className="wh-service-list">
                  {categories.map((cat) => (
                    <div key={cat}>
                      <p className="wh-category-label">{cat}</p>
                      {services.filter((s) => (s.category || "Services") === cat).map((svc) => {
                        const checked = selectedServiceIds.includes(svc.id);
                        return (
                          <label
                            key={svc.id}
                            className={`wh-service-item ${checked ? "wh-service-item--checked" : ""}`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() =>
                                setSelectedServiceIds((prev) =>
                                  prev.includes(svc.id)
                                    ? prev.filter((id) => id !== svc.id)
                                    : [...prev, svc.id],
                                )
                              }
                              className="wh-checkbox"
                            />
                            <div className="wh-service-info">
                              <div className="wh-service-name">{svc.name}</div>
                              <div className="wh-service-meta">
                                {svc.durationMinutes} min · ₹{Number(svc.serviceFee).toLocaleString()}
                              </div>
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  ))}
                </div>
              </div>

              {selectedServiceIds.length > 0 && (
                <div className="wh-summary-bar">
                  <div>
                    {selectedServiceIds.length} service{selectedServiceIds.length > 1 ? "s" : ""} · {totalDuration} min
                  </div>
                  <div className="wh-summary-total">₹{totalAmount.toLocaleString()}</div>
                </div>
              )}
            </div>
          )}

          {/* Step 2: Date & Time */}
          {step === 2 && (
            <div className="wh-step-content">
              <div className="wh-field">
                <label className="wh-label">Select Date</label>
                <div className="wh-date-grid">
                  {dates.map((d) => {
                    const dt = new Date(`${d}T12:00:00`);
                    const dayName = dt.toLocaleDateString("en-AE", { weekday: "short" });
                    const dayNum = dt.getDate();
                    const isSelected = d === selectedDate;
                    return (
                      <button
                        key={d}
                        type="button"
                        className={`wh-date-btn ${isSelected ? "wh-date-btn--active" : ""}`}
                        onClick={() => setSelectedDate(d)}
                      >
                        <span className="wh-date-day">{dayName}</span>
                        <span className="wh-date-num">{dayNum}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {selectedDate && (
                <div className="wh-field">
                  <label className="wh-label">Available Times</label>
                  {slotsLoading && <p className="wh-text-muted">Loading slots...</p>}
                  {!slotsLoading && slots.length === 0 && (
                    <p className="wh-text-muted">No slots available for this date</p>
                  )}
                  {!slotsLoading && slots.length > 0 && (
                    <div className="wh-time-grid">
                      {slots.map((slot) => (
                        <button
                          key={slot.startTime}
                          type="button"
                          className={`wh-time-btn ${selectedSlot?.startTime === slot.startTime ? "wh-time-btn--active" : ""}`}
                          onClick={() => setSelectedSlot(slot)}
                        >
                          {fmtTime(slot.startTime)}
                        </button>
                      ))}
                    </div>
                  )}
                  {selectedSlot && (
                    <p className="wh-text-muted" style={{ marginTop: 8 }}>
                      with {selectedSlot.staffName} · ends at {fmtTime(selectedSlot.endTime)}
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Step 3: Customer Info */}
          {step === 3 && (
            <div className="wh-step-content">
              <div className="wh-field">
                <label className="wh-label">Customer Name *</label>
                <input
                  type="text"
                  className="wh-input"
                  value={customerName}
                  onChange={(e) => setCustomerName(e.target.value)}
                  placeholder="Enter customer name"
                />
              </div>

              <div className="wh-field">
                <label className="wh-label">Phone Number *</label>
                <input
                  type="tel"
                  className="wh-input"
                  value={customerPhone}
                  onChange={(e) => setCustomerPhone(e.target.value)}
                  placeholder="+971 50 123 4567"
                />
              </div>

              <div className="wh-field">
                <label className="wh-label">Notes (optional)</label>
                <textarea
                  className="wh-input"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Any special requests or notes"
                  rows={3}
                />
              </div>

              <div className="wh-summary-card">
                <h4>Appointment Summary</h4>
                <div className="wh-summary-row">
                  <span>Services:</span>
                  <span>{selectedServices.map((s) => s.name).join(", ")}</span>
                </div>
                <div className="wh-summary-row">
                  <span>Date:</span>
                  <span>{new Date(`${selectedDate}T12:00:00`).toLocaleDateString("en-AE", { weekday: "short", day: "numeric", month: "short" })}</span>
                </div>
                <div className="wh-summary-row">
                  <span>Time:</span>
                  <span>{selectedSlot ? fmtTime(selectedSlot.startTime) : ""}</span>
                </div>
                <div className="wh-summary-row">
                  <span>Staff:</span>
                  <span>{selectedSlot?.staffName}</span>
                </div>
                <div className="wh-summary-row wh-summary-row--total">
                  <span>Total:</span>
                  <span>₹{totalAmount.toLocaleString()}</span>
                </div>
              </div>
            </div>
          )}
        </div>

        <div className="wh-modal-footer">
          {step > 1 && (
            <button
              type="button"
              className="wh-btn-secondary"
              onClick={() => setStep((s) => (s - 1) as 1 | 2 | 3)}
            >
              Back
            </button>
          )}
          
          {step < 3 && (
            <button
              type="button"
              className="wh-btn-primary"
              onClick={() => setStep((s) => (s + 1) as 1 | 2 | 3)}
              disabled={
                (step === 1 && selectedServiceIds.length === 0) ||
                (step === 2 && !selectedSlot)
              }
            >
              Continue
            </button>
          )}
          
          {step === 3 && (
            <button
              type="button"
              className="wh-btn-primary"
              onClick={submitAppointment}
              disabled={submitting || !customerName.trim() || !customerPhone.trim()}
            >
              {submitting ? "Creating..." : "Create Appointment"}
            </button>
          )}
        </div>
      </div>
    </div>
  );
}

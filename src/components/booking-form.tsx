"use client";
import { useEffect, useState } from "react";
import Link from "next/link";
import { Form } from "./form";
import { operate } from "@/app/operations-actions";
import { findSlots } from "@/app/slot-actions";
type Option = { id: string; name: string };
export function BookingForm({
  tenantId,
  requestKey,
  day,
  initialBranch,
  branches,
  clients,
  services,
  staff,
  weddings,
}: {
  tenantId: string;
  requestKey: string;
  day: string;
  initialBranch?: string;
  branches: Option[];
  clients: Option[];
  services: (Option & { durationMinutes: number; price: string })[];
  staff: (Option & { branchId: string })[];
  weddings: (Option & { branchId: string })[];
}) {
  const [branch, setBranch] = useState(initialBranch ?? branches[0]?.id ?? ""),
    [service, setService] = useState(""),
    [date, setDate] = useState(day),
    [employee, setEmployee] = useState(""),
    [slot, setSlot] = useState(""),
    [loading, setLoading] = useState(false),
    [error, setError] = useState("");
  const [slots, setSlots] = useState<
    { employeeId: string; name: string; startsAt: string; label: string }[]
  >([]);
  useEffect(() => {
    let current = true;
    setSlot("");
    setSlots([]);
    setError("");
    if (!branch || !service || !date) return;
    setLoading(true);
    findSlots({
      tenantId,
      branchId: branch,
      serviceId: service,
      day: date,
      employeeId: employee || undefined,
    })
      .then((r) => {
        if (current) {
          setSlots(r.slots);
          setError(r.error ?? "");
          setLoading(false);
        }
      })
      .catch(() => {
        if (current) {
          setError("Unable to load slots. Please try again.");
          setLoading(false);
        }
      });
    return () => {
      current = false;
    };
  }, [tenantId, branch, service, date, employee]);
  const selected = slots.find((s) => `${s.employeeId}|${s.startsAt}` === slot);
  return (
    <Form
      action={operate}
      label="Book appointment"
      submitDisabled={!selected || loading}
    >
      <input type="hidden" name="tenantId" value={tenantId} />
      <input type="hidden" name="op" value="appointment.create" />
      <input type="hidden" name="requestKey" value={requestKey} />
      <input
        type="hidden"
        name="employeeId"
        value={selected?.employeeId ?? ""}
      />
      <input type="hidden" name="startsAt" value={selected?.startsAt ?? ""} />
      <div className="grid two">
        <label className="field">
          Booking source
          <select
            aria-label="Booking source"
            name="source"
            defaultValue="phone"
          >
            <option value="phone">Phone call</option>
            <option value="reception">Reception / walk-in</option>
            <option value="whatsapp">WhatsApp (staff assisted)</option>
            <option value="wedding">Wedding party</option>
          </select>
        </label>
        <label className="field">
          Branch
          <select
            aria-label="Branch"
            name="branchId"
            value={branch}
            onChange={(e) => {
              setBranch(e.target.value);
              setEmployee("");
            }}
          >
            {branches.map((b) => (
              <option key={b.id} value={b.id}>
                {b.name}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Client
          <select
            aria-label="Client"
            name="customerId"
            required
            defaultValue=""
          >
            <option value="" disabled>
              Select client
            </option>
            {clients.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
          <Link href={`/t/${tenantId}/customers`}>Add a client</Link>
        </label>
        <label className="field">
          Treatment / combo
          <select
            aria-label="Treatment"
            name="serviceId"
            required
            value={service}
            onChange={(e) => setService(e.target.value)}
          >
            <option value="" disabled>
              Select treatment
            </option>
            {services.map((s) => (
              <option key={s.id} value={s.id}>
                {s.name} · {s.durationMinutes} min · AED {s.price}
              </option>
            ))}
          </select>
        </label>
        <label className="field">
          Booking date
          <input
            aria-label="Booking date"
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
        </label>
        <label className="field">
          Preferred stylist
          <select
            aria-label="Preferred stylist"
            value={employee}
            onChange={(e) => setEmployee(e.target.value)}
          >
            <option value="">Any available stylist</option>
            {staff
              .filter((s) => s.branchId === branch)
              .map((s) => (
                <option key={s.id} value={s.id}>
                  {s.name}
                </option>
              ))}
          </select>
        </label>
      </div>
      <div aria-live="polite" className="slot-picker">
        <h3>Available slots</h3>
        <p>
          {loading
            ? "Checking stylist availability…"
            : error ||
              (!service
                ? "Choose a treatment to see available times."
                : !slots.length
                  ? "No available times. Try another date or stylist."
                  : "Choose a time. Availability is checked again when you book.")}
        </p>
        <div className="slot-grid">
          {slots.map((s) => {
            const key = `${s.employeeId}|${s.startsAt}`;
            return (
              <label className="slot-option" key={key}>
                <input
                  type="radio"
                  name="slotChoice"
                  value={key}
                  checked={slot === key}
                  onChange={() => setSlot(key)}
                />
                <span>
                  <strong>{s.label}</strong>
                  <small>{s.name}</small>
                </span>
              </label>
            );
          })}
        </div>
      </div>
      <div className="grid two">
        <label className="field">
          Wedding booking (optional)
          <select name="weddingId" aria-label="Wedding booking" defaultValue="">
            <option value="">Not a wedding booking</option>
            {weddings
              .filter((w) => w.branchId === branch)
              .map((w) => (
                <option key={w.id} value={w.id}>
                  {w.name}
                </option>
              ))}
          </select>
        </label>
        <label className="field">
          Booking notes (optional)
          <input
            name="notes"
            aria-label="Booking notes (optional)"
            maxLength={1000}
          />
        </label>
      </div>
    </Form>
  );
}

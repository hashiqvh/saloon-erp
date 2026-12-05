"use client";
import { useState, useTransition } from "react";
import type { Result } from "@/app/auth-actions";
import type { operate } from "@/app/operations-actions";

type Op = typeof operate;

interface SalonHours {
  id: string;
  branchId: string;
  openMinute: number;
  closeMinute: number;
  closedWeekdays: number[];
}

interface Branch {
  id: string;
  name: string;
}

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function minToTime(min: number) {
  const hh = String(Math.floor(min / 60)).padStart(2, "0");
  const mm = String(min % 60).padStart(2, "0");
  return `${hh}:${mm}`;
}

function timeToMin(t: string) {
  const [h, m] = t.split(":").map(Number);
  return (h || 0) * 60 + (m || 0);
}

function displayTime(min: number) {
  const hh = Math.floor(min / 60);
  const mm = min % 60;
  const ampm = hh < 12 ? "AM" : "PM";
  const h12 = hh % 12 || 12;
  return `${h12}:${String(mm).padStart(2, "0")} ${ampm}`;
}

export function HoursPanel({
  tenantId,
  branches,
  hours: initial,
  operate,
  defaultBranchId,
}: {
  tenantId: string;
  branches: Branch[];
  hours: SalonHours[];
  operate: Op;
  defaultBranchId: string;
}) {
  const [hours, setHours] = useState<SalonHours[]>(initial);
  const [editing, setEditing] = useState<string | null>(null); // branchId
  const [form, setForm] = useState({ openTime: "09:00", closeTime: "21:00", closedDays: [] as number[] });
  const [msg, setMsg] = useState<Result>({});
  const [pending, startTransition] = useTransition();

  function openEdit(branchId: string) {
    const existing = hours.find((h) => h.branchId === branchId);
    setEditing(branchId);
    setForm({
      openTime: existing ? minToTime(existing.openMinute) : "09:00",
      closeTime: existing ? minToTime(existing.closeMinute) : "21:00",
      closedDays: existing ? [...existing.closedWeekdays] : [],
    });
    setMsg({});
  }

  function toggleDay(d: number) {
    setForm((p) => ({
      ...p,
      closedDays: p.closedDays.includes(d) ? p.closedDays.filter((x) => x !== d) : [...p.closedDays, d],
    }));
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("tenantId", tenantId);
    fd.set("op", "hours.save");
    fd.set("branchId", editing!);
    fd.set("openMinute", String(timeToMin(form.openTime)));
    fd.set("closeMinute", String(timeToMin(form.closeTime)));
    fd.set("closedWeekdays", form.closedDays.join(","));
    startTransition(async () => {
      const res = await operate({}, fd);
      setMsg(res);
      if (res.success) {
        setHours((prev) => {
          const exists = prev.find((h) => h.branchId === editing);
          if (exists) {
            return prev.map((h) =>
              h.branchId === editing
                ? { ...h, openMinute: timeToMin(form.openTime), closeMinute: timeToMin(form.closeTime), closedWeekdays: form.closedDays }
                : h,
            );
          }
          return [
            ...prev,
            {
              id: `tmp-${Date.now()}`,
              branchId: editing!,
              openMinute: timeToMin(form.openTime),
              closeMinute: timeToMin(form.closeTime),
              closedWeekdays: form.closedDays,
            },
          ];
        });
        setEditing(null);
      }
    });
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Business hours</h2>
        <p style={{ marginTop: 2, color: "var(--muted)", fontSize: 13 }}>Configure opening and closing times per branch.</p>
      </div>
      <div className="panel-body">
        {msg.error && <p role="alert" className="notice error" style={{ marginBottom: 12 }}>{msg.error}</p>}
        {msg.success && <p className="notice success" style={{ marginBottom: 12 }}>{msg.success}</p>}

        {editing !== null && (
          <form onSubmit={handleSave} style={{ marginBottom: 20, background: "var(--soft)", borderRadius: 10, padding: "16px" }}>
            <p style={{ fontWeight: 600, fontSize: 14, marginBottom: 12 }}>
              {branches.find((b) => b.id === editing)?.name ?? "Branch"} — Hours
            </p>
            <div className="grid-form" style={{ gap: 10 }}>
              <label className="field">
                Opens at
                <input type="time" value={form.openTime} onChange={(e) => setForm((p) => ({ ...p, openTime: e.target.value }))} required />
              </label>
              <label className="field">
                Closes at
                <input type="time" value={form.closeTime} onChange={(e) => setForm((p) => ({ ...p, closeTime: e.target.value }))} required />
              </label>
            </div>
            <div style={{ marginTop: 12 }}>
              <p style={{ fontSize: 13, fontWeight: 500, marginBottom: 6 }}>Closed on</p>
              <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                {DAYS.map((d, i) => (
                  <button
                    key={i}
                    type="button"
                    onClick={() => toggleDay(i)}
                    style={{
                      padding: "4px 10px",
                      borderRadius: 6,
                      border: "1px solid var(--control-line)",
                      background: form.closedDays.includes(i) ? "var(--brand)" : "var(--control-bg)",
                      color: form.closedDays.includes(i) ? "#fff" : "var(--text)",
                      fontSize: 12,
                      cursor: "pointer",
                    }}
                  >
                    {d}
                  </button>
                ))}
              </div>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
              <button className="primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
              <button type="button" className="ghost" onClick={() => setEditing(null)}>Cancel</button>
            </div>
          </form>
        )}

        <div className="table-wrap">
          <table>
            <thead>
              <tr>
                <th>Branch</th>
                <th>Opens</th>
                <th>Closes</th>
                <th>Closed days</th>
                <th></th>
              </tr>
            </thead>
            <tbody>
              {branches.map((b) => {
                const h = hours.find((x) => x.branchId === b.id);
                return (
                  <tr key={b.id}>
                    <td>{b.name}</td>
                    <td>{h ? displayTime(h.openMinute) : <span style={{ color: "var(--muted)" }}>—</span>}</td>
                    <td>{h ? displayTime(h.closeMinute) : <span style={{ color: "var(--muted)" }}>—</span>}</td>
                    <td style={{ color: "var(--muted)", fontSize: 12 }}>
                      {h && h.closedWeekdays.length > 0 ? h.closedWeekdays.map((d) => DAYS[d]).join(", ") : "None"}
                    </td>
                    <td>
                      <button type="button" className="ghost" style={{ padding: "2px 10px", fontSize: 12 }} onClick={() => openEdit(b.id)}>
                        {h ? "Edit" : "Set hours"}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    </section>
  );
}

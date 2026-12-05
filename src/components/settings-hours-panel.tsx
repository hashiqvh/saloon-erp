"use client";
import { useState, useTransition } from "react";
import type { Result } from "@/app/auth-actions";
import type { operate } from "@/app/operations-actions";

type Op = typeof operate;

interface SalonHours { id: string; branchId: string; openMinute: number; closeMinute: number; closedWeekdays: number[]; }
interface Branch { id: string; name: string; }

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
const minToTime = (min: number) => `${String(Math.floor(min / 60)).padStart(2, "0")}:${String(min % 60).padStart(2, "0")}`;
const timeToMin = (t: string) => { const [h, m] = t.split(":").map(Number); return (h || 0) * 60 + (m || 0); };
function displayTime(min: number) {
  const hh = Math.floor(min / 60), mm = min % 60;
  return `${hh % 12 || 12}:${String(mm).padStart(2, "0")} ${hh < 12 ? "AM" : "PM"}`;
}

export function HoursPanel({
  tenantId, branches, hours: initial, operate, defaultBranchId,
}: {
  tenantId: string; branches: Branch[]; hours: SalonHours[]; operate: Op; defaultBranchId: string;
}) {
  const [hours, setHours] = useState<SalonHours[]>(initial);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({ openTime: "09:00", closeTime: "21:00", closedDays: [] as number[] });
  const [msg, setMsg] = useState<Result>({});
  const [pending, startTransition] = useTransition();

  function openEdit(branchId: string) {
    const existing = hours.find(h => h.branchId === branchId);
    setEditing(branchId);
    setForm({ openTime: existing ? minToTime(existing.openMinute) : "09:00", closeTime: existing ? minToTime(existing.closeMinute) : "21:00", closedDays: existing ? [...existing.closedWeekdays] : [] });
    setMsg({});
  }

  function toggleDay(d: number) {
    setForm(p => ({ ...p, closedDays: p.closedDays.includes(d) ? p.closedDays.filter(x => x !== d) : [...p.closedDays, d] }));
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("tenantId", tenantId); fd.set("op", "hours.save"); fd.set("branchId", editing!);
    fd.set("openMinute", String(timeToMin(form.openTime))); fd.set("closeMinute", String(timeToMin(form.closeTime)));
    fd.set("closedWeekdays", form.closedDays.join(","));
    startTransition(async () => {
      const res = await operate({}, fd);
      setMsg(res);
      if (res.success) {
        setHours(prev => {
          const exists = prev.find(h => h.branchId === editing);
          const updated = { id: exists?.id ?? `tmp-${Date.now()}`, branchId: editing!, openMinute: timeToMin(form.openTime), closeMinute: timeToMin(form.closeTime), closedWeekdays: form.closedDays };
          return exists ? prev.map(h => h.branchId === editing ? updated : h) : [...prev, updated];
        });
        setEditing(null);
      }
    });
  }

  return (
    <div>
      <div className="fr-page-head">
        <div>
          <h2 className="fr-page-head-title">Business hours</h2>
          <p className="fr-page-head-sub">Configure opening and closing times per branch</p>
        </div>
      </div>

      {msg.error && <div className="fr-alert fr-alert--error">{msg.error}</div>}
      {msg.success && <div className="fr-alert fr-alert--success">{msg.success}</div>}

      {/* Per-branch rows */}
      <div style={{ border: "1px solid var(--outline-gray-2, var(--line))", borderRadius: 10, overflow: "hidden" }}>
        {branches.map((b, i) => {
          const h = hours.find(x => x.branchId === b.id);
          return (
            <div key={b.id}>
              <div className="fr-list-row" style={{ borderBottom: i < branches.length - 1 || editing === b.id ? "1px solid var(--outline-gray-1, var(--line))" : "none" }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="fr-list-name">{b.name}</div>
                  {h ? (
                    <div className="fr-list-meta">
                      {displayTime(h.openMinute)} – {displayTime(h.closeMinute)}
                      {h.closedWeekdays.length > 0 && ` · Closed: ${h.closedWeekdays.map(d => DAYS[d]).join(", ")}`}
                    </div>
                  ) : (
                    <div className="fr-list-meta" style={{ color: "var(--ink-gray-4)" }}>Not configured</div>
                  )}
                </div>
                <button className="fr-btn fr-btn--secondary fr-btn--small" type="button" onClick={() => editing === b.id ? setEditing(null) : openEdit(b.id)}>
                  {editing === b.id ? "Cancel" : h ? "Edit" : "Set hours"}
                </button>
              </div>

              {editing === b.id && (
                <div style={{ padding: "16px", background: "var(--surface-gray-1, #f6f7f9)", borderTop: "1px solid var(--outline-gray-1, var(--line))" }}>
                  <form onSubmit={handleSave}>
                    <div className="fr-row" style={{ marginBottom: 16 }}>
                      <div className="fr-field">
                        <label className="fr-label fr-label--req">Opens at</label>
                        <input className="fr-control" type="time" value={form.openTime} onChange={e => setForm(p => ({ ...p, openTime: e.target.value }))} required />
                      </div>
                      <div className="fr-field">
                        <label className="fr-label fr-label--req">Closes at</label>
                        <input className="fr-control" type="time" value={form.closeTime} onChange={e => setForm(p => ({ ...p, closeTime: e.target.value }))} required />
                      </div>
                    </div>
                    <div style={{ marginBottom: 16 }}>
                      <p className="fr-label" style={{ marginBottom: 8 }}>Closed on</p>
                      <div className="fr-day-row">
                        {DAYS.map((d, i) => (
                          <button key={i} type="button" onClick={() => toggleDay(i)} className={`fr-day-pill${form.closedDays.includes(i) ? " fr-day-pill--closed" : ""}`}>{d}</button>
                        ))}
                      </div>
                      <p className="fr-helper" style={{ marginTop: 6 }}>Click days when the branch is closed.</p>
                    </div>
                    <div className="fr-actions" style={{ marginTop: 0, paddingTop: 12, borderTop: "1px solid var(--outline-gray-2, var(--line))" }}>
                      <button className="fr-btn fr-btn--primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Save hours"}</button>
                      <button className="fr-btn fr-btn--secondary" type="button" onClick={() => setEditing(null)}>Cancel</button>
                    </div>
                  </form>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

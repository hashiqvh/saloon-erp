"use client";
import { useState, useTransition } from "react";
import type { Result } from "@/app/auth-actions";
import type { operate } from "@/app/operations-actions";

type Op = typeof operate;

interface Service {
  id: string;
  name: string;
  arabicName: string;
  category: string;
  serviceFee: string | number | { toString(): string };
  durationMinutes: number;
  active: boolean;
  publicVisible: boolean;
}

function fmt(fee: Service["serviceFee"]) {
  return Number(fee.toString()).toLocaleString("en-IN");
}

function EditIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
      <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
    </svg>
  );
}
function TrashIcon() {
  return (
    <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
    </svg>
  );
}

export function ServicesPanel({
  tenantId,
  services: initial,
  operate,
}: {
  tenantId: string;
  services: Service[];
  operate: Op;
}) {
  const [services, setServices] = useState<Service[]>(initial);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", arabicName: "", category: "", serviceFee: "", durationMinutes: "60" });
  const [msg, setMsg] = useState<Result>({});
  const [pending, startTransition] = useTransition();

  function openNew() {
    setEditing("new");
    setForm({ name: "", arabicName: "", category: "", serviceFee: "", durationMinutes: "60" });
    setMsg({});
  }
  function openEdit(s: Service) {
    setEditing(s.id);
    setForm({ name: s.name, arabicName: s.arabicName, category: s.category, serviceFee: s.serviceFee.toString(), durationMinutes: String(s.durationMinutes) });
    setMsg({});
  }
  function cancel() { setEditing(null); setMsg({}); }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("tenantId", tenantId);
    fd.set("name", form.name);
    fd.set("arabicName", form.arabicName);
    fd.set("category", form.category);
    fd.set("serviceFee", form.serviceFee || "0");
    fd.set("durationMinutes", form.durationMinutes || "60");
    fd.set("op", editing === "new" ? "service.create" : "service.update");
    if (editing !== "new") fd.set("serviceId", editing!);
    startTransition(async () => {
      const res = await operate({}, fd);
      setMsg(res);
      if (res.success) {
        if (editing === "new") {
          setServices(prev => [...prev, { id: `tmp-${Date.now()}`, ...form, serviceFee: form.serviceFee || "0", durationMinutes: Number(form.durationMinutes) || 60, active: true, publicVisible: true }]);
        } else {
          setServices(prev => prev.map(s => s.id === editing ? { ...s, ...form, durationMinutes: Number(form.durationMinutes) } : s));
        }
        setEditing(null);
      }
    });
  }

  function handleDeactivate(svc: Service) {
    const fd = new FormData();
    fd.set("tenantId", tenantId); fd.set("op", "service.deactivate"); fd.set("serviceId", svc.id);
    startTransition(async () => {
      const res = await operate({}, fd);
      if (res.success) setServices(prev => prev.map(s => s.id === svc.id ? { ...s, active: false } : s));
      else setMsg(res);
    });
  }

  function handleTogglePublic(svc: Service) {
    const fd = new FormData();
    fd.set("tenantId", tenantId); fd.set("op", "service.togglePublic"); fd.set("serviceId", svc.id);
    startTransition(async () => {
      const res = await operate({}, fd);
      if (res.success) setServices(prev => prev.map(s => s.id === svc.id ? { ...s, publicVisible: !s.publicVisible } : s));
      else setMsg(res);
    });
  }

  const active = services.filter(s => s.active);
  const inactive = services.filter(s => !s.active);

  return (
    <div>
      <div className="fr-page-head">
        <div>
          <h2 className="fr-page-head-title">Services</h2>
          <p className="fr-page-head-sub">Manage your treatment catalogue</p>
        </div>
        <div className="fr-page-actions">
          {editing === null && (
            <button className="fr-btn fr-btn--primary" type="button" onClick={openNew}>
              + Add service
            </button>
          )}
        </div>
      </div>

      {msg.error && <div className="fr-alert fr-alert--error">{msg.error}</div>}
      {msg.success && <div className="fr-alert fr-alert--success">{msg.success}</div>}

      {/* Inline add / edit form */}
      {editing !== null && (
        <div className="fr-inline-form">
          <p className="fr-inline-form-title">{editing === "new" ? "New service" : "Edit service"}</p>
          <form onSubmit={handleSave}>
            <div className="fr-section">
              <div className="fr-row">
                <div className="fr-field">
                  <label className="fr-label fr-label--req">Service name</label>
                  <input className="fr-control" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Haircut" required />
                </div>
                <div className="fr-field">
                  <label className="fr-label">Name (secondary language)</label>
                  <input className="fr-control" value={form.arabicName} onChange={e => setForm(p => ({ ...p, arabicName: e.target.value }))} placeholder="Arabic / other" />
                </div>
                <div className="fr-field">
                  <label className="fr-label fr-label--req">Category</label>
                  <input className="fr-control" value={form.category} onChange={e => setForm(p => ({ ...p, category: e.target.value }))} placeholder="e.g. Hair" required />
                </div>
                <div className="fr-field">
                  <label className="fr-label fr-label--req">Price (₹)</label>
                  <input className="fr-control" type="number" min="0" step="0.01" value={form.serviceFee} onChange={e => setForm(p => ({ ...p, serviceFee: e.target.value }))} placeholder="0" required />
                </div>
                <div className="fr-field">
                  <label className="fr-label fr-label--req">Duration (minutes)</label>
                  <input className="fr-control" type="number" min="5" max="480" value={form.durationMinutes} onChange={e => setForm(p => ({ ...p, durationMinutes: e.target.value }))} required />
                </div>
              </div>
            </div>
            <div className="fr-actions">
              <button className="fr-btn fr-btn--primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
              <button className="fr-btn fr-btn--secondary" type="button" onClick={cancel}>Cancel</button>
            </div>
          </form>
        </div>
      )}

      {/* Active service list */}
      {active.length > 0 ? (
        <div style={{ border: "1px solid var(--outline-gray-2, var(--line))", borderRadius: 10, overflow: "hidden", marginBottom: 16 }}>
          {active.map(s => (
            <div key={s.id}>
              <div className="fr-list-row">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="fr-list-name">{s.name}</div>
                  <div className="fr-list-meta">{s.category} · {s.durationMinutes} min · ₹{fmt(s.serviceFee)}</div>
                </div>
                <button
                  type="button"
                  className={`fr-vis-pill ${s.publicVisible ? "fr-vis-pill--on" : "fr-vis-pill--off"}`}
                  onClick={() => handleTogglePublic(s)}
                  disabled={pending}
                  title={s.publicVisible ? "Visible on public app" : "Hidden from public app"}
                >
                  {s.publicVisible ? "Public" : "Hidden"}
                </button>
                <div className="fr-list-actions">
                  <button className="fr-btn fr-btn--secondary fr-btn--small" type="button" onClick={() => openEdit(s)} title="Edit">
                    <EditIcon /> Edit
                  </button>
                  <button className="fr-btn fr-btn--danger fr-btn--small" type="button" onClick={() => handleDeactivate(s)} disabled={pending} title="Deactivate">
                    <TrashIcon />
                  </button>
                </div>
              </div>
              {editing === s.id && (
                <div style={{ padding: "0 12px 12px" }}>
                  {/* already rendered above */}
                </div>
              )}
            </div>
          ))}
        </div>
      ) : editing === null ? (
        <div className="fr-empty">
          <div className="fr-empty-icon">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
              <rect x="2" y="7" width="20" height="14" rx="2"/><path d="M16 7V5a2 2 0 0 0-4 0v2"/><path d="M8 7V5a2 2 0 0 0-4 0v2"/>
            </svg>
          </div>
          No services yet. Click <strong>+ Add service</strong> to get started.
        </div>
      ) : null}

      {inactive.length > 0 && (
        <details style={{ marginTop: 8 }}>
          <summary style={{ fontSize: 12, color: "var(--ink-gray-5, var(--muted))", listStyle: "none", display: "flex", alignItems: "center", gap: 6, padding: "6px 0" }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
            {inactive.length} deactivated
          </summary>
          <div style={{ opacity: 0.5, border: "1px solid var(--outline-gray-1, var(--line))", borderRadius: 8, overflow: "hidden", marginTop: 6 }}>
            {inactive.map(s => (
              <div className="fr-list-row" key={s.id}>
                <div className="fr-list-name" style={{ flex: 1 }}>{s.name}</div>
                <div className="fr-list-meta">{s.category} · ₹{fmt(s.serviceFee)}</div>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

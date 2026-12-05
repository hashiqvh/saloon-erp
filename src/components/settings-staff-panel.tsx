"use client";
import { useState, useTransition } from "react";
import type { Result } from "@/app/auth-actions";
import type { operate } from "@/app/operations-actions";

type Op = typeof operate;

interface Employee {
  id: string;
  name: string;
  jobTitle: string;
  branchId: string;
  phone: string;
  email: string;
  active: boolean;
}
interface Branch { id: string; name: string; }

function EditIcon() {
  return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>;
}
function TrashIcon() {
  return <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/></svg>;
}

export function StaffPanel({
  tenantId,
  employees: initial,
  branches,
  operate,
  defaultBranchId,
}: {
  tenantId: string;
  employees: Employee[];
  branches: Branch[];
  operate: Op;
  defaultBranchId: string;
}) {
  const [employees, setEmployees] = useState<Employee[]>(initial);
  const [editing, setEditing] = useState<string | null>(null);
  const [form, setForm] = useState({ name: "", jobTitle: "", branchId: defaultBranchId, phone: "", email: "" });
  const [msg, setMsg] = useState<Result>({});
  const [pending, startTransition] = useTransition();

  function openNew() { setEditing("new"); setForm({ name: "", jobTitle: "", branchId: defaultBranchId, phone: "", email: "" }); setMsg({}); }
  function openEdit(e: Employee) { setEditing(e.id); setForm({ name: e.name, jobTitle: e.jobTitle, branchId: e.branchId, phone: e.phone, email: e.email }); setMsg({}); }
  function cancel() { setEditing(null); setMsg({}); }

  function handleSave(evt: React.FormEvent) {
    evt.preventDefault();
    const fd = new FormData();
    fd.set("tenantId", tenantId); fd.set("name", form.name); fd.set("jobTitle", form.jobTitle);
    fd.set("branchId", form.branchId); fd.set("phone", form.phone); fd.set("email", form.email);
    fd.set("op", editing === "new" ? "employee.create" : "employee.update");
    if (editing !== "new") fd.set("employeeId", editing!);
    startTransition(async () => {
      const res = await operate({}, fd);
      setMsg(res);
      if (res.success) {
        if (editing === "new") setEmployees(prev => [...prev, { id: `tmp-${Date.now()}`, ...form, active: true }]);
        else setEmployees(prev => prev.map(e => e.id === editing ? { ...e, ...form } : e));
        setEditing(null);
      }
    });
  }

  function handleDeactivate(emp: Employee) {
    const fd = new FormData();
    fd.set("tenantId", tenantId); fd.set("op", "employee.deactivate"); fd.set("employeeId", emp.id);
    startTransition(async () => {
      const res = await operate({}, fd);
      if (res.success) setEmployees(prev => prev.map(e => e.id === emp.id ? { ...e, active: false } : e));
      else setMsg(res);
    });
  }

  const active = employees.filter(e => e.active);
  const inactive = employees.filter(e => !e.active);

  return (
    <div>
      <div className="fr-page-head">
        <div>
          <h2 className="fr-page-head-title">Staff management</h2>
          <p className="fr-page-head-sub">Add and manage your team members</p>
        </div>
        <div className="fr-page-actions">
          {editing === null && <button className="fr-btn fr-btn--primary" type="button" onClick={openNew}>+ Add staff</button>}
        </div>
      </div>

      {msg.error && <div className="fr-alert fr-alert--error">{msg.error}</div>}
      {msg.success && <div className="fr-alert fr-alert--success">{msg.success}</div>}

      {editing !== null && (
        <div className="fr-inline-form">
          <p className="fr-inline-form-title">{editing === "new" ? "New staff member" : "Edit staff member"}</p>
          <form onSubmit={handleSave}>
            <div className="fr-section">
              <div className="fr-row">
                <div className="fr-field">
                  <label className="fr-label fr-label--req">Full name</label>
                  <input className="fr-control" value={form.name} onChange={e => setForm(p => ({ ...p, name: e.target.value }))} placeholder="e.g. Priya Nair" required />
                </div>
                <div className="fr-field">
                  <label className="fr-label fr-label--req">Job title</label>
                  <input className="fr-control" value={form.jobTitle} onChange={e => setForm(p => ({ ...p, jobTitle: e.target.value }))} placeholder="e.g. Senior Stylist" required />
                </div>
                {branches.length > 1 && (
                  <div className="fr-field">
                    <label className="fr-label fr-label--req">Branch</label>
                    <select className="fr-control" value={form.branchId} onChange={e => setForm(p => ({ ...p, branchId: e.target.value }))}>
                      {branches.map(b => <option key={b.id} value={b.id}>{b.name}</option>)}
                    </select>
                  </div>
                )}
                <div className="fr-field">
                  <label className="fr-label">Phone</label>
                  <input className="fr-control" type="tel" value={form.phone} onChange={e => setForm(p => ({ ...p, phone: e.target.value }))} placeholder="+91 98765 43210" />
                </div>
                <div className="fr-field">
                  <label className="fr-label">Email</label>
                  <input className="fr-control" type="email" value={form.email} onChange={e => setForm(p => ({ ...p, email: e.target.value }))} placeholder="staff@example.com" />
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

      {active.length > 0 ? (
        <div style={{ border: "1px solid var(--outline-gray-2, var(--line))", borderRadius: 10, overflow: "hidden", marginBottom: 16 }}>
          {active.map(e => (
            <div className="fr-list-row" key={e.id}>
              <div style={{ flex: 1, minWidth: 0 }}>
                <div className="fr-list-name">{e.name}</div>
                <div className="fr-list-meta">
                  {e.jobTitle}
                  {branches.length > 1 && ` · ${branches.find(b => b.id === e.branchId)?.name ?? ""}`}
                  {e.phone && ` · ${e.phone}`}
                </div>
              </div>
              <div className="fr-list-actions">
                <button className="fr-btn fr-btn--secondary fr-btn--small" type="button" onClick={() => openEdit(e)}><EditIcon /> Edit</button>
                <button className="fr-btn fr-btn--danger fr-btn--small" type="button" onClick={() => handleDeactivate(e)} disabled={pending}><TrashIcon /></button>
              </div>
            </div>
          ))}
        </div>
      ) : editing === null ? (
        <div className="fr-empty">
          <div className="fr-empty-icon">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true"><circle cx="12" cy="8" r="4"/><path d="M4 20c0-4 3.6-7 8-7s8 3 8 7"/></svg>
          </div>
          No staff yet. Click <strong>+ Add staff</strong> to get started.
        </div>
      ) : null}

      {inactive.length > 0 && (
        <details>
          <summary style={{ fontSize: 12, color: "var(--ink-gray-5, var(--muted))", listStyle: "none", display: "flex", alignItems: "center", gap: 6, padding: "6px 0" }}>
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path d="M6 9l6 6 6-6"/></svg>
            {inactive.length} removed member{inactive.length > 1 ? "s" : ""}
          </summary>
          <div style={{ opacity: 0.5, border: "1px solid var(--outline-gray-1)", borderRadius: 8, overflow: "hidden", marginTop: 6 }}>
            {inactive.map(e => (
              <div className="fr-list-row" key={e.id}>
                <div className="fr-list-name" style={{ flex: 1 }}>{e.name}</div>
                <div className="fr-list-meta">{e.jobTitle}</div>
              </div>
            ))}
          </div>
        </details>
      )}
    </div>
  );
}

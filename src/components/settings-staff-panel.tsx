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

interface Branch {
  id: string;
  name: string;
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
  const [editing, setEditing] = useState<string | null>(null); // employeeId or "new"
  const [form, setForm] = useState({ name: "", jobTitle: "", branchId: defaultBranchId, phone: "", email: "" });
  const [msg, setMsg] = useState<Result>({});
  const [pending, startTransition] = useTransition();

  function openNew() {
    setEditing("new");
    setForm({ name: "", jobTitle: "", branchId: defaultBranchId, phone: "", email: "" });
    setMsg({});
  }

  function openEdit(e: Employee) {
    setEditing(e.id);
    setForm({ name: e.name, jobTitle: e.jobTitle, branchId: e.branchId, phone: e.phone, email: e.email });
    setMsg({});
  }

  function cancel() {
    setEditing(null);
    setMsg({});
  }

  function handleSave(evt: React.FormEvent) {
    evt.preventDefault();
    const fd = new FormData();
    fd.set("tenantId", tenantId);
    fd.set("name", form.name);
    fd.set("jobTitle", form.jobTitle);
    fd.set("branchId", form.branchId);
    fd.set("phone", form.phone);
    fd.set("email", form.email);
    if (editing === "new") {
      fd.set("op", "employee.create");
    } else {
      fd.set("op", "employee.update");
      fd.set("employeeId", editing!);
    }
    startTransition(async () => {
      const res = await operate({}, fd);
      setMsg(res);
      if (res.success) {
        if (editing === "new") {
          setEmployees((prev) => [
            ...prev,
            {
              id: `tmp-${Date.now()}`,
              name: form.name,
              jobTitle: form.jobTitle,
              branchId: form.branchId,
              phone: form.phone,
              email: form.email,
              active: true,
            },
          ]);
        } else {
          setEmployees((prev) =>
            prev.map((e) =>
              e.id === editing
                ? { ...e, name: form.name, jobTitle: form.jobTitle, branchId: form.branchId, phone: form.phone, email: form.email }
                : e,
            ),
          );
        }
        setEditing(null);
      }
    });
  }

  function handleDeactivate(emp: Employee) {
    const fd = new FormData();
    fd.set("tenantId", tenantId);
    fd.set("op", "employee.deactivate");
    fd.set("employeeId", emp.id);
    startTransition(async () => {
      const res = await operate({}, fd);
      if (res.success) {
        setEmployees((prev) => prev.map((e) => e.id === emp.id ? { ...e, active: false } : e));
      } else {
        setMsg(res);
      }
    });
  }

  const active = employees.filter((e) => e.active);
  const inactive = employees.filter((e) => !e.active);

  return (
    <section className="panel">
      <div className="panel-head" style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
        <div>
          <h2>Staff management</h2>
          <p style={{ marginTop: 2, color: "var(--muted)", fontSize: 13 }}>Add and manage team members.</p>
        </div>
        {editing === null && (
          <button className="primary" style={{ marginTop: 2 }} onClick={openNew} type="button">
            + Add staff
          </button>
        )}
      </div>
      <div className="panel-body">
        {msg.error && <p role="alert" className="notice error" style={{ marginBottom: 12 }}>{msg.error}</p>}
        {msg.success && <p className="notice success" style={{ marginBottom: 12 }}>{msg.success}</p>}

        {editing !== null && (
          <form onSubmit={handleSave} style={{ marginBottom: 20, background: "var(--soft)", borderRadius: 10, padding: "16px" }}>
            <p style={{ fontWeight: 600, fontSize: 14, marginBottom: 12 }}>{editing === "new" ? "New staff member" : "Edit staff member"}</p>
            <div className="grid-form" style={{ gap: 10 }}>
              <label className="field">
                Full name
                <input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required />
              </label>
              <label className="field">
                Job title
                <input value={form.jobTitle} onChange={(e) => setForm((p) => ({ ...p, jobTitle: e.target.value }))} required />
              </label>
              {branches.length > 1 && (
                <label className="field">
                  Branch
                  <select value={form.branchId} onChange={(e) => setForm((p) => ({ ...p, branchId: e.target.value }))}>
                    {branches.map((b) => (
                      <option key={b.id} value={b.id}>{b.name}</option>
                    ))}
                  </select>
                </label>
              )}
              <label className="field">
                Phone
                <input type="tel" value={form.phone} onChange={(e) => setForm((p) => ({ ...p, phone: e.target.value }))} />
              </label>
              <label className="field">
                Email
                <input type="email" value={form.email} onChange={(e) => setForm((p) => ({ ...p, email: e.target.value }))} />
              </label>
            </div>
            <div style={{ display: "flex", gap: 8, marginTop: 14 }}>
              <button className="primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
              <button type="button" className="ghost" onClick={cancel}>Cancel</button>
            </div>
          </form>
        )}

        {active.length > 0 ? (
          <div className="table-wrap">
            <table>
              <thead>
                <tr>
                  <th>Name</th>
                  <th>Branch</th>
                  <th>Role</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {active.map((e) => (
                  <tr key={e.id}>
                    <td>{e.name}</td>
                    <td>{branches.find((b) => b.id === e.branchId)?.name ?? "—"}</td>
                    <td style={{ color: "var(--muted)" }}>{e.jobTitle}</td>
                    <td style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                      <button type="button" className="ghost" style={{ padding: "2px 10px", fontSize: 12 }} onClick={() => openEdit(e)}>Edit</button>
                      <button type="button" className="ghost" style={{ padding: "2px 10px", fontSize: 12, color: "var(--ink-red-5, #c0392b)" }} onClick={() => handleDeactivate(e)} disabled={pending}>Remove</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p style={{ color: "var(--muted)", fontSize: 13 }}>No active staff. Click &quot;+ Add staff&quot; to get started.</p>
        )}

        {inactive.length > 0 && (
          <details style={{ marginTop: 16 }}>
            <summary style={{ fontSize: 12, color: "var(--muted)", cursor: "pointer" }}>{inactive.length} deactivated member{inactive.length > 1 ? "s" : ""}</summary>
            <div className="table-wrap" style={{ marginTop: 8 }}>
              <table>
                <tbody>
                  {inactive.map((e) => (
                    <tr key={e.id} style={{ opacity: 0.5 }}>
                      <td>{e.name}</td>
                      <td>{branches.find((b) => b.id === e.branchId)?.name ?? "—"}</td>
                      <td style={{ color: "var(--muted)" }}>{e.jobTitle}</td>
                      <td></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </details>
        )}
      </div>
    </section>
  );
}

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
  const [editing, setEditing] = useState<string | null>(null); // serviceId or "new"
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
    setForm({
      name: s.name,
      arabicName: s.arabicName,
      category: s.category,
      serviceFee: s.serviceFee.toString(),
      durationMinutes: String(s.durationMinutes),
    });
    setMsg({});
  }

  function cancel() {
    setEditing(null);
    setMsg({});
  }

  function handleSave(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("tenantId", tenantId);
    fd.set("name", form.name);
    fd.set("arabicName", form.arabicName);
    fd.set("category", form.category);
    fd.set("serviceFee", form.serviceFee || "0");
    fd.set("durationMinutes", form.durationMinutes || "60");
    if (editing === "new") {
      fd.set("op", "service.create");
    } else {
      fd.set("op", "service.update");
      fd.set("serviceId", editing!);
    }
    startTransition(async () => {
      const res = await operate({}, fd);
      setMsg(res);
      if (res.success) {
        if (editing === "new") {
          setServices((prev) => [
            ...prev,
            {
              id: `tmp-${Date.now()}`,
              name: form.name,
              arabicName: form.arabicName,
              category: form.category,
              serviceFee: form.serviceFee || "0",
              durationMinutes: Number(form.durationMinutes) || 60,
              active: true,
              publicVisible: true,
            },
          ]);
        } else {
          setServices((prev) =>
            prev.map((s) =>
              s.id === editing
                ? { ...s, name: form.name, arabicName: form.arabicName, category: form.category, serviceFee: form.serviceFee, durationMinutes: Number(form.durationMinutes) }
                : s,
            ),
          );
        }
        setEditing(null);
      }
    });
  }

  function handleDeactivate(svc: Service) {
    const fd = new FormData();
    fd.set("tenantId", tenantId);
    fd.set("op", "service.deactivate");
    fd.set("serviceId", svc.id);
    startTransition(async () => {
      const res = await operate({}, fd);
      if (res.success) {
        setServices((prev) => prev.map((s) => s.id === svc.id ? { ...s, active: false } : s));
      } else {
        setMsg(res);
      }
    });
  }

  function handleTogglePublic(svc: Service) {
    const fd = new FormData();
    fd.set("tenantId", tenantId);
    fd.set("op", "service.togglePublic");
    fd.set("serviceId", svc.id);
    startTransition(async () => {
      const res = await operate({}, fd);
      if (res.success) {
        setServices((prev) => prev.map((s) => s.id === svc.id ? { ...s, publicVisible: !s.publicVisible } : s));
      } else {
        setMsg(res);
      }
    });
  }

  const active = services.filter((s) => s.active);
  const inactive = services.filter((s) => !s.active);

  return (
    <section className="panel">
      <div className="panel-head" style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between" }}>
        <div>
          <h2>Services</h2>
          <p style={{ marginTop: 2, color: "var(--muted)", fontSize: 13 }}>Manage your treatment catalogue.</p>
        </div>
        {editing === null && (
          <button className="primary" style={{ marginTop: 2 }} onClick={openNew} type="button">
            + Add service
          </button>
        )}
      </div>
      <div className="panel-body">
        {msg.error && <p role="alert" className="notice error" style={{ marginBottom: 12 }}>{msg.error}</p>}
        {msg.success && <p className="notice success" style={{ marginBottom: 12 }}>{msg.success}</p>}

        {editing !== null && (
          <form onSubmit={handleSave} style={{ marginBottom: 20, background: "var(--soft)", borderRadius: 10, padding: "16px" }}>
            <p style={{ fontWeight: 600, fontSize: 14, marginBottom: 12 }}>{editing === "new" ? "New service" : "Edit service"}</p>
            <div className="grid-form" style={{ gap: 10 }}>
              <label className="field">
                Name
                <input value={form.name} onChange={(e) => setForm((p) => ({ ...p, name: e.target.value }))} required />
              </label>
              <label className="field">
                Name (secondary language)
                <input value={form.arabicName} onChange={(e) => setForm((p) => ({ ...p, arabicName: e.target.value }))} />
              </label>
              <label className="field">
                Category
                <input value={form.category} onChange={(e) => setForm((p) => ({ ...p, category: e.target.value }))} required />
              </label>
              <label className="field">
                Price (₹)
                <input type="number" min="0" step="0.01" value={form.serviceFee} onChange={(e) => setForm((p) => ({ ...p, serviceFee: e.target.value }))} required />
              </label>
              <label className="field">
                Duration (minutes)
                <input type="number" min="5" max="480" value={form.durationMinutes} onChange={(e) => setForm((p) => ({ ...p, durationMinutes: e.target.value }))} required />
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
                  <th>Service</th>
                  <th>Category</th>
                  <th className="num">Price (₹)</th>
                  <th>Duration</th>
                  <th>Public</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {active.map((s) => (
                  <tr key={s.id}>
                    <td>{s.name}</td>
                    <td style={{ color: "var(--muted)" }}>{s.category}</td>
                    <td className="num">₹{fmt(s.serviceFee)}</td>
                    <td>{s.durationMinutes} min</td>
                    <td>
                      <button
                        type="button"
                        title={s.publicVisible ? "Visible on public app — click to hide" : "Hidden from public app — click to show"}
                        onClick={() => handleTogglePublic(s)}
                        disabled={pending}
                        style={{
                          padding: "2px 8px",
                          borderRadius: 6,
                          border: "1px solid var(--control-line)",
                          background: s.publicVisible ? "var(--brand)" : "var(--control-bg)",
                          color: s.publicVisible ? "#fff" : "var(--muted)",
                          fontSize: 11,
                          cursor: "pointer",
                        }}
                      >
                        {s.publicVisible ? "Visible" : "Hidden"}
                      </button>
                    </td>
                    <td style={{ display: "flex", gap: 6, justifyContent: "flex-end" }}>
                      <button type="button" className="ghost" style={{ padding: "2px 10px", fontSize: 12 }} onClick={() => openEdit(s)}>Edit</button>
                      <button type="button" className="ghost" style={{ padding: "2px 10px", fontSize: 12, color: "var(--ink-red-5, #c0392b)" }} onClick={() => handleDeactivate(s)} disabled={pending}>Deactivate</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : (
          <p style={{ color: "var(--muted)", fontSize: 13 }}>No active services. Click &quot;+ Add service&quot; to get started.</p>
        )}

        {inactive.length > 0 && (
          <details style={{ marginTop: 16 }}>
            <summary style={{ fontSize: 12, color: "var(--muted)", cursor: "pointer" }}>{inactive.length} deactivated service{inactive.length > 1 ? "s" : ""}</summary>
            <div className="table-wrap" style={{ marginTop: 8 }}>
              <table>
                <tbody>
                  {inactive.map((s) => (
                    <tr key={s.id} style={{ opacity: 0.5 }}>
                      <td>{s.name}</td>
                      <td style={{ color: "var(--muted)" }}>{s.category}</td>
                      <td className="num">₹{fmt(s.serviceFee)}</td>
                      <td>{s.durationMinutes} min</td>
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

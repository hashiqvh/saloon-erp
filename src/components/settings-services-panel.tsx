"use client";
import { useState, useTransition, useEffect } from "react";
import { createPortal } from "react-dom";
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

function TrashIcon() {
  return (
    <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
      <polyline points="3 6 5 6 21 6"/><path d="M19 6l-1 14a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2L5 6"/><path d="M10 11v6"/><path d="M14 11v6"/><path d="M9 6V4h6v2"/>
    </svg>
  );
}

function ServiceIcon({ category }: { category: string }) {
  const c = category.toLowerCase();
  if (c.includes("groom") || c.includes("beard"))
    return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="12" cy="5" r="3"/><path d="M6.5 8.11C5.21 9.07 4.5 10.47 4.5 12c0 3.31 3.36 6 7.5 6s7.5-2.69 7.5-6c0-1.53-.71-2.93-2-3.89"/><path d="M12 15v-3m-2.5 0h5"/></svg>;
  if (c.includes("colour") || c.includes("color"))
    return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 2C6.5 2 2 6.5 2 12s4.5 10 10 10c.926 0 1.648-.746 1.648-1.688 0-.437-.18-.835-.437-1.125-.29-.289-.438-.652-.438-1.125a1.64 1.64 0 0 1 1.668-1.668h1.996c3.051 0 5.555-2.503 5.555-5.554C21.965 6.012 17.461 2 12 2z"/><circle cx="6.5" cy="11.5" r="1.5"/><circle cx="8.5" cy="7.5" r="1.5"/><circle cx="15.5" cy="7.5" r="1.5"/><circle cx="17.5" cy="11.5" r="1.5"/></svg>;
  if (c.includes("wash") || c.includes("hair"))
    return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><path d="M12 2a7 7 0 0 0-7 7c0 2.38 1.19 4.47 3 5.74V17a1 1 0 0 0 1 1h6a1 1 0 0 0 1-1v-2.26A7 7 0 0 0 12 2z"/><path d="M9 17v1a3 3 0 0 0 6 0v-1"/></svg>;
  return <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true"><circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/><line x1="20" y1="4" x2="8.12" y2="15.88"/><line x1="14.47" y1="14.48" x2="20" y2="20"/><line x1="8.12" y1="8.12" x2="12" y2="12"/></svg>;
}

type FormState = {
  name: string;
  arabicName: string;
  category: string;
  serviceFee: string;
  durationMinutes: string;
};

const EMPTY_FORM: FormState = {
  name: "", arabicName: "", category: "", serviceFee: "", durationMinutes: "60",
};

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
  // dialog state: null = closed, "new" = add mode, serviceId = edit mode
  const [dialog, setDialog] = useState<string | null>(null);
  const [form, setForm] = useState<FormState>(EMPTY_FORM);
  const [msg, setMsg] = useState<Result>({});
  const [pending, startTransition] = useTransition();
  const [mounted, setMounted] = useState(false);
  useEffect(() => { setMounted(true); }, []);

  const isNew = dialog === "new";
  const isEdit = dialog !== null && dialog !== "new";
  const dialogOpen = dialog !== null;

  function openAdd() {
    setForm(EMPTY_FORM);
    setMsg({});
    setDialog("new");
  }

  function openEdit(s: Service) {
    setForm({
      name: s.name,
      arabicName: s.arabicName,
      category: s.category,
      serviceFee: s.serviceFee.toString(),
      durationMinutes: String(s.durationMinutes),
    });
    setMsg({});
    setDialog(s.id);
  }

  function closeDialog() {
    setDialog(null);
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
    fd.set("op", isNew ? "service.create" : "service.update");
    if (isEdit) fd.set("serviceId", dialog!);

    startTransition(async () => {
      const res = await operate({}, fd);
      setMsg(res);
      if (res.success) {
        if (isNew) {
          setServices(prev => [
            ...prev,
            {
              id: `tmp-${Date.now()}`,
              ...form,
              serviceFee: form.serviceFee || "0",
              durationMinutes: Number(form.durationMinutes) || 60,
              active: true,
              publicVisible: true,
            },
          ]);
        } else {
          setServices(prev =>
            prev.map(s =>
              s.id === dialog ? { ...s, ...form, durationMinutes: Number(form.durationMinutes) } : s,
            ),
          );
        }
        closeDialog();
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
        setServices(prev => prev.map(s => s.id === svc.id ? { ...s, active: false } : s));
        if (dialog === svc.id) closeDialog();
      } else {
        setMsg(res);
      }
    });
  }

  function handleTogglePublic(svc: Service, e: React.MouseEvent) {
    e.stopPropagation();
    const fd = new FormData();
    fd.set("tenantId", tenantId);
    fd.set("op", "service.togglePublic");
    fd.set("serviceId", svc.id);
    startTransition(async () => {
      const res = await operate({}, fd);
      if (res.success) setServices(prev => prev.map(s => s.id === svc.id ? { ...s, publicVisible: !s.publicVisible } : s));
    });
  }

  function field(id: string, label: string, required = false) {
    return (
      <div className="svc-dialog-field" key={id}>
        <label className="svc-dialog-label" htmlFor={`svc-${id}`}>
          {label}{required && <span className="svc-dialog-req" aria-hidden="true"> *</span>}
        </label>
        <input
          id={`svc-${id}`}
          className="svc-dialog-input"
          value={form[id as keyof FormState]}
          onChange={e => setForm(p => ({ ...p, [id]: e.target.value }))}
          required={required}
          autoComplete="off"
          type={id === "serviceFee" || id === "durationMinutes" ? "number" : "text"}
          min={id === "serviceFee" ? "0" : id === "durationMinutes" ? "5" : undefined}
          max={id === "durationMinutes" ? "480" : undefined}
          step={id === "serviceFee" ? "0.01" : undefined}
          placeholder={
            id === "name" ? "e.g. Haircut" :
            id === "arabicName" ? "Arabic / other" :
            id === "category" ? "e.g. Hair" :
            id === "serviceFee" ? "0" :
            id === "durationMinutes" ? "60" : ""
          }
        />
      </div>
    );
  }

  const active = services.filter(s => s.active);
  const inactive = services.filter(s => !s.active);

  return (
    <div className="svc-panel">
      {/* Mobile: "+ Add" portalled into back-bar right slot */}
      {mounted && (() => {
        const slot = document.getElementById("st-back-bar-right");
        return slot ? createPortal(
          <button className="st-back-bar-action" type="button" onClick={openAdd}>+ Add</button>,
          slot,
        ) : null;
      })()}

      {/* Count line + inline add trigger (mobile only) */}
      <div className="svc-subhead-row">
        <span className="svc-mobile-count">
          {active.length} service{active.length !== 1 ? "s" : ""}
        </span>
        <button className="svc-add-btn-inline" type="button" onClick={openAdd}>
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" aria-hidden="true"><line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/></svg>
          Add service
        </button>
      </div>

      {/* Desktop add button */}
      <div className="svc-panel-header">
        <button className="svc-add-btn" type="button" onClick={openAdd}>
          + Add service
        </button>
      </div>
      {/* Service list */}
      {active.length > 0 ? (
        <div className="svc-list svc-figma-list">
          {active.map(s => (
            <div key={s.id} className="svc-figma-card">
              <div className="svc-figma-card-top">
                <div className="svc-figma-icon-tile">
                  <ServiceIcon category={s.category} />
                </div>
                <div className="svc-figma-card-info">
                  <span className="svc-figma-name">{s.name}</span>
                  <span className="svc-figma-meta">
                    {s.category} · {s.durationMinutes} min · ₹{fmt(s.serviceFee)}
                  </span>
                </div>
                <button
                  type="button"
                  className={`svc-figma-public-badge${s.publicVisible ? "" : " svc-figma-public-badge--hidden"}`}
                  onClick={e => handleTogglePublic(s, e)}
                  disabled={pending}
                >
                  <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/>
                    <circle cx="12" cy="12" r="3"/>
                  </svg>
                  {s.publicVisible ? "Public" : "Hidden"}
                </button>
              </div>

              <div className="svc-figma-card-actions">
                <button
                  type="button"
                  className="svc-figma-edit-btn"
                  onClick={() => openEdit(s)}
                >
                  <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
                    <path d="M11 4H4a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-7"/>
                    <path d="M18.5 2.5a2.121 2.121 0 0 1 3 3L12 15l-4 1 1-4 9.5-9.5z"/>
                  </svg>
                  Edit
                </button>
                <button
                  type="button"
                  className="svc-figma-trash-btn"
                  onClick={() => handleDeactivate(s)}
                  disabled={pending}
                  aria-label={`Delete ${s.name}`}
                >
                  <TrashIcon />
                </button>
              </div>
            </div>
          ))}
        </div>
      ) : (
        <div className="fr-empty">
          <div className="fr-empty-icon">
            <svg width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.2" aria-hidden="true">
              <rect x="2" y="7" width="20" height="14" rx="2"/>
              <path d="M16 7V5a2 2 0 0 0-4 0v2"/><path d="M8 7V5a2 2 0 0 0-4 0v2"/>
            </svg>
          </div>
          No services yet. Tap <strong>+ Add service</strong> to get started.
        </div>
      )}

      {inactive.length > 0 && (
        <details className="svc-inactive">
          <summary className="svc-inactive-summary">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true">
              <path d="M6 9l6 6 6-6"/>
            </svg>
            {inactive.length} deactivated
          </summary>
          <div className="svc-list svc-list--dim">
            {inactive.map(s => (
              <div key={s.id} className="svc-row svc-row--first svc-row--last" style={{ opacity: 0.5 }}>
                <div className="svc-row-info">
                  <span className="svc-row-name">{s.name}</span>
                  <span className="svc-row-meta">{s.category} · {s.durationMinutes} min</span>
                </div>
                <span className="svc-row-price">₹{fmt(s.serviceFee)}</span>
              </div>
            ))}
          </div>
        </details>
      )}

      {/* ── Add / Edit dialog (bottom sheet) ── */}
      {dialogOpen && (
        <>
          <div className="pc-dialog-backdrop" onClick={closeDialog} />
          <div
            className="pc-dialog-sheet svc-dialog-sheet"
            role="dialog"
            aria-modal="true"
            aria-label={isNew ? "Add service" : "Edit service"}
          >
            <div className="pc-dialog-handle" />
            <h2 className="svc-dialog-title">
              {isNew ? "New service" : "Edit service"}
            </h2>

            <form onSubmit={handleSave} noValidate>
              <div className="svc-dialog-fields">
                {field("name",            "Service name",    true)}
                {field("arabicName",      "Secondary name"       )}
                {field("category",        "Category",        true)}
                {field("serviceFee",      "Price (₹)",       true)}
                {field("durationMinutes", "Duration (min)",  true)}
              </div>

              {msg.error && (
                <p className="svc-dialog-err" role="alert">{msg.error}</p>
              )}

              <div className="svc-dialog-actions">
                {isEdit && (
                  <button
                    type="button"
                    className="svc-dialog-deactivate"
                    onClick={() => handleDeactivate(services.find(s => s.id === dialog)!)}
                    disabled={pending}
                  >
                    <TrashIcon /> Remove
                  </button>
                )}
                <div className="svc-dialog-action-row">
                  <button
                    type="button"
                    className="pc-dialog-btn-cancel"
                    onClick={closeDialog}
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    className="pc-dialog-btn-confirm"
                    disabled={pending || !form.name.trim() || !form.category.trim()}
                  >
                    {pending ? "Saving…" : isNew ? "Add service" : "Save changes"}
                  </button>
                </div>
              </div>
            </form>
          </div>
        </>
      )}
    </div>
  );
}

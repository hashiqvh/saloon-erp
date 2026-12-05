"use client";
import { useState, useTransition } from "react";
import type { Result } from "@/app/auth-actions";
import type { operate } from "@/app/operations-actions";

type Op = typeof operate;

export function WhatsAppPanel({ tenantId, whatsapp: initial, operate }: { tenantId: string; whatsapp: string; operate: Op; }) {
  const [value, setValue] = useState(initial);
  const [msg, setMsg] = useState<Result>({});
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("tenantId", tenantId); fd.set("op", "whatsapp.save"); fd.set("whatsapp", value);
    startTransition(async () => { setMsg(await operate({}, fd)); });
  }

  return (
    <div>
      <div className="fr-page-head">
        <div>
          <h2 className="fr-page-head-title">WhatsApp</h2>
          <p className="fr-page-head-sub">Customer-facing WhatsApp contact number</p>
        </div>
      </div>

      {msg.error && <div className="fr-alert fr-alert--error">{msg.error}</div>}
      {msg.success && <div className="fr-alert fr-alert--success">{msg.success}</div>}

      <form onSubmit={handleSubmit}>
        <div className="fr-section">
          <div className="fr-row fr-row--single">
            <div className="fr-field">
              <label className="fr-label">WhatsApp number</label>
              <input
                className="fr-control"
                type="tel"
                value={value}
                onChange={e => setValue(e.target.value)}
                placeholder="+91 98765 43210"
                maxLength={30}
              />
              <p className="fr-helper">Include country code (e.g. +91). Leave blank to hide the button.</p>
            </div>
          </div>
        </div>
        <div className="fr-actions">
          <button className="fr-btn fr-btn--primary" type="submit" disabled={pending}>{pending ? "Saving…" : "Save"}</button>
        </div>
      </form>
    </div>
  );
}

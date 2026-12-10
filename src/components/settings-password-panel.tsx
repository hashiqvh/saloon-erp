"use client";
import { useState, useTransition } from "react";
import type { Result } from "@/app/auth-actions";
import type { operate } from "@/app/operations-actions";

type Op = typeof operate;

export function PasswordPanel({ tenantId, email, operate }: { tenantId: string; email: string; operate: Op; }) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState<Result>({});
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (next !== confirm) { setMsg({ error: "New passwords do not match." }); return; }
    if (next.length < 8) { setMsg({ error: "New password must be at least 8 characters." }); return; }
    const fd = new FormData();
    fd.set("tenantId", tenantId); fd.set("op", "account.changePassword"); fd.set("current", current); fd.set("next", next);
    startTransition(async () => {
      const res = await operate({}, fd);
      setMsg(res);
      if (res.success) { setCurrent(""); setNext(""); setConfirm(""); }
    });
  }

  return (
    <div>
      <div className="fr-page-head">
        <div>
          <h2 className="fr-page-head-title">Account &amp; security</h2>
          <p className="fr-page-head-sub">Signed in as <strong style={{ color: "var(--ink-gray-9, var(--text))" }}>{email}</strong></p>
        </div>
      </div>

      {msg.error && <div className="fr-alert fr-alert--error">{msg.error}</div>}
      {msg.success && <div className="fr-alert fr-alert--success">{msg.success}</div>}

      <div className="fr-section">
        <p className="fr-section-title">Change password</p>
        <form onSubmit={handleSubmit}>
          <div className="fr-row fr-row--single" style={{ maxWidth: "100%", width: "100%" }}>
            <div className="fr-field">
              <label className="fr-label fr-label--req">Current password</label>
              <input className="fr-control" type="password" value={current} onChange={e => setCurrent(e.target.value)} autoComplete="current-password" required />
            </div>
            <div className="fr-field">
              <label className="fr-label fr-label--req">New password</label>
              <input className="fr-control" type="password" value={next} onChange={e => setNext(e.target.value)} autoComplete="new-password" minLength={8} required />
              <p className="fr-helper">Minimum 8 characters.</p>
            </div>
            <div className="fr-field">
              <label className="fr-label fr-label--req">Confirm new password</label>
              <input className="fr-control" type="password" value={confirm} onChange={e => setConfirm(e.target.value)} autoComplete="new-password" minLength={8} required />
            </div>
          </div>
          <div className="fr-actions">
            <button className="fr-btn fr-btn--primary" type="submit" disabled={pending}>{pending ? "Updating…" : "Update password"}</button>
          </div>
        </form>
      </div>
    </div>
  );
}

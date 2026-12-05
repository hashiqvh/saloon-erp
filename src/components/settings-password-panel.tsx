"use client";
import { useState, useTransition } from "react";
import type { Result } from "@/app/auth-actions";
import type { operate } from "@/app/operations-actions";

type Op = typeof operate;

export function PasswordPanel({
  tenantId,
  email,
  operate,
}: {
  tenantId: string;
  email: string;
  operate: Op;
}) {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [msg, setMsg] = useState<Result>({});
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (next !== confirm) {
      setMsg({ error: "New passwords do not match." });
      return;
    }
    if (next.length < 8) {
      setMsg({ error: "New password must be at least 8 characters." });
      return;
    }
    const fd = new FormData();
    fd.set("tenantId", tenantId);
    fd.set("op", "account.changePassword");
    fd.set("current", current);
    fd.set("next", next);
    startTransition(async () => {
      const res = await operate({}, fd);
      setMsg(res);
      if (res.success) {
        setCurrent("");
        setNext("");
        setConfirm("");
      }
    });
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>Account &amp; security</h2>
        <p style={{ marginTop: 2, color: "var(--muted)", fontSize: 13 }}>
          Signed in as <strong style={{ color: "var(--text)" }}>{email}</strong>
        </p>
      </div>
      <div className="panel-body">
        <form onSubmit={handleSubmit} className="grid-form">
          {msg.error && <p role="alert" className="notice error" style={{ marginBottom: 12 }}>{msg.error}</p>}
          {msg.success && <p className="notice success" style={{ marginBottom: 12 }}>{msg.success}</p>}
          <p style={{ fontWeight: 600, fontSize: 14, marginBottom: 4 }}>Change password</p>
          <label className="field">
            Current password
            <input
              type="password"
              value={current}
              onChange={(e) => setCurrent(e.target.value)}
              autoComplete="current-password"
              required
            />
          </label>
          <label className="field">
            New password
            <input
              type="password"
              value={next}
              onChange={(e) => setNext(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
          </label>
          <label className="field">
            Confirm new password
            <input
              type="password"
              value={confirm}
              onChange={(e) => setConfirm(e.target.value)}
              autoComplete="new-password"
              minLength={8}
              required
            />
          </label>
          <button className="primary" type="submit" disabled={pending}>
            {pending ? "Updating…" : "Update password"}
          </button>
        </form>
      </div>
    </section>
  );
}

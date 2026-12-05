"use client";
import { useState, useTransition } from "react";
import type { Result } from "@/app/auth-actions";
import type { operate } from "@/app/operations-actions";

type Op = typeof operate;

export function WhatsAppPanel({
  tenantId,
  whatsapp: initial,
  operate,
}: {
  tenantId: string;
  whatsapp: string;
  operate: Op;
}) {
  const [value, setValue] = useState(initial);
  const [msg, setMsg] = useState<Result>({});
  const [pending, startTransition] = useTransition();

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const fd = new FormData();
    fd.set("tenantId", tenantId);
    fd.set("op", "whatsapp.save");
    fd.set("whatsapp", value);
    startTransition(async () => {
      const res = await operate({}, fd);
      setMsg(res);
    });
  }

  return (
    <section className="panel">
      <div className="panel-head">
        <h2>WhatsApp</h2>
        <p style={{ marginTop: 2, color: "var(--muted)", fontSize: 13 }}>
          WhatsApp number shown to customers on the WaitHere app.
        </p>
      </div>
      <div className="panel-body">
        <form onSubmit={handleSubmit} className="grid-form">
          {msg.error && <p role="alert" className="notice error" style={{ marginBottom: 12 }}>{msg.error}</p>}
          {msg.success && <p className="notice success" style={{ marginBottom: 12 }}>{msg.success}</p>}
          <label className="field">
            WhatsApp number
            <input
              type="tel"
              value={value}
              onChange={(e) => setValue(e.target.value)}
              placeholder="+91 98765 43210"
              maxLength={30}
            />
          </label>
          <p style={{ fontSize: 12, color: "var(--muted)" }}>
            Include country code (e.g. +91). Leave blank to hide.
          </p>
          <button className="primary" type="submit" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </button>
        </form>
      </div>
    </section>
  );
}

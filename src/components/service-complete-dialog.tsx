"use client";
import { useState, useActionState, startTransition, useEffect } from "react";
import { operate } from "@/app/operations-actions";
import type { Result } from "@/app/auth-actions";
import { useRouter } from "next/navigation";

function newRequestKey() {
  if (typeof self !== "undefined" && self.crypto?.randomUUID) {
    return self.crypto.randomUUID();
  }
  return `svc-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

export function ServiceCompleteDialog({
  tenantId,
  branchId,
  editable,
}: {
  tenantId: string;
  branchId: string;
  editable: boolean;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [state, action, pending] = useActionState(
    async (_: Result, f: FormData) => operate(_, f),
    {},
  );

  useEffect(() => {
    if (state.success) {
      router.refresh();
      setOpen(false);
      setAmount("");
    }
  }, [state, router]);

  function handleConfirm() {
    const data = new FormData();
    data.set("tenantId", tenantId);
    data.set("op", "queue.serviceComplete");
    data.set("branchId", branchId);
    data.set("amount", amount);
    data.set("requestKey", newRequestKey());
    startTransition(() => action(data));
  }

  return (
    <>
      <button
        type="button"
        className="pc-quick-btn"
        disabled={!editable}
        onClick={() => setOpen(true)}
        style={{ width: "100%" }}
      >
        <span className="pc-quick-btn-icon">✓</span>
        <span className="pc-quick-btn-label">Service complete</span>
        <span className="pc-quick-btn-sub">Record a payment</span>
      </button>

      {open && (
        <div className="wh-modal-backdrop" onClick={() => setOpen(false)}>
          <div className="wh-modal-card" role="dialog" aria-modal="true" aria-label="Service complete" onClick={(e) => e.stopPropagation()}>
            <div className="wh-modal-header">
              <h2 className="wh-modal-title">Service Complete</h2>
              <p className="wh-modal-subtitle">Enter the amount collected</p>
            </div>
            
            <div className="wh-modal-body">
              <div className="wh-field">
                <label className="wh-field-label">Amount (₹)</label>
                <input
                  type="number"
                  className="wh-input"
                  value={amount}
                  onChange={(e) => setAmount(e.target.value)}
                  placeholder="0"
                  min="0"
                  step="0.01"
                  autoFocus
                />
              </div>
              {state.error && (
                <p style={{ color: '#B91C1C', fontSize: 13, marginTop: 8 }} role="alert">{state.error}</p>
              )}
            </div>
            
            <div className="wh-modal-footer">
              <button type="button" className="wh-btn-secondary" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="wh-btn-primary"
                disabled={pending || !amount || Number(amount) < 0}
                onClick={handleConfirm}
              >
                {pending ? "Saving…" : "Confirm Payment"}
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

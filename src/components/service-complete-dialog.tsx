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
        <>
          <div className="pc-dialog-backdrop" onClick={() => setOpen(false)} />
          <div className="pc-dialog-sheet" role="dialog" aria-modal="true" aria-label="Service complete">
            <div className="pc-dialog-handle" />
            <h2 className="pc-dialog-title">Service Complete</h2>
            <p className="pc-dialog-subtitle">Enter the amount collected</p>
            <label className="pc-dialog-label">
              Amount (₹)
              <input
                type="number"
                className="pc-dialog-input"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0"
                min="0"
                step="0.01"
                autoFocus
              />
            </label>
            {state.error && (
              <p className="pc-dialog-error" role="alert">{state.error}</p>
            )}
            <div className="pc-dialog-actions">
              <button type="button" className="pc-dialog-btn-cancel" onClick={() => setOpen(false)}>
                Cancel
              </button>
              <button
                type="button"
                className="pc-dialog-btn-confirm"
                disabled={pending || !amount || Number(amount) < 0}
                onClick={handleConfirm}
              >
                {pending ? "Saving…" : "Confirm"}
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}

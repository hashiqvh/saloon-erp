"use client";
import { useState, useActionState, startTransition } from "react";
import { operate } from "@/app/operations-actions";
import type { Result } from "@/app/auth-actions";
import { randomUUID } from "node:crypto";

export function ServiceCompleteDialog({
  tenantId,
  branchId,
  editable,
}: {
  tenantId: string;
  branchId: string;
  editable: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [amount, setAmount] = useState("");
  const [state, action, pending] = useActionState(
    async (_: Result, f: FormData) => {
      const result = await operate(_, f);
      if (result.success) {
        setOpen(false);
        setAmount("");
      }
      return result;
    },
    {},
  );

  return (
    <>
      <button
        className="pc-quick-btn"
        onClick={() => setOpen(true)}
        disabled={!editable}
        type="button"
      >
        <span className="pc-quick-btn-icon">✓</span>
        <span className="pc-quick-btn-label">Service Complete</span>
        <span className="pc-quick-btn-sub">Record a payment</span>
      </button>

      {open && (
        <div className="dialog-overlay" role="dialog" aria-modal="true" aria-label="Record service completion">
          <div className="dialog">
            <h3>Service complete</h3>
            <p>Enter the amount collected from the customer.</p>
            <label className="field">
              Amount (₹)
              <input
                type="number"
                min="0"
                step="0.01"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                autoFocus
                required
              />
            </label>
            <div className="dialog-actions">
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!amount || Number(amount) < 0) return;
                  const data = new FormData();
                  data.set("tenantId", tenantId);
                  data.set("op", "queue.serviceComplete");
                  data.set("branchId", branchId);
                  data.set("requestKey", randomUUID());
                  data.set("amount", amount);
                  startTransition(() => action(data));
                }}
                action={action}
              >
                <button
                  type="submit"
                  className="primary"
                  disabled={pending || !amount || !editable}
                >
                  {pending ? "Recording…" : "Confirm"}
                </button>
              </form>
              <button className="secondary" onClick={() => setOpen(false)} disabled={pending}>
                Cancel
              </button>
            </div>
            {state.error && (
              <p role="alert" className="notice error">{state.error}</p>
            )}
          </div>
        </div>
      )}
    </>
  );
}

"use client";
import { useState, useActionState, startTransition, useEffect } from "react";
import { operate } from "@/app/operations-actions";
import type { Result } from "@/app/auth-actions";
import { useRouter } from "next/navigation";

export function BookingsAdjustDialog({
  tenantId,
  branchId,
  currentCount,
  onClose,
}: {
  tenantId: string;
  branchId: string;
  currentCount: number;
  onClose: () => void;
}) {
  const router = useRouter();
  const [adjustment, setAdjustment] = useState(-1);
  const [reason, setReason] = useState("");
  const [state, action, pending] = useActionState(
    async (_: Result, f: FormData) => operate(_, f),
    {},
  );

  useEffect(() => {
    if (state.success) {
      router.refresh();
      onClose();
    }
  }, [state, router, onClose]);

  const newCount = Math.max(0, currentCount + adjustment);
  const canConfirm =
    currentCount + adjustment >= 0 && adjustment < 0 && !pending;

  function handleConfirm() {
    const data = new FormData();
    data.set("tenantId", tenantId);
    data.set("op", "queue.adjust");
    data.set("branchId", branchId);
    data.set("adjustment", String(adjustment));
    data.set("reason", reason.trim() || "Manual correction");
    startTransition(() => action(data));
  }

  return (
    <>
      <div className="pc-dialog-backdrop" onClick={onClose} />
      <div
        className="pc-dialog-sheet"
        role="dialog"
        aria-modal="true"
        aria-label="Adjust bookings"
      >
        <div className="pc-dialog-handle" />
        <h2 className="pc-dialog-title">Adjust Bookings</h2>
        <p className="pc-dialog-subtitle">
          Currently waiting: <strong>{currentCount}</strong>
        </p>
        <div className="pc-dialog-stepper">
          <button
            type="button"
            className="pc-stepper-btn"
            onClick={() =>
              setAdjustment((v) =>
                Math.max(-currentCount, Math.min(-1, v - 1)),
              )
            }
            disabled={adjustment <= -currentCount || adjustment <= -20}
          >
            −
          </button>
          <span className="pc-stepper-value">{adjustment}</span>
          <button
            type="button"
            className="pc-stepper-btn"
            onClick={() => setAdjustment((v) => Math.min(-1, v + 1))}
            disabled={adjustment >= -1}
          >
            +
          </button>
        </div>
        <p className="pc-dialog-preview">
          Bookings count will be: <strong>{newCount}</strong>
        </p>
        <label className="pc-dialog-label">
          Reason (optional)
          <input
            type="text"
            className="pc-dialog-input"
            value={reason}
            onChange={(e) => setReason(e.target.value)}
            placeholder="e.g. Customer left, error correction…"
            maxLength={200}
          />
        </label>
        {state.error && (
          <p className="pc-dialog-error" role="alert">
            {state.error}
          </p>
        )}
        <div className="pc-dialog-actions">
          <button
            type="button"
            className="pc-dialog-btn-cancel"
            onClick={onClose}
            disabled={pending}
          >
            Cancel
          </button>
          <button
            type="button"
            className="pc-dialog-btn-confirm"
            onClick={handleConfirm}
            disabled={!canConfirm}
          >
            {pending ? "Saving…" : "Confirm"}
          </button>
        </div>
      </div>
    </>
  );
}

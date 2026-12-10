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
    <div className="wh-modal-backdrop" onClick={onClose}>
      <div
        className="wh-modal-card"
        role="dialog"
        aria-modal="true"
        aria-label="Adjust bookings"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="wh-modal-header">
          <h2 className="wh-modal-title">Adjust Bookings</h2>
          <p className="wh-modal-subtitle">
            Currently waiting: <strong>{currentCount}</strong>
          </p>
        </div>
        
        <div className="wh-modal-body">
          <div style={{ display: 'flex', alignItems: 'center', gap: 16, justifyContent: 'center', marginBottom: 20 }}>
            <button
              type="button"
              className="wh-btn-secondary"
              style={{ width: 44, height: 44, padding: 0, fontSize: 24 }}
              onClick={() =>
                setAdjustment((v) =>
                  Math.max(-currentCount, Math.min(-1, v - 1)),
                )
              }
              disabled={adjustment <= -currentCount || adjustment <= -20}
            >
              −
            </button>
            <span style={{ fontSize: 28, fontWeight: 800, minWidth: 60, textAlign: 'center', color: '#17201B' }}>
              {adjustment}
            </span>
            <button
              type="button"
              className="wh-btn-secondary"
              style={{ width: 44, height: 44, padding: 0, fontSize: 24 }}
              onClick={() => setAdjustment((v) => Math.min(-1, v + 1))}
              disabled={adjustment >= -1}
            >
              +
            </button>
          </div>
          
          <p style={{ fontSize: 14, color: '#6B7770', textAlign: 'center', marginBottom: 20 }}>
            Bookings count will be: <strong style={{ color: '#17201B' }}>{newCount}</strong>
          </p>
          
          <div className="wh-field">
            <label className="wh-field-label">Reason (optional)</label>
            <input
              type="text"
              className="wh-input"
              value={reason}
              onChange={(e) => setReason(e.target.value)}
              placeholder="e.g. Customer left, error correction…"
              maxLength={200}
            />
          </div>
          
          {state.error && (
            <p style={{ color: '#B91C1C', fontSize: 13, marginTop: 12 }} role="alert">
              {state.error}
            </p>
          )}
        </div>
        
        <div className="wh-modal-footer">
          <button
            type="button"
            className="wh-btn-secondary"
            onClick={onClose}
            disabled={pending}
          >
            Cancel
          </button>
          <button
            type="button"
            className="wh-btn-primary"
            onClick={handleConfirm}
            disabled={!canConfirm}
          >
            {pending ? "Saving…" : "Confirm"}
          </button>
        </div>
      </div>
    </div>
  );
}

"use client";
import { useState, useActionState, startTransition, useEffect } from "react";
import { operate } from "@/app/operations-actions";
import type { Result } from "@/app/auth-actions";
import { useRouter } from "next/navigation";

export function ShopToggle({
  tenantId,
  branchId,
  status,
  reopenAt,
  closedReason,
  canManage,
  editable,
}: {
  tenantId: string;
  branchId: string;
  status: "open" | "closed";
  reopenAt: string | null;
  closedReason: string;
  canManage: boolean;
  editable: boolean;
}) {
  const router = useRouter();
  const [showCloseDialog, setShowCloseDialog] = useState(false);
  const [closeMode, setCloseMode] = useState<"2h" | "4h" | "custom" | "day">("day");
  const [customTime, setCustomTime] = useState("");
  const [state, action, pending] = useActionState(
    async (_: Result, f: FormData) => operate(_, f),
    {},
  );

  useEffect(() => {
    if (state.success) {
      router.refresh();
      setShowCloseDialog(false);
    }
  }, [state, router]);

  function submit(op: string, extra?: Record<string, string>) {
    const data = new FormData();
    data.set("tenantId", tenantId);
    data.set("op", op);
    data.set("branchId", branchId);
    if (extra) Object.entries(extra).forEach(([k, v]) => data.set(k, v));
    startTransition(() => action(data));
  }

  const isOpen = status === "open";

  return (
    <>
      <div className={`pc-shop-card ${isOpen ? "shop-is-open" : "shop-is-closed"}`}>
        <div className="pc-shop-status-row">
          <span className="pc-shop-dot" aria-hidden="true" />
          <span className="pc-shop-label">
            {isOpen ? "Your shop is open" : "Your shop is closed"}
          </span>
        </div>
        {!isOpen && closedReason && (
          <p className="pc-shop-reason">{closedReason}</p>
        )}
        {!isOpen && reopenAt && (
          <p className="pc-shop-reopen">
            Reopening at {new Date(reopenAt).toLocaleTimeString("en-IN", { hour: "2-digit", minute: "2-digit", hour12: true })}
          </p>
        )}
        {state.error && (
          <p role="alert" style={{ color: "#d92d4a", fontSize: 12, marginTop: 6 }}>{state.error}</p>
        )}
        {canManage && editable && (
          <button
            type="button"
            className={isOpen ? "pc-shop-btn close" : "pc-shop-btn open"}
            onClick={() => {
              if (isOpen) setShowCloseDialog(true);
              else submit("shop.open");
            }}
            disabled={pending}
          >
            {pending ? "…" : isOpen ? "Close shop" : "Open shop"}
          </button>
        )}
      </div>

      {/* Close confirmation dialog */}
      {showCloseDialog && (
        <>
          <div className="pc-dialog-backdrop" onClick={() => setShowCloseDialog(false)} />
          <div className="pc-dialog-sheet" role="dialog" aria-modal="true" aria-label="Close shop">
            <div className="pc-dialog-handle" />
            <h2 className="pc-dialog-title">Close shop</h2>
            <p className="pc-dialog-subtitle">When will you reopen?</p>
            <div style={{ display: "flex", flexDirection: "column", gap: 10, marginBottom: 20 }}>
              {(["2h", "4h", "day", "custom"] as const).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => setCloseMode(m)}
                  className="pc-appearance-pill"
                  aria-pressed={closeMode === m}
                  style={{ textAlign: "left", padding: "12px 16px" }}
                >
                  {{ "2h": "Reopen in 2 hours", "4h": "Reopen in 4 hours", day: "Closed for the day", custom: "Custom time" }[m]}
                </button>
              ))}
            </div>
            {closeMode === "custom" && (
              <label className="pc-dialog-label">
                Reopen at
                <input
                  type="datetime-local"
                  className="pc-dialog-input"
                  value={customTime}
                  onChange={(e) => setCustomTime(e.target.value)}
                />
              </label>
            )}
            <div className="pc-dialog-actions">
              <button type="button" className="pc-dialog-btn-cancel" onClick={() => setShowCloseDialog(false)}>Cancel</button>
              <button
                type="button"
                className="pc-dialog-btn-confirm"
                disabled={pending || (closeMode === "custom" && !customTime)}
                onClick={() => submit("shop.close", { closeMode, ...(closeMode === "custom" ? { reopenAt: customTime } : {}) })}
              >
                {pending ? "Closing…" : "Confirm"}
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}

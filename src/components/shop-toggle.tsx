"use client";
import { useState } from "react";
import { useActionState, startTransition } from "react";
import { operate } from "@/app/operations-actions";
import type { Result } from "@/app/auth-actions";
import { randomUUID } from "node:crypto";

type CloseMode = "2h" | "4h" | "custom" | "day";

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
  status: string;
  reopenAt: string | null;
  closedReason: string;
  canManage: boolean;
  editable: boolean;
}) {
  const [showCloseDialog, setShowCloseDialog] = useState(false);
  const [closeMode, setCloseMode] = useState<CloseMode>("day");
  const [customTime, setCustomTime] = useState("");
  const [openState, openAction, openPending] = useActionState(
    async (_: Result, f: FormData) => operate(_, f),
    {},
  );
  const [closeState, closeAction, closePending] = useActionState(
    async (_: Result, f: FormData) => operate(_, f),
    {},
  );

  const isOpen = status === "open";

  function formatReopenTime(iso: string) {
    return new Intl.DateTimeFormat("en-IN", {
      timeZone: "Asia/Kolkata",
      weekday: "short",
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    }).format(new Date(iso));
  }

  return (
    <section className={`panel shop-toggle-panel${isOpen ? " shop-is-open" : " shop-is-closed"}`}>
      <div className="panel-head" style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
        <h2>Shop status</h2>
        <span className={`pc-shop-status-badge${isOpen ? " open" : " closed"}`}>
          {isOpen ? "Open" : "Closed"}
        </span>
      </div>

      {!isOpen && closedReason && <p>{closedReason}</p>}
      {!isOpen && reopenAt && (
        <p className="notice info">
          Expected to reopen at {formatReopenTime(reopenAt)}
        </p>
      )}

      {isOpen && (
        <>
          <p className="shop-is-open-label">Your shop is open</p>
          <p className="shop-is-open-desc">Customers can see your current availability.</p>
        </>
      )}

      {!canManage ? (
        <p className="notice info">
          Contact a manager to open or close the shop.
        </p>
      ) : isOpen ? (
        <>
          <button
            className="shop-close-btn"
            onClick={() => setShowCloseDialog(true)}
            disabled={!editable}
          >
            Close Shop
          </button>

          {showCloseDialog && (
            <div className="dialog-overlay" role="dialog" aria-modal="true" aria-label="Close shop">
              <div className="dialog">
                <h3>Close the shop</h3>
                <p>When do you plan to reopen?</p>
                <div className="close-options">
                  {(["2h", "4h", "custom", "day"] as CloseMode[]).map((m) => (
                    <label key={m} className="check">
                      <input
                        type="radio"
                        name="closeMode"
                        value={m}
                        checked={closeMode === m}
                        onChange={() => setCloseMode(m)}
                      />
                      {m === "2h" && "Reopen in 2 hours"}
                      {m === "4h" && "Reopen in 4 hours"}
                      {m === "custom" && "Custom reopen time"}
                      {m === "day" && "Closed for the day"}
                    </label>
                  ))}
                </div>
                {closeMode === "custom" && (
                  <label className="field">
                    Reopen at
                    <input
                      type="datetime-local"
                      value={customTime}
                      onChange={(e) => setCustomTime(e.target.value)}
                      required
                    />
                  </label>
                )}
                <div className="dialog-actions">
                  <form
                    action={closeAction}
                    onSubmit={(e) => {
                      e.preventDefault();
                      const data = new FormData();
                      data.set("tenantId", tenantId);
                      data.set("op", "shop.close");
                      data.set("branchId", branchId);
                      data.set("requestKey", randomUUID());
                      data.set("closeMode", closeMode);
                      if (closeMode === "custom") data.set("reopenAt", customTime);
                      setShowCloseDialog(false);
                      startTransition(() => closeAction(data));
                    }}
                  >
                    <button type="submit" className="primary" disabled={closePending || !editable}>
                      {closePending ? "Closing…" : "Confirm Close"}
                    </button>
                  </form>
                  <button className="secondary" onClick={() => setShowCloseDialog(false)}>
                    Cancel
                  </button>
                </div>
                {closeState.error && (
                  <p role="alert" className="notice error">{closeState.error}</p>
                )}
              </div>
            </div>
          )}
        </>
      ) : (
        <form
          action={openAction}
          onSubmit={(e) => {
            e.preventDefault();
            const data = new FormData();
            data.set("tenantId", tenantId);
            data.set("op", "shop.open");
            data.set("branchId", branchId);
            data.set("requestKey", randomUUID());
            startTransition(() => openAction(data));
          }}
        >
          <button type="submit" className="shop-open-btn" disabled={openPending || !editable}>
            {openPending ? "Opening…" : "Open Shop"}
          </button>
          {openState.error && (
            <p role="alert" className="notice error">{openState.error}</p>
          )}
          {openState.success && (
            <p className="notice success">{openState.success}</p>
          )}
        </form>
      )}
    </section>
  );
}

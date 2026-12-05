"use client";
import { useState } from "react";
import { QueueAdjustDialog } from "./queue-adjust-dialog";

export function QueueStatCard({
  tenantId,
  branchId,
  queueWaiting,
  editable,
}: {
  tenantId: string;
  branchId: string;
  queueWaiting: number;
  editable: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="stat">
        <span>Active queue</span>
        <strong>{String(queueWaiting).padStart(2, "0")}</strong>
        {editable && (
          <button
            type="button"
            className="pc-queue-adjust-btn"
            onClick={() => setOpen(true)}
            aria-label="Manually adjust queue count"
          >
            − Adjust
          </button>
        )}
      </div>

      {open && (
        <QueueAdjustDialog
          tenantId={tenantId}
          branchId={branchId}
          currentCount={queueWaiting}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

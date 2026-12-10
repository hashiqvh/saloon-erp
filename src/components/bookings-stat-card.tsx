"use client";
import { useState } from "react";
import { BookingsAdjustDialog } from "./bookings-adjust-dialog";

export function BookingsStatCard({
  tenantId,
  branchId,
  bookingsWaiting,
  editable,
}: {
  tenantId: string;
  branchId: string;
  bookingsWaiting: number;
  editable: boolean;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <div className="stat">
        <span>Active booking</span>
        <strong>{bookingsWaiting}</strong>
        {editable && (
          <button
            type="button"
            className="pc-bookings-adjust-btn"
            onClick={() => setOpen(true)}
            aria-label="Manually adjust bookings count"
          >
            − Adjust
          </button>
        )}
      </div>
      {open && (
        <BookingsAdjustDialog
          tenantId={tenantId}
          branchId={branchId}
          currentCount={bookingsWaiting}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

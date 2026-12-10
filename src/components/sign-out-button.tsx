"use client";
import { useState } from "react";
import { logout } from "@/app/auth-actions";
import { LogOut } from "lucide-react";

export function SignOutButton({ iconOnly }: { iconOnly?: boolean } = {}) {
  const [open, setOpen] = useState(false);

  if (iconOnly) {
    // Desktop sidebar: keep original compact icon button
    return (
      <form action={logout}>
        <button
          type="submit"
          title="Sign out"
          aria-label="Sign out"
          style={{
            display: "flex", alignItems: "center", justifyContent: "center",
            gap: 6, background: "none", border: "none", fontSize: 12,
            color: "var(--muted)", cursor: "pointer", padding: "8px",
            borderRadius: 8,
          }}
        >
          <LogOut size={15} aria-hidden="true" />
        </button>
      </form>
    );
  }

  return (
    <>
      {/* Styled trigger — hidden form for actual logout */}
      <form id="signout-form" action={logout} style={{ display: "none" }} suppressHydrationWarning />
      <button
        type="button"
        className="st-logout-trigger"
        onClick={() => setOpen(true)}
        aria-label="Sign out"
      >
        <LogOut size={18} aria-hidden="true" />
        <span>Sign out</span>
      </button>

      {open && (
        <>
          <div
            className="pc-dialog-backdrop"
            onClick={() => setOpen(false)}
          />
          <div
            className="pc-dialog-sheet signout-dialog"
            role="dialog"
            aria-modal="true"
            aria-label="Sign out confirmation"
          >
            <div className="pc-dialog-handle" />
            <div className="signout-dialog-icon" aria-hidden="true">
              <LogOut size={28} />
            </div>
            <h2 className="pc-dialog-title">Sign out?</h2>
            <p className="pc-dialog-subtitle">
              You will be signed out of Groom Studio. Any unsaved changes will be lost.
            </p>
            <div className="pc-dialog-actions">
              <button
                type="button"
                className="pc-dialog-btn-cancel"
                onClick={() => setOpen(false)}
              >
                Cancel
              </button>
              <button
                type="button"
                className="pc-dialog-btn-confirm signout-dialog-confirm"
                onClick={() => {
                  const form = document.getElementById("signout-form") as HTMLFormElement | null;
                  form?.requestSubmit();
                }}
              >
                Sign out
              </button>
            </div>
          </div>
        </>
      )}
    </>
  );
}

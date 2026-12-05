"use client";
import { logout } from "@/app/auth-actions";

export function SignOutButton() {
  return (
    <form action={logout}>
      <button
        type="submit"
        style={{
          background: "none",
          border: "none",
          fontSize: 12,
          color: "var(--muted)",
          cursor: "pointer",
          padding: "4px 8px",
        }}
      >
        Sign out
      </button>
    </form>
  );
}

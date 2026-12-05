"use client";
import { useActionState } from "react";
import type { Result } from "@/app/auth-actions";

type LoginAction = (_: Result, f: FormData) => Promise<Result>;

export default function LoginForm({ action }: { action: LoginAction }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction}>
      {state.error && (
        <p role="alert" className="frappe-login-error">
          {state.error}
        </p>
      )}
      <label className="field">
        Email
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder="you@salon.com"
        />
      </label>
      <label className="field" style={{ marginTop: 12 }}>
        Password
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>
      <button
        type="submit"
        className="primary"
        style={{ width: "100%", marginTop: 20, padding: "14px" }}
        disabled={pending}
      >
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

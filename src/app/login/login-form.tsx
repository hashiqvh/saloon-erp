"use client";
import { useActionState } from "react";
import type { Result } from "@/app/auth-actions";

type LoginAction = (_: Result, f: FormData) => Promise<Result>;

export default function LoginForm({ action }: { action: LoginAction }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className="split-login-fields">
      {state.error && (
        <p role="alert" className="split-login-error">
          {state.error}
        </p>
      )}

      <label className="split-field">
        <span>Email address</span>
        <input
          name="email"
          type="email"
          autoComplete="email"
          required
          placeholder=""
        />
      </label>

      <label className="split-field">
        <span>Password</span>
        <input
          name="password"
          type="password"
          autoComplete="current-password"
          required
        />
      </label>

      <a href="/forgot-password" className="split-login-forgot">
        Forgot your password?
      </a>

      <button type="submit" className="split-login-btn" disabled={pending}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

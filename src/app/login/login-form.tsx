"use client";
import { useActionState } from "react";
import { Mail, Lock } from "lucide-react";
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

      <div className="wh-ui-input-wrapper">
        <label className="wh-ui-input-label">Email address</label>
        <div className="wh-ui-input-container">
          <span className="wh-ui-input__icon">
            <Mail size={16} strokeWidth={2} />
          </span>
          <input
            name="email"
            type="email"
            autoComplete="email"
            required
            placeholder="you@example.com"
            className="wh-ui-input wh-ui-input--with-icon"
          />
        </div>
      </div>

      <div className="wh-ui-input-wrapper">
        <label className="wh-ui-input-label">Password</label>
        <div className="wh-ui-input-container">
          <span className="wh-ui-input__icon">
            <Lock size={16} strokeWidth={2} />
          </span>
          <input
            name="password"
            type="password"
            autoComplete="current-password"
            required
            className="wh-ui-input wh-ui-input--with-icon"
          />
        </div>
      </div>

      <a href="/forgot-password" className="split-login-forgot">
        Forgot your password?
      </a>

      <button type="submit" className="wh-ui-button wh-ui-button--primary wh-ui-button--lg" disabled={pending} style={{ width: '100%' }}>
        {pending ? "Signing in…" : "Sign in"}
      </button>
    </form>
  );
}

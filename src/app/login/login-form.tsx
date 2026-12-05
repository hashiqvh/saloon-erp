"use client";
import { useActionState } from "react";
import type { Result } from "@/app/auth-actions";

type LoginAction = (_: Result, f: FormData) => Promise<Result>;

export default function LoginForm({ action }: { action: LoginAction }) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction}>
      {state.error && (
        <p
          role="alert"
          style={{
            color: "#d92d4a",
            fontSize: 13,
            marginBottom: 12,
            padding: "10px 14px",
            background: "#fff1f3",
            borderRadius: 8,
            border: "1px solid #fca5a5",
          }}
        >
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
          placeholder="owner@example.test"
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

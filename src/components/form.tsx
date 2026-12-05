"use client";
import type { ReactNode } from "react";
import { useActionState } from "react";
import type { Result } from "@/app/auth-actions";

type FormAction = (_: Result, f: FormData) => Promise<Result>;

export function Form({
  action,
  children,
  disabled,
  className,
}: {
  action: FormAction;
  children: ReactNode;
  disabled?: boolean;
  className?: string;
}) {
  const [state, formAction, pending] = useActionState(action, {});
  return (
    <form action={formAction} className={className}>
      {state.error && (
        <p
          role="alert"
          className="notice error"
          style={{ marginBottom: 12 }}
        >
          {state.error}
        </p>
      )}
      {state.success && (
        <p className="notice success" style={{ marginBottom: 12 }}>
          {state.success}
        </p>
      )}
      {children}
      <button
        type="submit"
        className="primary"
        disabled={pending || disabled}
      >
        {pending ? "Saving…" : "Save"}
      </button>
    </form>
  );
}

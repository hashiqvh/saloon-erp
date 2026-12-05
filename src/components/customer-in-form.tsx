"use client";
import { useActionState, startTransition } from "react";
import { operate } from "@/app/operations-actions";
import type { Result } from "@/app/auth-actions";
import { randomUUID } from "node:crypto";
import { useRouter } from "next/navigation";
import { useEffect } from "react";

export function CustomerInForm({
  tenantId,
  branchId,
  editable,
}: {
  tenantId: string;
  branchId: string;
  editable: boolean;
}) {
  const router = useRouter();
  const [state, action, pending] = useActionState(
    async (_: Result, f: FormData) => operate(_, f),
    {},
  );

  useEffect(() => {
    if (state.success) router.refresh();
  }, [state, router]);

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData();
        data.set("tenantId", tenantId);
        data.set("op", "queue.customerIn");
        data.set("branchId", branchId);
        data.set("requestKey", randomUUID());
        startTransition(() => action(data));
      }}
    >
      <button
        type="submit"
        className="pc-quick-btn"
        disabled={pending || !editable}
        style={{ width: "100%" }}
      >
        <span className="pc-quick-btn-icon">+</span>
        <span className="pc-quick-btn-label">
          {pending ? "Adding…" : "Customer In"}
        </span>
        <span className="pc-quick-btn-sub">Add a walk-in</span>
      </button>
      {state.error && (
        <p role="alert" style={{ fontSize: 11, color: "red", marginTop: 4 }}>
          {state.error}
        </p>
      )}
    </form>
  );
}

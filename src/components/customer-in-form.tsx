"use client";
import { useActionState, startTransition, useEffect } from "react";
import { operate } from "@/app/operations-actions";
import type { Result } from "@/app/auth-actions";
import { useRouter } from "next/navigation";

/** Browser-safe UUID — uses Web Crypto API (supported in all modern browsers) */
function newRequestKey() {
  if (typeof self !== "undefined" && self.crypto?.randomUUID) {
    return self.crypto.randomUUID();
  }
  // Fallback: timestamp + random hex
  return `ci-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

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
        data.set("requestKey", newRequestKey());
        startTransition(() => action(data));
      }}
    >
      <button
        type="submit"
        disabled={pending || !editable}
        className="pc-cta-btn"
      >
        <span aria-hidden="true">+</span>
        {pending ? "Adding…" : "Customer In"}
      </button>
      {state.error && (
        <p role="alert" style={{ fontSize: 11, color: "red", marginTop: 4 }}>
          {state.error}
        </p>
      )}
    </form>
  );
}

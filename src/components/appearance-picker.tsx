"use client";
import { useActionState, startTransition } from "react";
import { mutate } from "@/app/actions";
import type { Result } from "@/app/auth-actions";

type AppearanceValue = "system" | "light" | "dark";

const OPTIONS: { value: AppearanceValue; label: string; emoji: string }[] = [
  { value: "system", label: "System", emoji: "🖥" },
  { value: "light", label: "Light", emoji: "☀️" },
  { value: "dark", label: "Dark", emoji: "🌙" },
];

export function AppearancePicker({
  tenantId,
  current,
}: {
  tenantId: string;
  current: string | null;
}) {
  const active = (current ?? "system") as AppearanceValue;
  const [, action, pending] = useActionState(
    async (_: Result, f: FormData) => mutate(_, f),
    {},
  );

  function pick(value: AppearanceValue) {
    if (value === active || pending) return;
    const data = new FormData();
    data.set("tenantId", tenantId);
    data.set("op", "appearance");
    data.set("appearance", value);
    startTransition(() => action(data));
  }

  return (
    <div className="pc-appearance-row" role="radiogroup" aria-label="Appearance">
      {OPTIONS.map((opt) => (
        <button
          key={opt.value}
          type="button"
          role="radio"
          aria-checked={active === opt.value}
          aria-pressed={active === opt.value}
          className="pc-appearance-pill"
          onClick={() => pick(opt.value)}
          disabled={pending}
        >
          {opt.emoji} {opt.label}
        </button>
      ))}
    </div>
  );
}

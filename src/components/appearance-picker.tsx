"use client";
import { useState, startTransition } from "react";
import { Monitor, Sun, Moon } from "lucide-react";
import { mutate } from "@/app/actions";

type AppearanceValue = "system" | "light" | "dark";

const OPTIONS: {
  value: AppearanceValue;
  label: string;
  icon: typeof Monitor;
}[] = [
  { value: "system", label: "System", icon: Monitor },
  { value: "light", label: "Light", icon: Sun },
  { value: "dark", label: "Dark", icon: Moon },
];

/** Apply data-theme on <html> immediately — no page reload required. */
function applyTheme(value: AppearanceValue) {
  const root = document.documentElement;
  if (value === "system") {
    root.dataset.theme = "system";
  } else {
    root.dataset.theme = value;
  }
}

export function AppearancePicker({
  tenantId,
  current,
}: {
  tenantId: string;
  current: string | null;
}) {
  const [active, setActive] = useState<AppearanceValue>(
    (current ?? "system") as AppearanceValue,
  );
  const [pending, setPending] = useState(false);

  function pick(value: AppearanceValue) {
    if (value === active || pending) return;

    // 1. Update UI and DOM immediately — instant visual feedback
    setActive(value);
    applyTheme(value);

    // 2. Persist to server (cookie + DB) in background
    setPending(true);
    const data = new FormData();
    data.set("tenantId", tenantId);
    data.set("op", "appearance");
    data.set("appearance", value);
    startTransition(async () => {
      await mutate({}, data);
      setPending(false);
    });
  }

  return (
    <div
      className="pc-appearance-row"
      role="radiogroup"
      aria-label="Appearance"
    >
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
          <opt.icon size={16} aria-hidden="true" /> {opt.label}
        </button>
      ))}
    </div>
  );
}

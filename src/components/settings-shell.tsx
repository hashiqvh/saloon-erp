"use client";
import { useState } from "react";
import type { ReactNode } from "react";

export interface SettingsSection {
  id: string;
  label: string;
  icon: ReactNode;
}

export function SettingsShell({
  sections,
  children,
  defaultSection,
}: {
  sections: SettingsSection[];
  children: (active: string) => ReactNode;
  defaultSection?: string;
}) {
  const [active, setActive] = useState(defaultSection ?? sections[0]?.id ?? "");

  return (
    <div className="st-layout">
      {/* Left sub-nav */}
      <nav className="st-nav" aria-label="Settings sections">
        {sections.map((s) => (
          <button
            key={s.id}
            type="button"
            onClick={() => setActive(s.id)}
            className={`st-nav-item${active === s.id ? " st-nav-item--active" : ""}`}
            aria-current={active === s.id ? "page" : undefined}
          >
            <span className="st-nav-icon" aria-hidden="true">{s.icon}</span>
            <span className="st-nav-label">{s.label}</span>
          </button>
        ))}
      </nav>

      {/* Content pane */}
      <div className="st-pane">
        {children(active)}
      </div>
    </div>
  );
}

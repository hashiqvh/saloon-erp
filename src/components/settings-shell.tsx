"use client";
import { useState, useEffect } from "react";
import type { ReactNode } from "react";
import { ChevronRight, ArrowLeft } from "lucide-react";
import { SignOutButton } from "./sign-out-button";
import { Switch } from "@heroui/react";

export interface SettingsSection {
  id: string;
  label: string;
  icon: ReactNode;
  color?: string;
  group?: string;
  danger?: boolean;
  subtitle?: string;
  hasToggle?: boolean;
  toggleDefault?: boolean;
}

/** WaitHere Green Settings Groups: SALON | BOOKINGS & DISPLAY | MESSAGING | ONLINE & ACCOUNT */
const GROUP_LABELS: Record<string, string> = {
  salon:     "SALON",
  bookings:  "BOOKINGS & DISPLAY",
  messaging: "MESSAGING",
  online:    "ONLINE & ACCOUNT",
};

export function SettingsShell({
  sections,
  children,
  defaultSection,
  userEmail,
  userName,
  tenantName,
}: {
  sections: SettingsSection[];
  children: (active: string) => ReactNode;
  defaultSection?: string;
  userEmail?: string;
  userName?: string;
  tenantName?: string;
}) {
  const [active, setActive] = useState<string | null>(null);
  // Toggles for items that have hasToggle — stored by section id
  const [toggles, setToggles] = useState<Record<string, boolean>>(() => {
    const init: Record<string, boolean> = {};
    for (const s of sections) {
      if (s.hasToggle) init[s.id] = s.toggleDefault ?? false;
    }
    return init;
  });

  useEffect(() => {
    if (active) {
      document.body.dataset.settingsDetail = "1";
    } else {
      delete document.body.dataset.settingsDetail;
    }
    return () => { delete document.body.dataset.settingsDetail; };
  }, [active]);

  const desktopActive = active ?? defaultSection ?? sections[0]?.id ?? "";
  const mobileActive = active;
  const activeSection = active ? sections.find((s) => s.id === active) : null;
  const initial = (tenantName || userName || userEmail || "S").charAt(0).toUpperCase();

  // Group sections by their `group` field
  const groups: { key: string; items: SettingsSection[] }[] = [];
  for (const s of sections) {
    const key = s.group ?? "general";
    const existing = groups.find(g => g.key === key);
    if (existing) existing.items.push(s);
    else groups.push({ key, items: [s] });
  }

  return (
    <div className="st-layout wh-settings-layout" data-view={mobileActive ? "detail" : "list"}>

      {/* ── Desktop sidebar with grouped navigation ── */}
      <nav className="st-nav wh-settings-nav" aria-label="Settings sections">
        {groups.map(({ key, items }) => (
          <div key={key} className="wh-settings-group">
            {GROUP_LABELS[key] && (
              <span className="wh-settings-group-label">{GROUP_LABELS[key]}</span>
            )}
            <div className="wh-settings-group-items">
              {items.map((s) => (
                <button
                  key={s.id}
                  type="button"
                  onClick={() => setActive(s.id)}
                  className={`wh-settings-nav-item${desktopActive === s.id ? " wh-settings-nav-item--active" : ""}`}
                  aria-current={desktopActive === s.id ? "page" : undefined}
                >
                  <span className="wh-settings-nav-icon" aria-hidden="true">{s.icon}</span>
                  <span className="wh-settings-nav-label">{s.label}</span>
                  {s.subtitle && <span className="wh-settings-nav-sub">{s.subtitle}</span>}
                  {s.hasToggle && <span className="wh-settings-toggle-hint">Toggle</span>}
                </button>
              ))}
            </div>
          </div>
        ))}
      </nav>

      {/* ── Mobile list screen ── */}
      <div className="st-mobile-list">
        <h1 className="st-mobile-list-title">Settings</h1>

        {/* Profile card — salon logo tile + shop name + Edit */}
        <div className="st-profile-card">
          <div className="st-profile-logo-tile" aria-hidden="true">
            {/* scissors icon */}
            <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
              <circle cx="6" cy="6" r="3"/><circle cx="6" cy="18" r="3"/>
              <line x1="20" y1="4" x2="8.12" y2="15.88"/>
              <line x1="14.47" y1="14.48" x2="20" y2="20"/>
              <line x1="8.12" y1="8.12" x2="12" y2="12"/>
            </svg>
          </div>
          <div className="st-profile-info">
            <span className="st-profile-name">{tenantName ?? "Style Studio"}</span>
            <span className="st-profile-email">Owner · {userName ?? userEmail ?? "Owner"}</span>
          </div>
          <button
            type="button"
            className="st-profile-edit-btn"
            onClick={() => setActive("profile")}
          >
            Edit
          </button>
        </div>

        {/* Grouped sections — each group is a Card Container like Figma */}
        {groups.map(({ key, items }) => (
          <div key={key} className="st-group">
            {GROUP_LABELS[key] && (
              <span className="st-group-label">{GROUP_LABELS[key]}</span>
            )}
            <div className="st-group-card">
              {items.map((s, i) => {
                const rowClass = `st-row${s.danger ? " st-row--danger" : ""}${i === 0 ? " st-row--first" : ""}${i === items.length - 1 ? " st-row--last" : ""}`;
                const rowInner = (
                  <>
                    <span className="st-row-icon" aria-hidden="true">{s.icon}</span>
                    <div className="st-row-content">
                      <span className="st-row-label">{s.label}</span>
                      {s.subtitle && <span className="st-row-sub">{s.subtitle}</span>}
                    </div>
                    {s.hasToggle ? (
                      <Switch
                        isSelected={toggles[s.id]}
                        onChange={(checked) => setToggles(prev => ({ ...prev, [s.id]: checked }))}
                        aria-label={`Toggle ${s.label}`}
                        className="wh-switch"
                      >
                        <Switch.Content>
                          <Switch.Control>
                            <Switch.Thumb />
                          </Switch.Control>
                        </Switch.Content>
                      </Switch>
                    ) : (
                      <ChevronRight size={16} className="st-row-chevron" aria-hidden="true" />
                    )}
                  </>
                );

                /* Toggle rows: non-interactive wrapper (switch handles its own click) */
                if (s.hasToggle) {
                  return (
                    <div key={s.id} className={rowClass}>
                      {rowInner}
                    </div>
                  );
                }

                /* Nav rows: entire row is a button */
                return (
                  <button
                    key={s.id}
                    type="button"
                    className={rowClass}
                    onClick={() => setActive(s.id)}
                    aria-label={`Open ${s.label}`}
                  >
                    {rowInner}
                  </button>
                );
              })}
            </div>
          </div>
        ))}

        {/* Log out */}
        <div className="st-logout-btn">
          <SignOutButton />
        </div>
      </div>

      {/* ── Detail pane ── */}
      <div className="st-pane">
        <div className="st-mobile-back-bar">
          <button
            type="button"
            className="st-mobile-back-btn"
            onClick={() => setActive(null)}
            aria-label="Back to Settings"
          >
            <ArrowLeft size={20} aria-hidden="true" />
          </button>
          {activeSection && (
            <span className="st-back-bar-title" aria-hidden="true">
              {activeSection.label}
            </span>
          )}
          <span id="st-back-bar-right" className="st-back-bar-right" />
        </div>

        {activeSection && (
          <div className="st-pane-title st-pane-title--desktop">
            <span className="st-pane-title-icon" aria-hidden="true">{activeSection.icon}</span>
            <span>{activeSection.label}</span>
          </div>
        )}

        {children(desktopActive)}
      </div>
    </div>
  );
}

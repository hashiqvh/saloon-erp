"use client";
import { usePathname } from "next/navigation";
import Link from "next/link";
import type { ReactNode } from "react";
import type { NavLink } from "@/lib/navigation";
import { SignOutButton } from "./sign-out-button";

/* ── SVG icons ───────────────────────────────────────────────────── */
function IconHome() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z"/>
      <polyline points="9 22 9 12 15 12 15 22"/>
    </svg>
  );
}
function IconChart() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <line x1="18" y1="20" x2="18" y2="10"/>
      <line x1="12" y1="20" x2="12" y2="4"/>
      <line x1="6" y1="20" x2="6" y2="14"/>
    </svg>
  );
}
function IconBook() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2 3h6a4 4 0 0 1 4 4v14a3 3 0 0 0-3-3H2z"/>
      <path d="M22 3h-6a4 4 0 0 0-4 4v14a3 3 0 0 1 3-3h7z"/>
    </svg>
  );
}
function IconSettings() {
  return (
    <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <circle cx="12" cy="12" r="3"/>
      <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1-2.83 2.83l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-4 0v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06-.06a2 2 0 0 1-2.83-2.83l.06-.06A1.65 1.65 0 0 0 4.68 15a1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1 0-4h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 2.83-2.83l.06.06A1.65 1.65 0 0 0 9 4.68a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 4 0v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 2.83l-.06.06A1.65 1.65 0 0 0 19.4 9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 0 4h-.09a1.65 1.65 0 0 0-1.51 1z"/>
    </svg>
  );
}

const NAV_ICONS: Record<string, ReactNode> = {
  home: <IconHome />,
  chart: <IconChart />,
  book: <IconBook />,
  settings: <IconSettings />,
};

export function PaddlecraftShell({
  tenantId: _tenantId,
  name,
  user,
  links,
  logo,
  children,
}: {
  tenantId: string;
  name: string;
  user: string;
  appearance: string;
  links: NavLink[];
  color?: string;
  logo?: string;
  children: ReactNode;
}) {
  const pathname = usePathname();

  return (
    <div className="shell pc-shell">
      {/* ── Desktop sidebar ───────────────────────────── */}
      <aside className="sidebar pc-sidebar">
        {/* Logo / wordmark */}
        <div className="sidebar-brand">
          <div className="sidebar-brand-mark" aria-hidden="true">W</div>
          <div className="sidebar-brand-text">
            {logo ? (
              // eslint-disable-next-line @next/next/no-img-element
              <img src={logo} alt={name} className="sidebar-logo-img" />
            ) : (
              <span className="sidebar-name">{name}</span>
            )}
            <span className="sidebar-sub">Paddlecraft</span>
          </div>
        </div>

        {/* Navigation */}
        <nav className="sidebar-nav" aria-label="Primary">
          {links.map((l) => {
            const active = pathname.includes(l.section);
            return (
              <Link
                key={l.href}
                href={l.href}
                className={active ? "sidebar-link active" : "sidebar-link"}
                aria-current={active ? "page" : undefined}
              >
                <span className="sidebar-link-icon">{NAV_ICONS[l.icon]}</span>
                <span className="sidebar-link-label">{l.label}</span>
              </Link>
            );
          })}
        </nav>

        {/* Footer */}
        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="sidebar-avatar" aria-hidden="true">
              {user.charAt(0).toUpperCase()}
            </div>
            <span className="sidebar-user-name">{user}</span>
          </div>
          <SignOutButton />
        </div>
      </aside>

      {/* ── Main content ──────────────────────────────── */}
      <div className="main pc-main">
        <div className="content pc-content">{children}</div>
      </div>

      {/* ── Mobile bottom nav ─────────────────────────── */}
      <nav className="pc-bottom-nav" aria-label="Primary navigation">
        {links.map((l) => {
          const active = pathname.includes(l.section);
          return (
            <Link
              key={l.href}
              href={l.href}
              className={active ? "active" : undefined}
              aria-current={active ? "page" : undefined}
            >
              <span className="pc-nav-icon-wrap">{NAV_ICONS[l.icon]}</span>
              <span className="pc-nav-label">{l.label}</span>
            </Link>
          );
        })}
      </nav>
    </div>
  );
}

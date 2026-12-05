import type { ReactNode } from "react";
import type { NavLink } from "@/lib/navigation";
import { SignOutButton } from "./sign-out-button";

const NAV_ICONS: Record<string, string> = {
  home: "🏠",
  chart: "📊",
  book: "📔",
  settings: "⚙️",
};

export function PaddlecraftShell({
  name,
  user,
  section,
  links,
  logo,
  children,
}: {
  tenantId: string;
  name: string;
  user: string;
  appearance: string;
  section: string;
  links: NavLink[];
  color?: string;
  logo?: string;
  children: ReactNode;
}) {
  return (
    <div className="pc-shell">
      {/* Top bar — mobile only */}
      <header className="pc-topbar">
        <span
          className="pc-topbar-name"
          style={{ fontWeight: 700, fontSize: 15 }}
        >
          {name}
        </span>
        <SignOutButton />
      </header>

      {/* Desktop sidebar */}
      <nav className="pc-sidebar">
        <div className="pc-sidebar-logo">
          {logo ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={logo} alt={name} style={{ height: 36 }} />
          ) : (
            <span style={{ fontWeight: 800, fontSize: 15 }}>{name}</span>
          )}
        </div>
        <ul
          style={{
            listStyle: "none",
            padding: 0,
            margin: "16px 0 0",
            display: "flex",
            flexDirection: "column",
            gap: 2,
          }}
        >
          {links.map((l) => (
            <li key={l.href}>
              <a
                href={l.href}
                className={
                  l.section === section ? "pc-nav-link active" : "pc-nav-link"
                }
              >
                <span aria-hidden="true">{NAV_ICONS[l.icon] ?? ""}</span>{" "}
                {l.label}
              </a>
            </li>
          ))}
        </ul>
        <div
          style={{
            marginTop: "auto",
            paddingTop: 16,
            fontSize: 12,
            color: "var(--muted)",
          }}
        >
          <div style={{ marginBottom: 4 }}>{user}</div>
          <SignOutButton />
        </div>
      </nav>

      {/* Main content */}
      <main className="pc-main">
        <div className="pc-content">{children}</div>
      </main>

      {/* Bottom nav — mobile only */}
      <nav className="pc-bottom-nav" aria-label="Primary navigation">
        {links.map((l) => (
          <a
            key={l.href}
            href={l.href}
            className={
              l.section === section ? "pc-nav-tab active" : "pc-nav-tab"
            }
            aria-current={l.section === section ? "page" : undefined}
          >
            <span className="pc-nav-tab-icon" aria-hidden="true">
              {NAV_ICONS[l.icon] ?? ""}
            </span>
            <span className="pc-nav-tab-label">{l.label}</span>
          </a>
        ))}
      </nav>
    </div>
  );
}

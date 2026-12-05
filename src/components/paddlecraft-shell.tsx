import { cookies } from "next/headers";
import Link from "next/link";
import { type ReactNode, type CSSProperties } from "react";
import { Home, TrendingUp, BookOpen, Settings, Scissors, User } from "lucide-react";
import { ThemeToggle } from "./theme-toggle";
import { Shell } from "./ui";

const TABS = [
  { key: "paddlecraft-home",      label: "Home",      Icon: Home },
  { key: "paddlecraft-analytics", label: "Analytics", Icon: TrendingUp },
  { key: "paddlecraft-ledger",    label: "Ledger",    Icon: BookOpen },
  { key: "paddlecraft-settings",  label: "Settings",  Icon: Settings },
] as const;

export async function PaddlecraftShell({
  children,
  tenantId,
  name,
  user,
  section,
  links,
  color = "#34363a",
  appearance = "system",
  logo,
}: {
  children: ReactNode;
  tenantId: string;
  name: string;
  user: string;
  section: string;
  links: { key: string; label: string; href: string }[];
  color?: string;
  appearance?: string;
  logo?: string;
}) {
  const preference = (await cookies()).get("workspace-theme")?.value;
  if (preference === "light" || preference === "dark") appearance = preference;

  const activeTab = TABS.find((t) => t.key === section);
  const pageTitle = activeTab?.label ?? name;

  return (
    <>
      {/* Desktop: reuse full sidebar Shell unchanged */}
      <div className="pc-desktop-shell">
        <Shell
          name={name}
          user={user}
          section={section}
          links={links}
          color={color}
          appearance={appearance}
          logo={logo}
        >
          {children}
        </Shell>
      </div>

      {/* Mobile: app-bar + content + bottom nav */}
      <div
        className="pc-mobile-shell shell"
        data-section={section}
        data-theme={appearance}
        style={{ "--brand": color } as CSSProperties}
      >
        {/* Top app bar */}
        <header className="pc-topbar" role="banner">
          <div className="pc-topbar-brand">
            {logo ? (
              <img src={logo} alt={name} className="pc-topbar-logo" />
            ) : (
              <span className="pc-topbar-icon">
                <Scissors size={22} aria-hidden="true" />
              </span>
            )}
            <span className="pc-topbar-name">{name}</span>
          </div>
          <div className="pc-topbar-actions">
            <ThemeToggle appearance={appearance} cookieName="workspace-theme" />
            <Link
              href={`/profile?tenantId=${tenantId}`}
              className="pc-topbar-profile"
              aria-label="My profile"
            >
              <User size={20} aria-hidden="true" />
            </Link>
          </div>
        </header>

        {/* Scrollable content */}
        <main id="main-content" className="pc-content">
          {children}
        </main>

        {/* Bottom tab navigation */}
        <nav className="pc-bottom-nav" aria-label="Main navigation">
          {TABS.map(({ key, label, Icon }) => {
            const tab = links.find((l) => l.key === key);
            if (!tab) return null;
            return (
              <Link
                key={key}
                href={tab.href}
                aria-current={section === key ? "page" : undefined}
                className={section === key ? "active" : ""}
              >
                <Icon size={22} aria-hidden="true" />
                <span>{label}</span>
              </Link>
            );
          })}
        </nav>
      </div>
    </>
  );
}

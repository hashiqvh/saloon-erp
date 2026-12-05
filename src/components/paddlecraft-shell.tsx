import { cookies } from "next/headers";
import Link from "next/link";
import { type ReactNode, type CSSProperties } from "react";
import {
  Home,
  TrendingUp,
  BookOpen,
  Settings,
  Scissors,
  User,
  BarChart2,
} from "lucide-react";
import { ThemeToggle } from "./theme-toggle";
import { BranchSwitcher } from "./branch-switcher";
import { Navigation } from "./navigation";
import { tenantAccess } from "@/lib/auth";

const TABS = [
  { key: "paddlecraft-home",      label: "Home",      Icon: Home },
  { key: "paddlecraft-analytics", label: "Analytics", Icon: BarChart2 },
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

  const selectedBranch =
    (await cookies()).get(`branch-${tenantId}`)?.value ?? "";

  const shellData = await tenantAccess(
    tenantId,
    "dashboard.view",
    false,
    async (tx, ctx) => {
      const branches = await tx.branch.findMany({
        where: {
          tenantId,
          active: true,
          ...(!ctx.role.owner ? { id: { in: ctx.member.branchIds } } : {}),
        },
        select: { id: true, name: true },
        orderBy: { name: "asc" },
      });
      return { branches };
    },
  );

  const pageTitle = TABS.find((t) => t.key === section)?.label ?? "Paddlecraft";

  return (
    <div
      className="shell pc-shell"
      data-section={section}
      data-theme={appearance}
      style={{ "--brand": color } as CSSProperties}
    >
      {/* ── Sidebar (desktop only) ── */}
      <aside className="sidebar pc-sidebar">
        <Link className="wordmark" href={`/t/${tenantId}/paddlecraft-home`}>
          {logo ? (
            <img
              src={logo}
              alt={name}
              width={36}
              height={36}
              style={{ objectFit: "contain", borderRadius: 8 }}
            />
          ) : (
            <span className="mark">
              <Scissors size={20} aria-hidden="true" />
            </span>
          )}
          <span>
            {name}
            <small>WAITHERE</small>
          </span>
        </Link>

        <Navigation>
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
                <Icon size={18} aria-hidden="true" />
                {label}
              </Link>
            );
          })}
        </Navigation>

        <div className="sidebar-bottom">
          <p className="secure-note">WaitHere · Paddlecraft</p>
          <Link
            href="/workspaces"
            className="switch"
            style={{ fontSize: 11, color: "var(--muted)" }}
          >
            ← Back to ERP
          </Link>
        </div>
      </aside>

      {/* ── Top app bar (mobile only) ── */}
      <header className="pc-topbar">
        <div className="pc-topbar-brand">
          {logo ? (
            <img src={logo} alt={name} className="pc-topbar-logo" />
          ) : (
            <span className="pc-topbar-icon">
              <Scissors size={20} aria-hidden="true" />
            </span>
          )}
          <span className="pc-topbar-name">{name}</span>
        </div>
        <div className="pc-topbar-actions">
          {shellData.branches.length > 1 && (
            <BranchSwitcher
              tenantId={tenantId}
              branches={shellData.branches}
              value={
                shellData.branches.some((b) => b.id === selectedBranch)
                  ? selectedBranch
                  : ""
              }
            />
          )}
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

      {/* ── Main content (shared) ── */}
      <div className="main pc-main">
        {/* Desktop topbar */}
        <header className="topbar pc-desktop-topbar">
          <span className="workspace-title">
            {name} <span className="slash">/</span> {pageTitle}
          </span>
          <div className="topbar-actions">
            {shellData.branches.length > 1 && (
              <BranchSwitcher
                tenantId={tenantId}
                branches={shellData.branches}
                value={
                  shellData.branches.some((b) => b.id === selectedBranch)
                    ? selectedBranch
                    : ""
                }
              />
            )}
            <ThemeToggle
              appearance={appearance}
              cookieName="workspace-theme"
            />
            <Link
              href={`/profile?tenantId=${tenantId}`}
              className="profile"
              aria-label="My profile"
            >
              <span className="avatar">{user.slice(0, 1).toUpperCase()}</span>
              {user}
            </Link>
          </div>
        </header>

        {/* Content — rendered ONCE */}
        <main id="main-content" className="content pc-content">
          {children}
        </main>

        <footer className="footer pc-desktop-footer">
          WaitHere Paddlecraft{" "}
          <span>Walk-in salon operations.</span>
        </footer>
      </div>

      {/* ── Bottom tab nav (mobile only) ── */}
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
  );
}

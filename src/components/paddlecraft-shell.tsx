"use client";
import { usePathname } from "next/navigation";
import Link from "next/link";
import type { ReactNode } from "react";
import {
  House,
  ChartNoAxesCombined,
  BookOpen,
  Settings2,
  Scissors,
  ChevronRight,
  CalendarDays,
  Users,
  Activity,
  Bell,
} from "lucide-react";
import type { NavLink } from "@/lib/navigation";
import { SignOutButton } from "./sign-out-button";
import { Avatar, IconTile } from "@/components/ui";

const icons = {
  home: House,
  chart: ChartNoAxesCombined,
  book: BookOpen,
  settings: Settings2,
  calendar: CalendarDays,
  users: Users,
  activity: Activity,
};
export function PaddlecraftShell({
  tenantId,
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
  const current = links.find(
    (l) => pathname === l.href || pathname.startsWith(`${l.href}/`),
  );
  const settingsHref = `/t/${tenantId}/paddlecraft-settings`;
  // WaitHere mobile: bottom tab bar shows the five primary tabs only
  const mobileSections = new Set([
    "paddlecraft-home",
    "paddlecraft-bookings",
    "paddlecraft-appointments",
    "paddlecraft-analytics",
    "paddlecraft-settings",
  ]);
  const mobileLinks = links.filter((l) => mobileSections.has(l.section));
  const renderLink = (l: NavLink, mobile = false) => {
    const Icon = icons[l.icon as keyof typeof icons] ?? House;
    const active = current?.href === l.href;
    if (mobile) {
      return (
        <Link
          key={l.href}
          href={l.href}
          className={`pc-mobile-link${active ? " active" : ""}`}
          aria-current={active ? "page" : undefined}
        >
          <span className="pc-nav-icon-wrap">
            <Icon size={21} strokeWidth={active ? 2 : 1.7} aria-hidden="true" />
          </span>
          <span className="pc-nav-label">{l.label}</span>
        </Link>
      );
    }
    return (
      <Link
        key={l.href}
        href={l.href}
        className={`sidebar-link${active ? " active" : ""}`}
        aria-current={active ? "page" : undefined}
      >
        <Icon size={17} strokeWidth={1.6} aria-hidden="true" />
        <span>{l.label}</span>
      </Link>
    );
  };
  return (
    <div className="shell pc-shell wh-shell">
      <a className="pc-skip" href="#main-content">
        Skip to content
      </a>
      <aside className="sidebar pc-sidebar wh-sidebar">
        {/* Brand header card with dark green scissors logo tile */}
        <Link
          href={`/t/${tenantId}/paddlecraft-home`}
          className="wh-brand-card"
        >
          <div className="wh-brand-logo-tile">
            <Scissors size={16} strokeWidth={2} />
          </div>
          <span className="wh-brand-text">
            {logo ? (
              <img src={logo} alt={name} className="sidebar-logo-img" />
            ) : (
              <span className="wh-salon-name">{name}</span>
            )}
            <span className="wh-brand-sub">WaitHere · Paddlecraft</span>
          </span>
          <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" className="wh-brand-chevron" aria-hidden="true">
            <path d="M19 9l-7 7-7-7"/>
          </svg>
        </Link>
        
        <p className="wh-workspace-label">WORKSPACE</p>
        <nav className="wh-sidebar-nav" aria-label="Primary">
          {links.map((l) => renderLink(l))}
        </nav>
        
        {/* Bottom user footer card */}
        <div className="wh-sidebar-footer">
          <div className="wh-user-card">
            <Avatar variant="brand" initial={user} size={34} />
            <span className="wh-user-info">
              <span className="wh-user-name">{user}</span>
              <span className="wh-user-role">Owner</span>
            </span>
            <SignOutButton />
          </div>
        </div>
      </aside>
      
      <div className="main pc-main wh-main">
        {/* WaitHere mobile header (< 768px only) */}
        <header className="whm-topbar">
          <Link href={`/t/${tenantId}/paddlecraft-home`} className="whm-topbar-brand">
            <span className="whm-topbar-logo" aria-hidden="true">
              <Scissors size={15} strokeWidth={2} />
            </span>
            <span className="whm-topbar-text">
              <span className="whm-topbar-name">{name}</span>
              <span className="whm-topbar-live">
                <i aria-hidden="true" />
                Live on Customer App
              </span>
            </span>
          </Link>
          <div className="whm-topbar-actions">
            <button type="button" className="whm-icon-btn" aria-label="Notifications">
              <Bell size={18} strokeWidth={1.8} />
            </button>
            <Link href={settingsHref} aria-label={`Account settings for ${user}`} className="whm-topbar-avatar">
              <Avatar variant="brand" initial={user} size={34} />
            </Link>
          </div>
        </header>
        {/* Top bar with breadcrumb, Live pill, bell, avatar */}
        <header className="wh-topbar">
          <div className="wh-topbar-left">
            <nav className="wh-breadcrumbs" aria-label="Breadcrumb">
              <span className="wh-breadcrumb-item">{name}</span>
              <ChevronRight size={14} aria-hidden="true" className="wh-breadcrumb-sep" />
              <span className="wh-breadcrumb-item">{current?.label ?? "Workspace"}</span>
            </nav>
            <span className="wh-live-pill">
              <span className="wh-live-dot"></span>
              Live on Customer App
            </span>
          </div>
          
          {/* Mobile centred page title */}
          <span className="pc-topbar-title" aria-hidden="true" suppressHydrationWarning>
            {current?.label ?? name}
          </span>
          
          <div className="wh-topbar-actions">
            <button type="button" className="wh-icon-btn" aria-label="Notifications">
              <Bell size={18} strokeWidth={1.6} />
            </button>
            <Link
              href={settingsHref}
              aria-label={`Account settings for ${user}`}
            >
              <Avatar variant="brand" initial={user} size={34} />
            </Link>
          </div>
        </header>
        
        <main id="main-content" tabIndex={-1} className="content pc-content wh-content">
          {children}
        </main>
      </div>
      
      <nav className="pc-bottom-nav" aria-label="Mobile navigation">
        {mobileLinks.map((l) => renderLink(l, true))}
      </nav>
    </div>
  );
}

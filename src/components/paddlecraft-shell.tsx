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
            <Icon size={22} strokeWidth={1.6} aria-hidden="true" />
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
          <span className="wh-logo-tile">
            <Scissors size={20} strokeWidth={2} aria-hidden="true" />
          </span>
          <span className="wh-brand-text">
            {logo ? (
              <img src={logo} alt={name} className="sidebar-logo-img" />
            ) : (
              <span className="wh-salon-name">{name}</span>
            )}
            <span className="wh-brand-sub">WaitHere</span>
          </span>
        </Link>
        
        <p className="wh-workspace-label">WORKSPACE</p>
        <nav className="wh-sidebar-nav" aria-label="Primary">
          {links.filter(l => l.section !== 'paddlecraft-settings').map((l) => renderLink(l))}
        </nav>
        
        {/* Bottom user footer card */}
        <div className="wh-sidebar-footer">
          <div className="wh-user-card">
            <span className="wh-user-avatar" aria-hidden="true">
              {user.charAt(0).toUpperCase()}
            </span>
            <span className="wh-user-info">
              <span className="wh-user-name">{user}</span>
              <span className="wh-user-role">Owner</span>
            </span>
          </div>
          <SignOutButton />
        </div>
      </aside>
      
      <div className="main pc-main wh-main">
        {/* Top bar with breadcrumb, Live pill, bell, avatar */}
        <header className="wh-topbar">
          <nav className="wh-breadcrumbs" aria-label="Breadcrumb">
            <span className="wh-breadcrumb-item">{name}</span>
            <ChevronRight size={14} aria-hidden="true" className="wh-breadcrumb-sep" />
            <span className="wh-breadcrumb-item">{current?.label ?? "Workspace"}</span>
          </nav>
          
          {/* Mobile centred page title */}
          <span className="pc-topbar-title" aria-hidden="true" suppressHydrationWarning>
            {current?.label ?? name}
          </span>
          
          <div className="wh-topbar-actions">
            <span className="wh-live-pill">
              <span className="wh-live-dot"></span>
              Live on Customer App
            </span>
            <button type="button" className="wh-icon-btn" aria-label="Notifications">
              <Bell size={18} strokeWidth={1.6} />
            </button>
            <Link
              href={settingsHref}
              aria-label={`Account settings for ${user}`}
              className="wh-user-avatar wh-user-avatar--topbar"
            >
              {user.charAt(0).toUpperCase()}
            </Link>
            <span className="pc-mobile-signout">
              <SignOutButton iconOnly />
            </span>
          </div>
        </header>
        
        <main id="main-content" tabIndex={-1} className="content pc-content wh-content">
          {children}
        </main>
      </div>
      
      <nav className="pc-bottom-nav" aria-label="Mobile navigation">
        {links.filter(l => l.section !== 'paddlecraft-settings').map((l) => renderLink(l, true))}
      </nav>
    </div>
  );
}

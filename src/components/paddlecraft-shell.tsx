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
    <div className="shell pc-shell">
      <a className="pc-skip" href="#main-content">
        Skip to content
      </a>
      <aside className="sidebar pc-sidebar">
        <Link
          href={`/t/${tenantId}/paddlecraft-home`}
          className="sidebar-brand"
        >
          <span className="sidebar-brand-mark">
            <Scissors size={18} aria-hidden="true" />
          </span>
          <span className="sidebar-brand-text">
            {logo ? (
              <img src={logo} alt={name} className="sidebar-logo-img" />
            ) : (
              <span className="sidebar-name">{name}</span>
            )}
            <span className="sidebar-sub">WaitHere · Paddlecraft</span>
          </span>
        </Link>
        <p className="sidebar-section-label">Workspace</p>
        <nav className="sidebar-nav" aria-label="Primary">
          {links.map((l) => renderLink(l))}
        </nav>
        <div className="sidebar-footer">
          <Link href={settingsHref} className="sidebar-user">
            <span className="sidebar-avatar" aria-hidden="true">
              {user.charAt(0).toUpperCase()}
            </span>
            <span className="sidebar-user-name">
              {user}
              <small>My account</small>
            </span>
            <Settings2 size={15} aria-hidden="true" />
          </Link>
          <SignOutButton />
        </div>
      </aside>
      <div className="main pc-main">
        <header className="pc-workspace-header">
          <nav className="pc-breadcrumbs" aria-label="Breadcrumb">
            <Link href={`/t/${tenantId}/paddlecraft-home`} className="pc-brand-link">{name}</Link>
            <ChevronRight size={14} aria-hidden="true" />
            <span aria-current="page">{current?.label ?? "Workspace"}</span>
          </nav>
          {/* Mobile centred page title */}
          <span className="pc-topbar-title" aria-hidden="true" suppressHydrationWarning>
            {current?.label ?? name}
          </span>
          <div className="pc-header-account">
            <Link
              href={settingsHref}
              aria-label={`Account settings for ${user}`}
              className="sidebar-avatar"
            >
              {user.charAt(0).toUpperCase()}
            </Link>
            <span className="pc-mobile-signout">
              <SignOutButton iconOnly />
            </span>
          </div>
        </header>
        <main id="main-content" tabIndex={-1} className="content pc-content">
          {children}
        </main>
      </div>
      <nav className="pc-bottom-nav" aria-label="Mobile navigation">
        {links.map((l) => renderLink(l, true))}
      </nav>
    </div>
  );
}

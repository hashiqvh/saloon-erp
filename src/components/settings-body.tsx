"use client";
import { useState } from "react";
import { SettingsShell } from "./settings-shell";
import { ServicesPanel } from "./settings-services-panel";
import { StaffPanel } from "./settings-staff-panel";
import { BusinessSettingsPanel } from "./settings-business-panel";
import { WhatsAppPanel } from "./settings-whatsapp-panel";
import { PasswordPanel } from "./settings-password-panel";
import type { operate } from "@/app/operations-actions";
import type { AppearancePicker } from "./appearance-picker";
import type { Form } from "./form";
import { Switch } from "@heroui/react";

type Op = typeof operate;

interface Service {
  id: string; name: string; arabicName: string; category: string;
  serviceFee: string | number | { toString(): string };
  durationMinutes: number; active: boolean; publicVisible: boolean;
}
interface Employee {
  id: string; name: string; jobTitle: string; branchId: string;
  phone: string; email: string; active: boolean;
}
interface Branch {
  id: string; name: string; address: string; phone: string; active: boolean;
  minWaitMinutes: number;
}
interface BookingSettingsData {
  branchId: string;
  onlineBookingEnabled: boolean;
  advanceDays: number;
  sameDayEnabled: boolean;
  slotIntervalMinutes: number;
  bufferMinutes: number;
  autoConfirm: boolean;
}
interface SalonHours { id: string; branchId: string; openMinute: number; closeMinute: number; closedWeekdays: number[]; }
interface Tenant { name: string; arabicName: string; phone: string; email: string; address: string; footer: string; color: string; slug: string; whatsapp: string | null; customDomain: string | null; }

function NavIcon({ d }: { d: string }) {
  return (
    <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
      <path d={d} />
    </svg>
  );
}

const SECTIONS = [
  /* ── SALON group ── */
  { id: "profile",    label: "Salon profile",        icon: <NavIcon d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" />,                                                                              group: "salon" },
  { id: "business",   label: "Business",             icon: <NavIcon d="M19 21V5a2 2 0 0 0-2-2H7a2 2 0 0 0-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-2 10v-5a1 1 0 0 1 1-1h2a1 1 0 0 1 1 1v5m-4 0h4" />,  group: "salon" },
  { id: "booking",    label: "Opening hours",        icon: <NavIcon d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,                                                                                   group: "salon" },
  { id: "services",   label: "Services & prices",    icon: <NavIcon d="M9 5H7a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2h-2M9 5a2 2 0 0 0 2 2h2a2 2 0 0 0 2-2M9 5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2m-6 9l2 2 4-4" />, group: "salon" },
  { id: "staff",      label: "Staff",                icon: <NavIcon d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm10 10v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" />, group: "salon" },
  /* ── BOOKINGS & DISPLAY group ── */
  { id: "walk-ins",   label: "Auto accept walk-ins", icon: <NavIcon d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z" />,                                             group: "bookings", hasToggle: true, toggleDefault: true },
  { id: "avg-svc",    label: "Average service time", icon: <NavIcon d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />,                                                                               group: "bookings" },
  { id: "hide-sales", label: "Hide sales on home",   icon: <NavIcon d="M17.94 17.94A10.07 10.07 0 0 1 12 20c-7 0-11-8-11-8a18.45 18.45 0 0 1 5.06-5.94M9.9 4.24A9.12 9.12 0 0 1 12 4c7 0 11 8 11 8a18.5 18.5 0 0 1-2.16 3.19m-6.72-1.07a3 3 0 1 1-4.24-4.24" />, group: "bookings", hasToggle: true, toggleDefault: true },
  /* ── MESSAGING group ── */
  { id: "sms",        label: "Customer SMS alerts",  icon: <NavIcon d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,                                                           group: "messaging", hasToggle: true, toggleDefault: true },
  { id: "appearance", label: "Notifications",        icon: <NavIcon d="M18 8A6 6 0 0 0 6 8c0 7-3 9-3 9h18s-3-2-3-9M13.73 21a2 2 0 0 1-3.46 0" />,                                                   group: "messaging" },
  { id: "whatsapp",   label: "WhatsApp",             icon: <NavIcon d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" />,                                                             group: "messaging" },
  /* ── ONLINE & ACCOUNT group ── */
  { id: "public",     label: "Public website",       icon: <NavIcon d="M21 12a9 9 0 0 1-9 9m9-9a9 9 0 0 0-9-9m9 9H3m9 9a9 9 0 0 1-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9" />, group: "online" },
  { id: "language",   label: "Language",             icon: <NavIcon d="M21 12a9 9 0 0 1-9 9m9-9a9 9 0 0 0-9-9m9 9H3m9 9a9 9 0 0 1-9-9m9 9c1.657 0 3-4.03 3-9s-1.343-9-3-9m0 18c-1.657 0-3-4.03-3-9s1.343-9 3-9" />, group: "online" },
  { id: "account",    label: "Account & security",   icon: <NavIcon d="M12 2a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM6 20v-1a6 6 0 0 1 12 0v1" />,                                                               group: "online" },
  { id: "help",       label: "Help & support",       icon: <NavIcon d="M12 22c5.523 0 10-4.477 10-10S17.523 2 12 2 2 6.477 2 12s4.477 10 10 10zM9.09 9a3 3 0 0 1 5.83 1c0 2-3 3-3 3M12 17h.01" />,   group: "online" },
];

export function SettingsBody({
  tenantId,
  tenant,
  branches,
  hours,
  services,
  employees,
  bookingSettings,
  userEmail,
  userAppearance,
  operate,
  AppearancePickerNode,
  ProfileFormNode,
}: {
  tenantId: string;
  tenant: Tenant;
  branches: Branch[];
  hours: SalonHours[];
  services: Service[];
  employees: Employee[];
  bookingSettings: BookingSettingsData[];
  userEmail: string;
  userAppearance: string;
  operate: Op;
  AppearancePickerNode: React.ReactNode;
  ProfileFormNode: React.ReactNode;
}) {
  const defaultBranchId = branches[0]?.id ?? "";

  return (
    <SettingsShell sections={SECTIONS} defaultSection="profile" userEmail={userEmail} userName={tenant.name} tenantName={tenant.name}>
      {(active) => (
        <>
          {active === "profile" && (
            <div className="wh-salon-profile-page">
              {/* Header row with title + actions */}
              <div className="wh-profile-header">
                <div>
                  <h2 className="wh-profile-title">Salon profile</h2>
                  <p className="wh-profile-subtitle">Name and contact information shown on the WaitHere Customer App</p>
                </div>
                <div className="wh-profile-header-actions">
                  <button type="button" className="wh-btn-secondary">Discard</button>
                  <button type="submit" form="profile-form" className="wh-btn-primary">Save changes</button>
                </div>
              </div>

              {/* 3-card layout */}
              <form id="profile-form" method="post" action="/api/operate" className="wh-profile-form">
                <input type="hidden" name="op" value="branding.save" />
                <input type="hidden" name="tenantId" value={tenantId} />

                {/* Card 1: Identity & branding */}
                <div className="wh-profile-card">
                  <div className="wh-card-header">
                    <div className="wh-card-icon-tile">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                        <path d="M12 2l3.09 6.26L22 9.27l-5 4.87 1.18 6.88L12 17.77l-6.18 3.25L7 14.14 2 9.27l6.91-1.01L12 2z"/>
                      </svg>
                    </div>
                    <span className="wh-card-title">Identity & branding</span>
                  </div>

                  {/* Logo row */}
                  <div className="wh-profile-row wh-profile-logo-row">
                    <div className="wh-logo-preview-tile">
                      <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="1.8" aria-hidden="true">
                        <path d="M9.75 17L9 20l-1 1h8l-1-1-.75-3M3 13h18M5 17h14a2 2 0 002-2V5a2 2 0 00-2-2H5a2 2 0 00-2 2v10a2 2 0 002 2z"/>
                      </svg>
                    </div>
                    <div className="wh-logo-info">
                      <span className="wh-field-label">Salon logo</span>
                      <span className="wh-field-hint">PNG or JPG, max 2MB</span>
                    </div>
                    <button type="button" className="wh-btn-soft-green">Upload logo</button>
                  </div>

                  {/* 3-column grid */}
                  <div className="wh-profile-row wh-profile-grid-3">
                    <div className="wh-field">
                      <label className="wh-field-label">Salon name</label>
                      <input type="text" name="name" defaultValue={tenant.name} className="wh-input" required />
                    </div>
                    <div className="wh-field">
                      <label className="wh-field-label">Name (secondary language)</label>
                      <input type="text" name="arabicName" defaultValue={tenant.arabicName} className="wh-input" placeholder="Arabic / other" />
                    </div>
                    <div className="wh-field">
                      <label className="wh-field-label">Brand color</label>
                      <div className="wh-color-row">
                        <div className="wh-color-swatch" style={{ background: tenant.color || "#14533D" }}>
                          <input type="color" name="color" defaultValue={tenant.color || "#14533D"} className="wh-color-input-hidden" />
                        </div>
                        <input type="text" defaultValue={tenant.color || "#14533D"} className="wh-hex-input" placeholder="#14533D" readOnly />
                      </div>
                    </div>
                  </div>

                  {/* Quick presets row */}
                  <div className="wh-quick-presets-row">
                    <span className="wh-presets-label">Quick presets</span>
                    <div className="wh-color-presets-inline">
                      {["#14533D", "#1D2733", "#3B4961", "#16794B", "#6B3A1E"].map((color, i) => (
                        <button
                          key={color}
                          type="button"
                          className={`wh-color-preset-dot${i === 0 ? " wh-color-preset-dot--selected" : ""}`}
                          style={{ background: color }}
                          aria-label={`Set brand color to ${color}`}
                        >
                          {i === 0 && (
                            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="white" strokeWidth="3" aria-hidden="true">
                              <polyline points="20 6 9 17 4 12"/>
                            </svg>
                          )}
                        </button>
                      ))}
                    </div>
                    <span className="wh-presets-selected">Forest green · selected</span>
                  </div>
                </div>

                {/* Card 2: Contact & location */}
                <div className="wh-profile-card">
                  <div className="wh-card-header">
                    <div className="wh-card-icon-tile">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                        <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/>
                      </svg>
                    </div>
                    <span className="wh-card-title">Contact & location</span>
                  </div>

                  <div className="wh-profile-row wh-profile-grid-3">
                    <div className="wh-field">
                      <label className="wh-field-label">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" className="wh-field-icon">
                          <path d="M22 16.92v3a2 2 0 01-2.18 2 19.79 19.79 0 01-8.63-3.07 19.5 19.5 0 01-6-6 19.79 19.79 0 01-3.07-8.67A2 2 0 014.11 2h3a2 2 0 012 1.72 12.84 12.84 0 00.7 2.81 2 2 0 01-.45 2.11L8.09 9.91a16 16 0 006 6l1.27-1.27a2 2 0 012.11-.45 12.84 12.84 0 002.81.7A2 2 0 0122 16.92z"/>
                        </svg>
                        Phone
                      </label>
                      <input type="tel" name="phone" defaultValue={tenant.phone} className="wh-input" placeholder="+91 98765 43210" />
                    </div>
                    <div className="wh-field">
                      <label className="wh-field-label">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" className="wh-field-icon">
                          <path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/>
                        </svg>
                        Email
                      </label>
                      <input type="email" name="email" defaultValue={tenant.email} className="wh-input" placeholder="contact@salon.com" />
                    </div>
                    <div className="wh-field">
                      <label className="wh-field-label">
                        <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true" className="wh-field-icon">
                          <path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0118 0z"/><circle cx="12" cy="10" r="3"/>
                        </svg>
                        Address
                      </label>
                      <input type="text" name="address" defaultValue={tenant.address} className="wh-input" placeholder="123 Main Street, City" />
                    </div>
                  </div>
                </div>

                {/* Card 3: Booking policy & terms */}
                <div className="wh-profile-card">
                  <div className="wh-card-header">
                    <div className="wh-card-icon-tile">
                      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" aria-hidden="true">
                        <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/>
                      </svg>
                    </div>
                    <span className="wh-card-title">Booking policy & terms</span>
                  </div>

                  <div className="wh-profile-row">
                    <div className="wh-field wh-field-full">
                      <label className="wh-field-label">Footer / Terms & conditions</label>
                      <span className="wh-field-hint">Displayed on your public booking page and customer receipts</span>
                      <textarea
                        name="footer"
                        defaultValue={tenant.footer}
                        className="wh-textarea"
                        placeholder="Enter your cancellation policy, terms of service, or other important information..."
                        rows={4}
                        maxLength={600}
                      />
                      <span className="wh-char-counter">
                        {tenant.footer.length} / 600
                      </span>
                    </div>
                  </div>
                </div>
              </form>
            </div>
          )}

          {active === "business" && (
            <BusinessSettingsPanel
              tenantId={tenantId}
              branches={branches}
              hours={hours}
              operate={operate}
              defaultBranchId={defaultBranchId}
            />
          )}

          {(active === "booking" || active === "avg-svc") && (
            <BookingSettingsPanel
              tenantId={tenantId}
              branches={branches}
              bookingSettings={bookingSettings}
              operate={operate}
              defaultBranchId={defaultBranchId}
            />
          )}

          {active === "services" && (
            <ServicesPanel
              tenantId={tenantId}
              services={services}
              operate={operate}
            />
          )}

          {active === "staff" && (
            <StaffPanel
              tenantId={tenantId}
              employees={employees}
              branches={branches}
              operate={operate}
              defaultBranchId={defaultBranchId}
            />
          )}

          {(active === "appearance" || active === "walk-ins" || active === "sms" || active === "hide-sales" || active === "notifications" || active === "language" || active === "help") && (
            <div>
              <div className="fr-page-head">
                <div>
                  <h2 className="fr-page-head-title">Appearance</h2>
                  <p className="fr-page-head-sub">Choose your preferred colour scheme for this device</p>
                </div>
              </div>
              {AppearancePickerNode}
            </div>
          )}

          {active === "whatsapp" && (
            <WhatsAppPanel
              tenantId={tenantId}
              whatsapp={tenant.whatsapp ?? ""}
              operate={operate}
            />
          )}

          {active === "public" && (
            <PublicSitePanel
              tenantId={tenantId}
              slug={tenant.slug}
              customDomain={tenant.customDomain}
              operate={operate}
            />
          )}

          {active === "account" && (
            <PasswordPanel
              tenantId={tenantId}
              email={userEmail}
              operate={operate}
            />
          )}
        </>
      )}
    </SettingsShell>
  );
}

// ── Public Site panel ──────────────────────────────────────────────────────

function PublicSitePanel({
  tenantId,
  slug,
  customDomain,
  operate,
}: {
  tenantId: string;
  slug: string;
  customDomain: string | null;
  operate: Op;
}) {
  const [domain, setDomain] = useState(customDomain ?? "");
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);
  const websiteUrl = `${typeof window !== "undefined" ? window.location.origin : ""}/${slug}`;
  const customUrl = customDomain ? `https://${customDomain}` : null;

  async function saveDomain() {
    setSaving(true);
    setMsg(null);
    const f = new FormData();
    f.append("tenantId", tenantId);
    f.append("op", "domain.save");
    f.append("customDomain", domain.trim().toLowerCase());
    const result = await operate({}, f);
    setSaving(false);
    if ("success" in result) setMsg({ kind: "ok", text: (result as { success: string }).success });
    else setMsg({ kind: "err", text: "error" in result ? (result as { error: string }).error : "Save failed" });
  }

  return (
    <div>
      <div className="fr-page-head">
        <div>
          <h2 className="fr-page-head-title">Public Website & App</h2>
          <p className="fr-page-head-sub">Your salon&apos;s public website and WaitHere live bookings page</p>
        </div>
      </div>

      {/* Website link */}
      <div className="fr-section">
        <h3 className="fr-section-title">Your salon website</h3>
        <div className="fr-row fr-row--single" style={{ maxWidth: 500 }}>
          <div className="fr-field">
            <span className="fr-label">Website URL (slug)</span>
            <a href={websiteUrl} target="_blank" rel="noopener noreferrer"
              style={{ fontSize: 13, color: "var(--ink-blue-5, var(--brand))", wordBreak: "break-all", fontWeight: 500 }}>
              {websiteUrl}
            </a>
            <span className="fr-hint">Share this link with your customers</span>
          </div>
          {customUrl && (
            <div className="fr-field">
              <span className="fr-label">Custom domain</span>
              <a href={customUrl} target="_blank" rel="noopener noreferrer"
                style={{ fontSize: 13, color: "var(--ink-blue-5, var(--brand))", wordBreak: "break-all", fontWeight: 500 }}>
                {customUrl}
              </a>
            </div>
          )}
          <div className="fr-field">
            <span className="fr-label">WaitHere API (JSON)</span>
            <a href={`/api/waithere/${slug}`} target="_blank" rel="noopener noreferrer"
              style={{ fontSize: 13, color: "var(--ink-blue-5, var(--brand))", wordBreak: "break-all" }}>
              /api/waithere/{slug}
            </a>
          </div>
          <div className="fr-field">
            <span className="fr-label">Slug</span>
            <code style={{ fontSize: 13, background: "var(--surface-gray-2)", padding: "4px 8px", borderRadius: 5 }}>{slug}</code>
          </div>
        </div>
      </div>

      {/* Custom domain */}
      <div className="fr-section">
        <h3 className="fr-section-title">Custom domain</h3>
        <div className="fr-row fr-row--single" style={{ maxWidth: 440 }}>
          <div className="fr-field">
            <label className="fr-label" htmlFor="customDomainInput">Your domain</label>
            <input
              id="customDomainInput"
              className="fr-input"
              type="text"
              placeholder="e.g. salon.mysalon.com or mysalon.com"
              value={domain}
              onChange={(e) => setDomain(e.target.value)}
            />
            <span className="fr-hint">Leave blank to remove the custom domain</span>
          </div>
        </div>
        {msg && (
          <div className={`fr-alert fr-alert--${msg.kind === "ok" ? "success" : "error"}`} style={{ maxWidth: 440 }}>
            {msg.text}
          </div>
        )}
        <button className="fr-btn" onClick={saveDomain} disabled={saving}>
          {saving ? "Saving…" : "Save domain"}
        </button>
      </div>

      {/* DNS instructions */}
      <div className="fr-alert fr-alert--info">
        <strong>How to connect a custom domain</strong>
        <ol style={{ marginTop: 8, paddingLeft: 18, lineHeight: 1.8, fontSize: 13 }}>
          <li>Enter your domain above and click <strong>Save domain</strong></li>
          <li>In your domain registrar (e.g. GoDaddy, Cloudflare, Namecheap), add a <strong>CNAME record</strong>:</li>
          <li>
            <div className="tenant-domain-settings">
              <span style={{ fontWeight: 600 }}>Name / Host:</span>{" "}
              <code className="domain-record-value">{domain || "your-subdomain"}</code>
              <br />
              <span style={{ fontWeight: 600 }}>Value / Target:</span>{" "}
              <code className="domain-record-value">cname.vercel-dns.com</code>
            </div>
          </li>
          <li>Add this domain to your <strong>Vercel project</strong> → Settings → Domains</li>
          <li>DNS propagates within a few minutes</li>
        </ol>
        <br />
        <strong>Service visibility:</strong> go to <strong>Services</strong> to toggle which services appear on the website.
      </div>
    </div>
  );
}

// ── Booking Settings Panel ─────────────────────────────────────────────────────

function BookingSettingsPanel({
  tenantId,
  branches,
  bookingSettings,
  operate,
  defaultBranchId,
}: {
  tenantId: string;
  branches: Branch[];
  bookingSettings: BookingSettingsData[];
  operate: Op;
  defaultBranchId: string;
}) {
  const [activeBranchId, setActiveBranchId] = useState(defaultBranchId);
  const existing = bookingSettings.find((b) => b.branchId === activeBranchId);

  const [onlineEnabled, setOnlineEnabled]   = useState(existing?.onlineBookingEnabled ?? true);
  const [advanceDays,   setAdvanceDays]     = useState(String(existing?.advanceDays ?? 7));
  const [sameDay,       setSameDay]         = useState(existing?.sameDayEnabled ?? true);
  const [slotInterval,  setSlotInterval]    = useState(String(existing?.slotIntervalMinutes ?? 30));
  const [buffer,        setBuffer]          = useState(String(existing?.bufferMinutes ?? 5));
  const [autoConfirm,   setAutoConfirm]     = useState(existing?.autoConfirm ?? true);
  const [saving,        setSaving]          = useState(false);
  const [msg,           setMsg]             = useState<{ kind: "ok" | "err"; text: string } | null>(null);

  function handleBranchChange(bid: string) {
    setActiveBranchId(bid);
    const e = bookingSettings.find((b) => b.branchId === bid);
    setOnlineEnabled(e?.onlineBookingEnabled ?? true);
    setAdvanceDays(String(e?.advanceDays ?? 7));
    setSameDay(e?.sameDayEnabled ?? true);
    setSlotInterval(String(e?.slotIntervalMinutes ?? 30));
    setBuffer(String(e?.bufferMinutes ?? 5));
    setAutoConfirm(e?.autoConfirm ?? true);
    setMsg(null);
  }

  async function save() {
    setSaving(true); setMsg(null);
    const f = new FormData();
    f.append("tenantId", tenantId);
    f.append("op", "bookingSettings.save");
    f.append("branchId", activeBranchId);
    f.append("onlineBookingEnabled", String(onlineEnabled));
    f.append("advanceDays", advanceDays);
    f.append("sameDayEnabled", String(sameDay));
    f.append("slotIntervalMinutes", slotInterval);
    f.append("bufferMinutes", buffer);
    f.append("autoConfirm", String(autoConfirm));
    const result = await operate({}, f);
    setSaving(false);
    if ("success" in result) setMsg({ kind: "ok", text: (result as { success: string }).success });
    else setMsg({ kind: "err", text: "error" in result ? (result as { error: string }).error : "Save failed" });
  }

  return (
    <div className="bs-panel">
      {/* Branch tabs */}
      {branches.length > 1 && (
        <div className="biz-branch-tabs" style={{ marginBottom: 16 }}>
          {branches.map((b) => (
            <button
              key={b.id}
              type="button"
              className={`biz-branch-tab${activeBranchId === b.id ? " biz-branch-tab--active" : ""}`}
              onClick={() => handleBranchChange(b.id)}
            >
              <span className="biz-branch-tab-name">{b.name}</span>
            </button>
          ))}
        </div>
      )}

      {/* ── Online booking ── */}
      <div className="bs-card">
        <div className="bs-row">
          <div className="bs-row-info">
            <span className="bs-row-label">Online booking</span>
            <span className="bs-row-sub">Accept bookings from the public page</span>
          </div>
          <Switch
            isSelected={onlineEnabled}
            onChange={setOnlineEnabled}
            aria-label="Online booking"
            className="wh-switch"
          >
            <Switch.Content><Switch.Control><Switch.Thumb /></Switch.Control></Switch.Content>
          </Switch>
        </div>
      </div>

      {/* ── Same-day booking ── */}
      <div className="bs-card">
        <div className="bs-row">
          <div className="bs-row-info">
            <span className="bs-row-label">Same-day booking</span>
            <span className="bs-row-sub">Allow bookings for today</span>
          </div>
          <Switch
            isSelected={sameDay}
            onChange={setSameDay}
            aria-label="Same-day booking"
            className="wh-switch"
          >
            <Switch.Content><Switch.Control><Switch.Thumb /></Switch.Control></Switch.Content>
          </Switch>
        </div>
      </div>

      {/* ── Booking confirmation ── */}
      <div className="bs-card">
        <div className="bs-row">
          <div className="bs-row-info">
            <span className="bs-row-label">Auto-confirm bookings</span>
            <span className="bs-row-sub">Approve walk-ins automatically</span>
          </div>
          <Switch
            isSelected={autoConfirm}
            onChange={setAutoConfirm}
            aria-label="Auto-confirm bookings"
            className="wh-switch"
          >
            <Switch.Content><Switch.Control><Switch.Thumb /></Switch.Control></Switch.Content>
          </Switch>
        </div>
      </div>

      {/* ── Advance booking window ── */}
      <div className="bs-card">
        <span className="bs-card-label">Advance booking window</span>
        <div className="bs-pill-row">
          {["1","3","7","14","30"].map((d) => (
            <button
              key={d}
              type="button"
              className={`bs-pill${advanceDays === d ? " bs-pill--active" : ""}`}
              onClick={() => setAdvanceDays(d)}
            >{d} day{d !== "1" ? "s" : ""}</button>
          ))}
        </div>
      </div>

      {/* ── Slot interval ── */}
      <div className="bs-card">
        <span className="bs-card-label">Slot interval</span>
        <div className="bs-pill-row">
          {[["15","15 min"],["30","30 min"],["60","1 hour"]].map(([v,l]) => (
            <button
              key={v}
              type="button"
              className={`bs-pill${slotInterval === v ? " bs-pill--active" : ""}`}
              onClick={() => setSlotInterval(v)}
            >{l}</button>
          ))}
        </div>
      </div>

      {/* ── Buffer between appointments ── */}
      <div className="bs-card">
        <span className="bs-card-label">Buffer between appointments</span>
        <div className="bs-pill-row">
          {[["0","None"],["5","5 min"],["10","10 min"],["15","15 min"]].map(([v,l]) => (
            <button
              key={v}
              type="button"
              className={`bs-pill${buffer === v ? " bs-pill--active" : ""}`}
              onClick={() => setBuffer(v)}
            >{l}</button>
          ))}
        </div>
      </div>

      {msg && (
        <div className={`bs-msg bs-msg--${msg.kind}`}>{msg.text}</div>
      )}

      <button className="bs-save-btn" onClick={save} disabled={saving}>
        {saving ? "Saving…" : "Save settings"}
      </button>
    </div>
  );
}

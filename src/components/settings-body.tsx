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
  { id: "profile",   label: "Salon profile",      icon: <NavIcon d="M3 9l9-7 9 7v11a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2z" /> },
  { id: "business",  label: "Business Settings",  icon: <NavIcon d="M12 2a10 10 0 1 0 0 20 10 10 0 0 0 0-20zm0 5v7l4 2" /> },
  { id: "booking",   label: "Booking Settings",   icon: <NavIcon d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 0 0 2-2V7a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v12a2 2 0 0 0 2 2z" /> },
  { id: "services",  label: "Services",           icon: <NavIcon d="M20.84 4.61a5.5 5.5 0 0 0-7.78 0L12 5.67l-1.06-1.06a5.5 5.5 0 0 0-7.78 7.78l1.06 1.06L12 21.23l7.78-7.78 1.06-1.06a5.5 5.5 0 0 0 0-7.78z" /> },
  { id: "staff",     label: "Staff",              icon: <NavIcon d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zm10 10v-2a4 4 0 0 0-3-3.87M16 3.13a4 4 0 0 1 0 7.75" /> },
  { id: "appearance",label: "Appearance",         icon: <NavIcon d="M12 2a10 10 0 0 1 0 20 5 5 0 0 1 0-10 5 5 0 0 0 0-10" /> },
  { id: "whatsapp",  label: "WhatsApp",           icon: <NavIcon d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z" /> },
  { id: "public",    label: "Public app",         icon: <NavIcon d="M3 12l2-2m0 0l7-7 7 7M5 10v10a1 1 0 0 0 1 1h3m10-11l2 2m-2-2v10a1 1 0 0 0-1 1h-3m-6 0a1 1 0 0 0 1-1v-4a1 1 0 0 0-1-1h-4a1 1 0 0 0-1 1v4a1 1 0 0 0 1 1m6 0h-6" /> },
  { id: "account",   label: "Account",            icon: <NavIcon d="M12 2a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM6 20v-1a6 6 0 0 1 12 0v1" /> },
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
    <SettingsShell sections={SECTIONS} defaultSection="profile">
      {(active) => (
        <>
          {active === "profile" && (
            <div>
              <div className="fr-page-head">
                <div>
                  <h2 className="fr-page-head-title">Salon profile</h2>
                  <p className="fr-page-head-sub">Name and contact information shown on the WaitHere Customer App</p>
                </div>
              </div>
              {ProfileFormNode}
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

          {active === "booking" && (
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

          {active === "appearance" && (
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
          <p className="fr-page-head-sub">Your salon&apos;s public website and WaitHere live queue page</p>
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

  const [onlineEnabled, setOnlineEnabled] = useState(existing?.onlineBookingEnabled ?? true);
  const [advanceDays, setAdvanceDays] = useState(String(existing?.advanceDays ?? 7));
  const [sameDay, setSameDay] = useState(existing?.sameDayEnabled ?? true);
  const [slotInterval, setSlotInterval] = useState(String(existing?.slotIntervalMinutes ?? 30));
  const [buffer, setBuffer] = useState(String(existing?.bufferMinutes ?? 5));
  const [autoConfirm, setAutoConfirm] = useState(existing?.autoConfirm ?? true);
  const [saving, setSaving] = useState(false);
  const [msg, setMsg] = useState<{ kind: "ok" | "err"; text: string } | null>(null);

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
    setSaving(true);
    setMsg(null);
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

  const toggleStyle = (active: boolean): React.CSSProperties => ({
    display: "inline-flex", alignItems: "center", gap: 8, cursor: "pointer",
    padding: "8px 14px", borderRadius: 8,
    border: `1.5px solid ${active ? "var(--brand, #34363a)" : "#d6d3d1"}`,
    background: active ? "var(--brand, #34363a)" : "#fff",
    color: active ? "#fff" : "#57534e", fontWeight: 600, fontSize: 13,
    fontFamily: "inherit", transition: "all 0.15s",
  });

  return (
    <div>
      <div className="fr-page-head">
        <div>
          <h2 className="fr-page-head-title">Booking Settings</h2>
          <p className="fr-page-head-sub">Configure online appointment booking for each branch</p>
        </div>
      </div>

      {/* Branch tabs */}
      {branches.length > 1 && (
        <div style={{ display: "flex", gap: 8, marginBottom: 24, flexWrap: "wrap" }}>
          {branches.map((b) => (
            <button
              key={b.id}
              type="button"
              onClick={() => handleBranchChange(b.id)}
              style={{
                padding: "7px 14px", borderRadius: 8, fontFamily: "inherit",
                fontSize: 13, fontWeight: 600, cursor: "pointer",
                border: `1.5px solid ${activeBranchId === b.id ? "var(--brand)" : "var(--line)"}`,
                background: activeBranchId === b.id ? "var(--brand)" : "var(--surface)",
                color: activeBranchId === b.id ? "#fff" : "var(--muted)",
              }}
            >
              {b.name}
            </button>
          ))}
        </div>
      )}

      <div className="fr-section">
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 20, maxWidth: 560 }}>
          {/* Online booking toggle */}
          <div className="fr-field" style={{ gridColumn: "1 / -1" }}>
            <span className="fr-label">Online booking</span>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" style={toggleStyle(onlineEnabled)} onClick={() => setOnlineEnabled(true)}>
                <span style={{ width: 8, height: 8, borderRadius: "50%", background: onlineEnabled ? "#4ade80" : "rgba(255,255,255,0.4)", display: "inline-block" }} />
                Enabled
              </button>
              <button type="button" style={toggleStyle(!onlineEnabled)} onClick={() => setOnlineEnabled(false)}>
                Disabled
              </button>
            </div>
          </div>

          {/* Advance window */}
          <div className="fr-field">
            <label className="fr-label" htmlFor="bs-advance">Advance booking window (days)</label>
            <input id="bs-advance" className="fr-input" type="number" min="1" max="60" value={advanceDays} onChange={(e) => setAdvanceDays(e.target.value)} />
          </div>

          {/* Same-day */}
          <div className="fr-field">
            <span className="fr-label">Same-day booking</span>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" style={toggleStyle(sameDay)} onClick={() => setSameDay(true)}>On</button>
              <button type="button" style={toggleStyle(!sameDay)} onClick={() => setSameDay(false)}>Off</button>
            </div>
          </div>

          {/* Slot interval */}
          <div className="fr-field">
            <label className="fr-label" htmlFor="bs-slot">Slot interval (minutes)</label>
            <select id="bs-slot" className="fr-input" value={slotInterval} onChange={(e) => setSlotInterval(e.target.value)}>
              <option value="15">15 min</option>
              <option value="30">30 min</option>
              <option value="60">60 min</option>
            </select>
          </div>

          {/* Buffer */}
          <div className="fr-field">
            <label className="fr-label" htmlFor="bs-buffer">Buffer between appointments (minutes)</label>
            <input id="bs-buffer" className="fr-input" type="number" min="0" max="60" value={buffer} onChange={(e) => setBuffer(e.target.value)} />
          </div>

          {/* Auto-confirm */}
          <div className="fr-field" style={{ gridColumn: "1 / -1" }}>
            <span className="fr-label">Booking confirmation</span>
            <div style={{ display: "flex", gap: 8 }}>
              <button type="button" style={toggleStyle(autoConfirm)} onClick={() => setAutoConfirm(true)}>Automatic</button>
              <button type="button" style={toggleStyle(!autoConfirm)} onClick={() => setAutoConfirm(false)}>Manual</button>
            </div>
          </div>
        </div>

        {msg && (
          <div className={`fr-alert fr-alert--${msg.kind === "ok" ? "success" : "error"}`} style={{ maxWidth: 560, marginTop: 16 }}>
            {msg.text}
          </div>
        )}
        <button className="fr-btn" onClick={save} disabled={saving} style={{ marginTop: 16 }}>
          {saving ? "Saving…" : "Save booking settings"}
        </button>
      </div>
    </div>
  );
}

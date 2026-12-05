"use client";
import { useState, useEffect, useCallback } from "react";

const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];

function minToTimeStr(m: number) {
  const h = Math.floor(m / 60);
  const min = m % 60;
  const ampm = h < 12 ? "AM" : "PM";
  const h12 = h % 12 || 12;
  return `${h12}:${min.toString().padStart(2, "0")} ${ampm}`;
}

interface Branch {
  id: string;
  name: string;
  address: string;
  phone: string;
  minWaitMinutes: number;
  hours: {
    openMinute: number;
    closeMinute: number;
    closedWeekdays: number[];
  } | null;
}

interface QueueData {
  status: "open" | "closed" | string;
  queueWaiting: number;
  estimatedWaitMinutes: number;
  reopenAt: string | null;
  closedReason: string;
}

function useQueuePolling(slug: string, branchId?: string) {
  const [data, setData] = useState<QueueData | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchQueue = useCallback(async () => {
    try {
      const url = `/api/waithere/${slug}${branchId ? `?branch=${branchId}` : ""}`;
      const res = await fetch(url, { cache: "no-store" });
      if (res.ok) {
        const json = await res.json();
        setData({
          status: json.status,
          queueWaiting: json.queueWaiting,
          estimatedWaitMinutes: json.estimatedWaitMinutes,
          reopenAt: json.reopenAt,
          closedReason: json.closedReason,
        });
      }
    } catch {
      // silent
    } finally {
      setLoading(false);
    }
  }, [slug, branchId]);

  useEffect(() => {
    fetchQueue();
    const interval = setInterval(fetchQueue, 30_000);
    return () => clearInterval(interval);
  }, [fetchQueue]);

  return { data, loading };
}

function StatusPill({ status }: { status: string }) {
  const isOpen = status === "open";
  return (
    <span
      style={{
        display: "inline-flex",
        alignItems: "center",
        gap: 6,
        padding: "4px 12px",
        borderRadius: 999,
        fontSize: 12,
        fontWeight: 600,
        letterSpacing: "0.06em",
        background: isOpen ? "#dcfce7" : "#fee2e2",
        color: isOpen ? "#166534" : "#991b1b",
        border: `1px solid ${isOpen ? "#bbf7d0" : "#fecaca"}`,
      }}
    >
      <span
        style={{
          width: 6,
          height: 6,
          borderRadius: "50%",
          background: isOpen ? "#16a34a" : "#dc2626",
          boxShadow: isOpen ? "0 0 0 2px rgba(22,163,74,0.3)" : undefined,
          animation: isOpen ? "pulse 2s infinite" : undefined,
        }}
      />
      {isOpen ? "Open now" : "Closed"}
    </span>
  );
}

function QueueCard({ slug, branch }: { slug: string; branch: Branch }) {
  const { data, loading } = useQueuePolling(slug, branch.id);
  const isOpen = data?.status === "open";

  return (
    <div
      style={{
        background: "#fff",
        border: "1px solid #e5e7eb",
        borderRadius: 16,
        padding: "24px 28px",
        display: "flex",
        flexDirection: "column",
        gap: 16,
        boxShadow: "0 1px 3px rgba(0,0,0,0.06), 0 4px 16px rgba(0,0,0,0.04)",
      }}
    >
      <div style={{ display: "flex", justifyContent: "space-between", alignItems: "flex-start", gap: 12, flexWrap: "wrap" }}>
        <div>
          <div style={{ fontWeight: 700, fontSize: 15, color: "#0c0a09", marginBottom: 2 }}>{branch.name}</div>
          {branch.address && (
            <div style={{ fontSize: 12, color: "#78716c" }}>{branch.address}</div>
          )}
        </div>
        {loading ? (
          <span style={{ fontSize: 12, color: "#a8a29e" }}>Loading…</span>
        ) : (
          <StatusPill status={data?.status ?? "closed"} />
        )}
      </div>

      {!loading && data && (
        <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 12 }}>
          <div
            style={{
              background: isOpen ? "#f0fdf4" : "#fafaf9",
              border: `1px solid ${isOpen ? "#bbf7d0" : "#e7e5e4"}`,
              borderRadius: 10,
              padding: "14px 16px",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 28, fontWeight: 800, color: isOpen ? "#166534" : "#a8a29e", lineHeight: 1 }}>
              {data.queueWaiting}
            </div>
            <div style={{ fontSize: 11, color: "#78716c", marginTop: 4, fontWeight: 500 }}>
              in queue
            </div>
          </div>
          <div
            style={{
              background: isOpen ? "#fffbeb" : "#fafaf9",
              border: `1px solid ${isOpen ? "#fde68a" : "#e7e5e4"}`,
              borderRadius: 10,
              padding: "14px 16px",
              textAlign: "center",
            }}
          >
            <div style={{ fontSize: 28, fontWeight: 800, color: isOpen ? "#92400e" : "#a8a29e", lineHeight: 1 }}>
              {data.estimatedWaitMinutes > 0 ? `~${data.estimatedWaitMinutes}` : "—"}
            </div>
            <div style={{ fontSize: 11, color: "#78716c", marginTop: 4, fontWeight: 500 }}>
              min wait
            </div>
          </div>
        </div>
      )}

      {!loading && data && !isOpen && data.closedReason && (
        <p style={{ fontSize: 12, color: "#78716c", margin: 0 }}>{data.closedReason}</p>
      )}
      {!loading && data && !isOpen && data.reopenAt && (
        <p style={{ fontSize: 12, color: "#78716c", margin: 0 }}>
          Reopens at{" "}
          {new Date(data.reopenAt).toLocaleTimeString("en-AE", {
            hour: "2-digit",
            minute: "2-digit",
            hour12: true,
            timeZone: "Asia/Dubai",
          })}
        </p>
      )}

      <div style={{ fontSize: 11, color: "#a8a29e", display: "flex", alignItems: "center", gap: 4 }}>
        <span style={{ width: 6, height: 6, borderRadius: "50%", background: "#a8a29e", display: "inline-block" }} />
        Updates every 30 seconds
      </div>
    </div>
  );
}

export function SalonWebsite({
  tenant,
  branches,
  servicesByCategory,
}: {
  tenant: {
    name: string;
    arabicName: string;
    email: string;
    phone: string;
    address: string;
    color: string;
    footer: string;
    whatsapp: string | null;
    slug: string;
  };
  branches: Branch[];
  servicesByCategory: Record<string, { id: string; name: string; arabicName: string; category: string; durationMinutes: number; serviceFee: { toString(): string } }[]>;
}) {
  const [menuOpen, setMenuOpen] = useState(false);
  const brand = tenant.color || "#1c1917";

  const categories = Object.keys(servicesByCategory);
  const hasServices = categories.length > 0;
  const whatsappLink = tenant.whatsapp
    ? `https://wa.me/${tenant.whatsapp.replace(/\D/g, "")}`
    : null;

  return (
    <>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Bodoni+Moda:ital,wght@0,400;0,600;0,700;1,400&family=Jost:wght@300;400;500;600&display=swap');
        *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
        html { scroll-behavior: smooth; }
        body { font-family: 'Jost', system-ui, sans-serif; background: #fafaf9; color: #1c1917; }
        @keyframes pulse { 0%,100%{opacity:1} 50%{opacity:0.4} }
        @keyframes fadeUp { from{opacity:0;transform:translateY(16px)} to{opacity:1;transform:translateY(0)} }
        .sw-fade-up { animation: fadeUp 0.6s ease both; }
        .sw-nav-link { font-size:13px; font-weight:500; color:#57534e; text-decoration:none; letter-spacing:0.04em; transition:color 0.15s; }
        .sw-nav-link:hover { color:#1c1917; }
        .sw-btn { display:inline-flex; align-items:center; justify-content:center; gap:8px; padding:12px 24px; border-radius:8px; font-family:inherit; font-size:14px; font-weight:600; letter-spacing:0.03em; cursor:pointer; transition:all 0.2s; border:none; text-decoration:none; }
        .sw-btn-primary { background:var(--brand); color:#fff; }
        .sw-btn-primary:hover { opacity:0.88; transform:translateY(-1px); }
        .sw-btn-ghost { background:transparent; color:#1c1917; border:1.5px solid #d6d3d1; }
        .sw-btn-ghost:hover { border-color:#1c1917; background:#f5f5f4; }
        .sw-section { max-width:1080px; margin:0 auto; padding:0 24px; }
        .sw-service-row { display:flex; align-items:center; justify-content:space-between; gap:16px; padding:16px 0; border-bottom:1px solid #f5f5f4; }
        .sw-service-row:last-child { border-bottom:none; }
        .sw-service-row:hover { background:#fafaf9; margin:0 -16px; padding:16px; border-radius:8px; border-bottom-color:transparent; }
        @media(max-width:640px) {
          .sw-hero-title { font-size: clamp(2.2rem, 10vw, 4rem) !important; }
          .sw-hours-grid { grid-template-columns: 1fr !important; }
          .sw-queue-grid { grid-template-columns: 1fr !important; }
        }
      `}</style>

      <div style={{ "--brand": brand } as React.CSSProperties}>

        {/* ── Navbar ───────────────────────────────────────────────────── */}
        <nav style={{
          position: "sticky", top: 0, zIndex: 100,
          background: "rgba(250,250,249,0.92)",
          backdropFilter: "blur(12px)",
          borderBottom: "1px solid #e7e5e4",
          padding: "0 24px",
        }}>
          <div style={{
            maxWidth: 1080, margin: "0 auto",
            display: "flex", alignItems: "center",
            justifyContent: "space-between",
            height: 60,
          }}>
            <div>
              <span style={{ fontFamily: "'Bodoni Moda', serif", fontWeight: 700, fontSize: 18, color: "#1c1917", letterSpacing: "-0.01em" }}>
                {tenant.name}
              </span>
              {tenant.arabicName && (
                <span style={{ fontSize: 13, color: "#78716c", marginLeft: 10, direction: "rtl" }}>{tenant.arabicName}</span>
              )}
            </div>
            <div style={{ display: "flex", gap: 24, alignItems: "center" }}>
              <a href="#queue" className="sw-nav-link" style={{ display: "none" }}>Queue</a>
              {hasServices && <a href="#services" className="sw-nav-link">Services</a>}
              {branches.length > 0 && <a href="#hours" className="sw-nav-link">Hours</a>}
              <a href="#contact" className="sw-nav-link">Contact</a>
              {whatsappLink && (
                <a href={whatsappLink} target="_blank" rel="noopener noreferrer"
                  className="sw-btn sw-btn-primary"
                  style={{ padding: "8px 18px", fontSize: 13 }}>
                  WhatsApp
                </a>
              )}
            </div>
          </div>
        </nav>

        {/* ── Hero ─────────────────────────────────────────────────────── */}
        <section style={{
          minHeight: "88vh",
          display: "flex",
          flexDirection: "column",
          justifyContent: "center",
          padding: "80px 24px 60px",
          background: `linear-gradient(160deg, #fafaf9 0%, #f5f5f4 100%)`,
          borderBottom: "1px solid #e7e5e4",
          position: "relative",
          overflow: "hidden",
        }}>
          {/* Brand accent bar */}
          <div style={{
            position: "absolute", top: 0, left: 0, right: 0, height: 3,
            background: brand,
          }} />

          <div style={{ maxWidth: 1080, margin: "0 auto", width: "100%" }}>
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 60, alignItems: "center" }}>
              <div className="sw-fade-up">
                <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", color: "#78716c", textTransform: "uppercase", marginBottom: 20 }}>
                  Walk-in Welcome
                </p>
                <h1
                  className="sw-hero-title"
                  style={{
                    fontFamily: "'Bodoni Moda', serif",
                    fontSize: "clamp(2.8rem, 5vw, 4.5rem)",
                    fontWeight: 700,
                    lineHeight: 1.1,
                    letterSpacing: "-0.02em",
                    color: "#0c0a09",
                    marginBottom: 24,
                  }}
                >
                  {tenant.name}
                </h1>
                {tenant.arabicName && (
                  <p style={{ fontSize: 20, color: "#78716c", marginBottom: 16, direction: "rtl", fontFamily: "serif" }}>
                    {tenant.arabicName}
                  </p>
                )}
                {tenant.address && (
                  <p style={{ fontSize: 15, color: "#57534e", lineHeight: 1.6, maxWidth: 400, marginBottom: 32 }}>
                    {tenant.address}
                  </p>
                )}
                <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                  <a href="#queue" className="sw-btn sw-btn-primary">
                    Check queue
                  </a>
                  {hasServices && (
                    <a href="#services" className="sw-btn sw-btn-ghost">
                      View services
                    </a>
                  )}
                </div>
              </div>

              {/* Live queue preview on hero */}
              <div className="sw-fade-up" style={{ animationDelay: "0.15s" }}>
                {branches.slice(0, 1).map((b) => (
                  <QueueCard key={b.id} slug={tenant.slug} branch={b} />
                ))}
              </div>
            </div>
          </div>
        </section>

        {/* ── Live Queue Status ─────────────────────────────────────────── */}
        {branches.length > 1 && (
          <section id="queue" style={{ padding: "72px 24px", background: "#fff", borderBottom: "1px solid #e7e5e4" }}>
            <div className="sw-section">
              <div style={{ marginBottom: 40 }}>
                <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", color: "#78716c", textTransform: "uppercase", marginBottom: 8 }}>Live status</p>
                <h2 style={{ fontFamily: "'Bodoni Moda', serif", fontSize: "clamp(1.8rem, 3vw, 2.6rem)", fontWeight: 700, letterSpacing: "-0.01em", color: "#0c0a09" }}>
                  Current queue
                </h2>
              </div>
              <div className="sw-queue-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(300px, 1fr))", gap: 20 }}>
                {branches.map((b) => (
                  <QueueCard key={b.id} slug={tenant.slug} branch={b} />
                ))}
              </div>
            </div>
          </section>
        )}

        {/* ── Services ─────────────────────────────────────────────────── */}
        {hasServices && (
          <section id="services" style={{ padding: "72px 24px", borderBottom: "1px solid #e7e5e4" }}>
            <div className="sw-section">
              <div style={{ marginBottom: 40 }}>
                <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", color: "#78716c", textTransform: "uppercase", marginBottom: 8 }}>What we offer</p>
                <h2 style={{ fontFamily: "'Bodoni Moda', serif", fontSize: "clamp(1.8rem, 3vw, 2.6rem)", fontWeight: 700, letterSpacing: "-0.01em", color: "#0c0a09" }}>
                  Services
                </h2>
              </div>
              {categories.map((cat) => (
                <div key={cat} style={{ marginBottom: 48 }}>
                  <h3 style={{ fontSize: 13, fontWeight: 700, letterSpacing: "0.1em", color: "#78716c", textTransform: "uppercase", marginBottom: 8, paddingBottom: 8, borderBottom: "2px solid " + brand }}>
                    {cat}
                  </h3>
                  <div>
                    {servicesByCategory[cat].map((s) => {
                      const fee = Number(s.serviceFee.toString());
                      return (
                        <div key={s.id} className="sw-service-row">
                          <div style={{ flex: 1 }}>
                            <span style={{ fontWeight: 600, fontSize: 15, color: "#1c1917" }}>{s.name}</span>
                            {s.arabicName && (
                              <span style={{ fontSize: 13, color: "#78716c", marginLeft: 10, direction: "rtl" }}>{s.arabicName}</span>
                            )}
                          </div>
                          <div style={{ display: "flex", alignItems: "center", gap: 20, flexShrink: 0 }}>
                            <span style={{ fontSize: 13, color: "#78716c" }}>{s.durationMinutes} min</span>
                            {fee > 0 && (
                              <span style={{ fontWeight: 700, fontSize: 15, color: "#1c1917" }}>
                                AED {fee.toLocaleString("en-AE")}
                              </span>
                            )}
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* ── Business Hours ────────────────────────────────────────────── */}
        {branches.some((b) => b.hours) && (
          <section id="hours" style={{ padding: "72px 24px", background: "#fff", borderBottom: "1px solid #e7e5e4" }}>
            <div className="sw-section">
              <div style={{ marginBottom: 40 }}>
                <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", color: "#78716c", textTransform: "uppercase", marginBottom: 8 }}>When to visit</p>
                <h2 style={{ fontFamily: "'Bodoni Moda', serif", fontSize: "clamp(1.8rem, 3vw, 2.6rem)", fontWeight: 700, letterSpacing: "-0.01em", color: "#0c0a09" }}>
                  Business hours
                </h2>
              </div>
              <div className="sw-hours-grid" style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(280px, 1fr))", gap: 24 }}>
                {branches.filter((b) => b.hours).map((b) => {
                  const h = b.hours!;
                  const today = new Date().getDay();
                  return (
                    <div key={b.id} style={{
                      border: "1px solid #e7e5e4", borderRadius: 14, overflow: "hidden",
                      boxShadow: "0 1px 3px rgba(0,0,0,0.04)",
                    }}>
                      <div style={{ background: brand, padding: "14px 20px" }}>
                        <div style={{ fontWeight: 700, fontSize: 14, color: "#fff" }}>{b.name}</div>
                        {b.address && <div style={{ fontSize: 12, color: "rgba(255,255,255,0.75)", marginTop: 2 }}>{b.address}</div>}
                      </div>
                      <div style={{ padding: "16px 20px" }}>
                        <div style={{ marginBottom: 12 }}>
                          <span style={{ fontSize: 13, fontWeight: 600, color: "#1c1917" }}>
                            {minToTimeStr(h.openMinute)} – {minToTimeStr(h.closeMinute)}
                          </span>
                        </div>
                        <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                          {DAYS.map((d, i) => {
                            const isClosed = h.closedWeekdays.includes(i);
                            const isToday = i === today;
                            return (
                              <span key={d} style={{
                                fontSize: 11, fontWeight: 600,
                                padding: "3px 8px", borderRadius: 5,
                                background: isClosed ? "#fef2f2" : isToday ? brand : "#f5f5f4",
                                color: isClosed ? "#b91c1c" : isToday ? "#fff" : "#57534e",
                                border: `1px solid ${isClosed ? "#fecaca" : isToday ? brand : "#e7e5e4"}`,
                                textDecoration: isClosed ? "line-through" : "none",
                              }}>{d}</span>
                            );
                          })}
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>
          </section>
        )}

        {/* ── Contact ───────────────────────────────────────────────────── */}
        <section id="contact" style={{ padding: "72px 24px" }}>
          <div className="sw-section">
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 60, alignItems: "start" }}>
              <div>
                <p style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.14em", color: "#78716c", textTransform: "uppercase", marginBottom: 8 }}>Find us</p>
                <h2 style={{ fontFamily: "'Bodoni Moda', serif", fontSize: "clamp(1.8rem, 3vw, 2.6rem)", fontWeight: 700, letterSpacing: "-0.01em", color: "#0c0a09", marginBottom: 24 }}>
                  Get in touch
                </h2>
                <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
                  {tenant.address && (
                    <ContactRow icon="📍" label="Visit us" value={tenant.address} />
                  )}
                  {tenant.phone && (
                    <ContactRow icon="📞" label="Call" value={tenant.phone} href={`tel:${tenant.phone}`} />
                  )}
                  {tenant.email && (
                    <ContactRow icon="✉" label="Email" value={tenant.email} href={`mailto:${tenant.email}`} />
                  )}
                  {tenant.whatsapp && (
                    <ContactRow icon="💬" label="WhatsApp" value={tenant.whatsapp} href={whatsappLink ?? undefined} />
                  )}
                </div>
              </div>
              <div>
                <div style={{
                  background: "#f5f5f4", border: "1px solid #e7e5e4", borderRadius: 16,
                  padding: "32px", textAlign: "center",
                }}>
                  <div style={{
                    width: 64, height: 64, borderRadius: 16,
                    background: brand, margin: "0 auto 20px",
                    display: "flex", alignItems: "center", justifyContent: "center",
                    fontSize: 28, fontFamily: "'Bodoni Moda', serif", fontWeight: 700, color: "#fff",
                  }}>
                    {tenant.name[0]}
                  </div>
                  <h3 style={{ fontFamily: "'Bodoni Moda', serif", fontSize: 22, fontWeight: 700, color: "#0c0a09", marginBottom: 8 }}>
                    {tenant.name}
                  </h3>
                  {branches.map((b) => (
                    <p key={b.id} style={{ fontSize: 13, color: "#78716c", marginBottom: 4 }}>{b.name}</p>
                  ))}
                  {whatsappLink && (
                    <a href={whatsappLink} target="_blank" rel="noopener noreferrer"
                      className="sw-btn sw-btn-primary"
                      style={{ marginTop: 20, width: "100%", justifyContent: "center" }}>
                      Message on WhatsApp
                    </a>
                  )}
                </div>
              </div>
            </div>
          </div>
        </section>

        {/* ── Footer ───────────────────────────────────────────────────── */}
        <footer style={{
          borderTop: "1px solid #e7e5e4",
          padding: "28px 24px",
          background: "#fafaf9",
        }}>
          <div style={{ maxWidth: 1080, margin: "0 auto", display: "flex", justifyContent: "space-between", alignItems: "center", flexWrap: "wrap", gap: 12 }}>
            <span style={{ fontFamily: "'Bodoni Moda', serif", fontWeight: 700, fontSize: 15, color: "#1c1917" }}>
              {tenant.name}
            </span>
            {tenant.footer && (
              <span style={{ fontSize: 12, color: "#a8a29e" }}>{tenant.footer}</span>
            )}
            <span style={{ fontSize: 12, color: "#a8a29e" }}>
              Powered by <strong style={{ color: "#78716c" }}>WaitHere</strong>
            </span>
          </div>
        </footer>
      </div>
    </>
  );
}

function ContactRow({ icon, label, value, href }: { icon: string; label: string; value: string; href?: string }) {
  return (
    <div style={{ display: "flex", gap: 14, alignItems: "flex-start" }}>
      <span style={{ fontSize: 18, flexShrink: 0, marginTop: 1 }}>{icon}</span>
      <div>
        <div style={{ fontSize: 11, fontWeight: 700, letterSpacing: "0.08em", color: "#78716c", textTransform: "uppercase", marginBottom: 2 }}>{label}</div>
        {href ? (
          <a href={href} style={{ fontSize: 14, color: "#1c1917", fontWeight: 500, textDecoration: "none" }}
            onMouseEnter={(e) => (e.currentTarget.style.textDecoration = "underline")}
            onMouseLeave={(e) => (e.currentTarget.style.textDecoration = "none")}>
            {value}
          </a>
        ) : (
          <span style={{ fontSize: 14, color: "#1c1917", fontWeight: 500 }}>{value}</span>
        )}
      </div>
    </div>
  );
}

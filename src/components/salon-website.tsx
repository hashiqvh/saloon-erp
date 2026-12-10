"use client";

import { useEffect, useState, type CSSProperties } from "react";
import {
  ArrowUpRight,
  ArrowRight,
  Scissors,
  Menu,
  X,
  Phone,
  MapPin,
  Clock,
  Users,
  MessageCircle,
  ChevronRight,
} from "lucide-react";
import type { WebsiteSettings } from "@/lib/website-settings";
import { SalonTransformations } from "./salon-transformations";
import styles from "./salon-website.module.css";
import { SalonBookingFlow, type BookingService, type BookingBranch } from "./salon-booking-flow";

const HERO =
  "https://framerusercontent.com/images/6qFMrA7vReWmLSggr88d46kY9U.webp?scale-down-to=2048";
const STUDIO =
  "https://framerusercontent.com/images/33WoD3f26gBX3vN4OCYmTjNY1zI.webp?scale-down-to=1024";
const DAYS = ["Sun", "Mon", "Tue", "Wed", "Thu", "Fri", "Sat"];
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
interface Service {
  id: string;
  name: string;
  arabicName: string;
  category: string;
  durationMinutes: number;
  serviceFee: string;
}
interface Tenant {
  name: string;
  arabicName: string;
  email: string;
  phone: string;
  address: string;
  color: string;
  footer: string;
  whatsapp: string | null;
  slug: string;
}
interface Queue {
  status: string;
  bookingsWaiting: number;
  estimatedWaitMinutes: number;
  closedReason: string;
}
function time(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}
function phoneHref(value: string) {
  return `tel:${value.replace(/[^\d+]/g, "")}`;
}

export function SalonWebsite({
  tenant,
  branches,
  servicesByCategory,
  settings,
}: {
  tenant: Tenant;
  branches: Branch[];
  servicesByCategory: Record<string, Service[]>;
  settings: WebsiteSettings;
}) {
  const [branchId, setBranchId] = useState(branches[0]?.id ?? "");
  const branch = branches.find((b) => b.id === branchId);
  const [queue, setQueue] = useState<Queue | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [menu, setMenu] = useState(false);
  const [all, setAll] = useState(false);
  const [photo, setPhoto] = useState(0);
  useEffect(() => {
    if (!branchId) return;
    const controller = new AbortController();
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    setQueue(null);
    setError(false);
    async function refresh() {
      try {
        const res = await fetch(
          `/api/waithere/${encodeURIComponent(tenant.slug)}?branch=${encodeURIComponent(branchId)}`,
          { cache: "no-store", signal: controller.signal },
        );
        if (!res.ok) throw Error();
        const data = await res.json();
        if (active) {
          setQueue(data);
          setError(false);
        }
      } catch {
        if (active) setError(true);
      } finally {
        if (active) timer = setTimeout(refresh, 30000);
      }
    }
    void refresh();
    return () => {
      active = false;
      controller.abort();
      clearTimeout(timer);
    };
  }, [tenant.slug, branchId, retry]);
  const services = Object.values(servicesByCategory).flat();
  const photos = [settings.heroImage || HERO, ...settings.gallery];
  const phone = branch?.phone || tenant.phone;
  const address = branch?.address || tenant.address;
  const whatsapp = tenant.whatsapp?.replace(/\D/g, "");
  const booking = whatsapp
    ? `https://wa.me/${whatsapp}`
    : phone
      ? phoneHref(phone)
      : "#contact";
  const price = (v: string) =>
    new Intl.NumberFormat(settings.currency === "INR" ? "en-IN" : "en-AE", {
      style: "currency",
      currency: settings.currency,
      minimumFractionDigits: 0,
      maximumFractionDigits: 2,
    }).format(Number(v));
  return (
    <div className={styles.site}>
      <div className={styles.container}>
        <header className={styles.header}>
          <a href="#home" className={styles.identity}>
            <span className={styles.logo}>
              <Scissors size={29} />
            </span>
            <span>
              <h1>{tenant.name}</h1>
              <p>{tenant.arabicName || "Grooming & personal care"}</p>
            </span>
          </a>
          <button
            className={styles.menuButton}
            aria-label={menu ? "Close menu" : "Open menu"}
            aria-expanded={menu}
            aria-controls="salon-navigation"
            onClick={() => setMenu(!menu)}
          >
            {menu ? <X /> : <Menu />}
          </button>
        </header>
        {menu && (
          <nav
            id="salon-navigation"
            className={styles.navigation}
            aria-label="Salon navigation"
          >
            {[
              ["Live bookings", "home"],
              ["Services", "services"],
              ["Opening hours", "hours"],
              ["Contact", "contact"],
            ].map(([label, id]) => (
              <a key={id} href={`#${id}`} onClick={() => setMenu(false)}>
                {label}
                <ChevronRight size={16} />
              </a>
            ))}
          </nav>
        )}
        <main id="home">
          {branches.length > 1 && (
            <label className={styles.branchSelect}>
              Choose a branch
              <select
                value={branchId}
                onChange={(e) => setBranchId(e.target.value)}
              >
                {branches.map((b) => (
                  <option key={b.id} value={b.id}>
                    {b.name}
                  </option>
                ))}
              </select>
            </label>
          )}
          <section aria-label="Live bookings">
            <div className={styles.statusRow}>
              <span
                className={`${styles.status} ${queue?.status === "open" && !error ? styles.open : ""}`}
              >
                <span aria-hidden="true">●</span>
                {error
                  ? "Status unavailable"
                  : !branch
                    ? "No active branch"
                    : !queue
                      ? "Checking status…"
                      : queue.status === "open"
                        ? "Open now"
                        : "Currently closed"}
              </span>
              {branch?.hours && (
                <span className={styles.today}>
                  {time(branch.hours.openMinute)} –{" "}
                  {time(branch.hours.closeMinute)}
                </span>
              )}
            </div>
            <div className={styles.queuePanel} aria-live="polite">
              <div className={styles.numbers}>
                <div>
                  <Users size={23} />
                  <span>
                    <strong>
                      {error || !queue ? "—" : queue.bookingsWaiting}
                    </strong>
                    <small>People waiting</small>
                  </span>
                </div>
                <div>
                  <Clock size={23} />
                  <span>
                    <strong>
                      {!error && queue?.status === "open" ? (
                        <>
                          {queue.estimatedWaitMinutes}
                          <em> min</em>
                        </>
                      ) : (
                        "—"
                      )}
                    </strong>
                    <small>Estimated wait</small>
                  </span>
                </div>
              </div>
              <div className={styles.queueNote}>
                {error ? (
                  <button onClick={() => setRetry((v) => v + 1)}>
                    Retry live status <ArrowRight size={15} />
                  </button>
                ) : (
                  <>
                    <Clock size={15} />
                    <span>
                      {!branch
                        ? "Contact the salon for availability."
                        : !queue
                          ? "Loading the latest queue…"
                          : queue.status === "open"
                            ? "Live estimate · refreshes every 30 seconds"
                            : queue.closedReason ||
                              "Check opening hours before your visit."}
                    </span>
                  </>
                )}
              </div>
            </div>
          </section>
          <section
            className={styles.photoSection}
            aria-label="Salon photographs"
          >
            <img
              src={photos[photo] ?? photos[0]}
              alt={
                settings.heroImage || photo > 0
                  ? `${tenant.name} photograph ${photo + 1}`
                  : "Salon interior inspiration"
              }
              fetchPriority="high"
            />
            {photos.length > 1 && (
              <div className={styles.dots}>
                {photos.map((_, i) => (
                  <button
                    key={i}
                    aria-label={`Show photo ${i + 1}`}
                    aria-pressed={photo === i}
                    onClick={() => setPhoto(i)}
                  />
                ))}
              </div>
            )}
          </section>
          <nav className={styles.quickLinks} aria-label="Contact shortcuts">
            {whatsapp && (
              <a href={booking}>
                <MessageCircle />
                <span>
                  WhatsApp
                  <br />
                  enquiry
                </span>
              </a>
            )}
            {phone && (
              <a href={phoneHref(phone)}>
                <Phone />
                <span>Call us</span>
              </a>
            )}
            {address && (
              <a
                href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(address)}`}
                target="_blank"
                rel="noreferrer"
              >
                <MapPin />
                <span>Location</span>
              </a>
            )}
            <a href="#hours">
              <Clock />
              <span>
                Opening
                <br />
                hours
              </span>
            </a>
          </nav>
          <section id="services" className={styles.services}>
            <div className={styles.sectionTitle}>
              <h2>Our services</h2>
              {services.length > 3 && (
                <button
                  aria-expanded={all}
                  aria-controls="service-list"
                  onClick={() => setAll(!all)}
                >
                  {all ? "Show less" : "View all"}
                  <ChevronRight size={17} />
                </button>
              )}
            </div>
            <div id="service-list" className={styles.serviceList}>
              {(all ? services : services.slice(0, 3)).map((service) => (
                <a
                  className={styles.service}
                  href={
                    whatsapp
                      ? `${booking}?text=${encodeURIComponent(`Hello, I would like to enquire about ${service.name}.`)}`
                      : booking
                  }
                  key={service.id}
                >
                  <span className={styles.serviceIcon}>
                    <Scissors size={23} />
                  </span>
                  <span className={styles.serviceName}>
                    <h3>{service.name}</h3>
                    <small>{service.arabicName || service.category}</small>
                  </span>
                  <span className={styles.servicePrice}>
                    <strong>{price(service.serviceFee)}</strong>
                    <small>~ {service.durationMinutes} min</small>
                  </span>
                </a>
              ))}
            </div>
            {!services.length && (
              <p className={styles.empty}>
                Contact the salon for the latest services and prices.
              </p>
            )}
          </section>
          {settings.transformationsEnabled &&
            settings.transformations.length > 0 && (
              <details className={styles.details}>
                <summary>
                  Before & after
                  <ChevronRight size={18} />
                </summary>
                <SalonTransformations settings={settings} booking={booking} />
              </details>
            )}
          <section id="hours" className={styles.info}>
            <h2>Opening hours</h2>
            {branch?.hours ? (
              <>
                <p>
                  <Clock size={17} />
                  {time(branch.hours.openMinute)} –{" "}
                  {time(branch.hours.closeMinute)}
                </p>
                <p>
                  {branch.hours.closedWeekdays.length
                    ? `Closed on ${branch.hours.closedWeekdays.map((d) => DAYS[d]).join(", ")}`
                    : "Open every day"}
                </p>
              </>
            ) : (
              <p>Contact the salon to confirm opening hours.</p>
            )}
          </section>
          <section id="contact" className={styles.info}>
            <h2>Visit {branch?.name || tenant.name}</h2>
            {address && (
              <p>
                <MapPin size={17} />
                {address}
              </p>
            )}
            {phone && (
              <a href={phoneHref(phone)}>
                <Phone size={17} />
                {phone}
              </a>
            )}
            {tenant.email && (
              <a href={`mailto:${tenant.email}`}>{tenant.email}</a>
            )}
          </section>
        </main>
        {/* ── Booking Flow ────────────────────────────────────────── */}
        {Object.keys(servicesByCategory).length > 0 && (
          <SalonBookingFlow
            slug={tenant.slug}
            services={Object.values(servicesByCategory).flat() as BookingService[]}
            branches={branches.map((b): BookingBranch => ({ id: b.id, name: b.name, address: b.address }))}
            advanceDays={7}
            brand={tenant.color}
          />
        )}
        <footer className={styles.footer}>
          {tenant.footer && <p>{tenant.footer}</p>}
          <span>
            Powered by <strong>WaitHere</strong>
          </span>
        </footer>
      </div>
    </div>
  );
}

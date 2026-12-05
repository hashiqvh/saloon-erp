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
} from "lucide-react";
import type { WebsiteSettings } from "@/lib/website-settings";
import { SalonTransformations } from "./salon-transformations";
import styles from "./salon-website.module.css";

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
  queueWaiting: number;
  estimatedWaitMinutes: number;
  closedReason: string;
}
function time(minutes: number) {
  return `${String(Math.floor(minutes / 60)).padStart(2, "0")}:${String(minutes % 60).padStart(2, "0")}`;
}
function phoneHref(value: string) {
  return `tel:${value.replace(/[^\d+]/g, "")}`;
}

function BranchCard({ branch, slug }: { branch: Branch; slug: string }) {
  const [queue, setQueue] = useState<Queue | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    let timer: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const res = await fetch(
          `/api/waithere/${encodeURIComponent(slug)}?branch=${encodeURIComponent(branch.id)}`,
          { cache: "no-store", signal: controller.signal },
        );
        if (!res.ok) throw new Error("Queue unavailable");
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
  }, [slug, branch.id, retry]);
  return (
    <article className={styles.branch}>
      <div className={styles.branchTop}>
        <MapPin size={20} />
        <span>
          {error
            ? "Status unavailable"
            : !queue
              ? "Checking availability…"
              : queue.status === "open"
                ? "Open now"
                : "Currently closed"}
        </span>
      </div>
      <h3>{branch.name}</h3>
      <p>{branch.address || "Contact the studio for directions."}</p>
      <div className={styles.queue} aria-live="polite">
        {error ? (
          <button onClick={() => setRetry((v) => v + 1)}>
            Refresh live queue <ArrowRight size={16} />
          </button>
        ) : queue ? (
          <>
            <div className={styles.queueNumbers}>
              <div>
                <strong>{queue.queueWaiting}</strong>
                <span>People waiting</span>
              </div>
              <div>
                <strong>
                  {queue.status === "open" ? queue.estimatedWaitMinutes : "—"}
                  <small>{queue.status === "open" ? " min" : ""}</small>
                </strong>
                <span>Estimated wait</span>
              </div>
            </div>
            <span>
              {queue.status === "open"
                ? "Live walk-in queue · updates every 30 seconds"
                : queue.closedReason ||
                  "Currently closed. Queue count shown for reference."}
            </span>
          </>
        ) : (
          <span>Loading live queue…</span>
        )}
      </div>
      {branch.hours && (
        <p className={styles.hours}>
          <Clock size={16} />
          {time(branch.hours.openMinute)}–{time(branch.hours.closeMinute)}
          <br />
          {branch.hours.closedWeekdays.length
            ? `Closed ${branch.hours.closedWeekdays.map((d) => DAYS[d]).join(", ")}`
            : "Open every day"}
        </p>
      )}
      <div className={styles.links}>
        {branch.phone && (
          <a href={phoneHref(branch.phone)}>
            Call studio <ArrowUpRight size={16} />
          </a>
        )}
        {branch.address && (
          <a
            href={`https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(branch.address)}`}
            target="_blank"
            rel="noreferrer"
          >
            Directions <ArrowUpRight size={16} />
          </a>
        )}
      </div>
    </article>
  );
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
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeCategory, setActiveCategory] = useState(
    Object.keys(servicesByCategory).find((category) =>
      /hair|cut/i.test(category),
    ) ??
      Object.keys(servicesByCategory)[0] ??
      "",
  );
  const [photo, setPhoto] = useState(0);
  const images = [settings.heroImage || HERO, ...settings.gallery];
  const whatsapp = tenant.whatsapp?.replace(/\D/g, "");
  const booking = whatsapp
    ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hello ${tenant.name}, I would like to enquire about an appointment.`)}`
    : tenant.phone
      ? phoneHref(tenant.phone)
      : "#contact";
  const categories = Object.keys(servicesByCategory);
  const price = (value: string) =>
    new Intl.NumberFormat(settings.currency === "INR" ? "en-IN" : "en-AE", {
      style: "currency",
      currency: settings.currency,
    }).format(Number(value));
  const firstService = Object.values(servicesByCategory).flat()[0];
  return (
    <div
      className={`${styles.site} ${styles[settings.theme]}`}
      style={{ "--site-accent": settings.accent } as CSSProperties}
    >
      <a className={styles.skip} href="#services">
        Skip to services
      </a>
      <section id="home" className={styles.hero} aria-label="Introduction">
        <img
          className={styles.heroImage}
          src={images[photo]}
          alt={
            settings.heroImage
              ? `${tenant.name} studio`
              : "Salon interior inspiration"
          }
          fetchPriority="high"
        />
        <div className={styles.shade} />
        <header className={styles.header}>
          <a href="#home" className={styles.brand}>
            <Scissors aria-hidden="true" />
            <span>{tenant.name}</span>
          </a>
          <nav
            aria-label="Main navigation"
            className={`${styles.navigation} ${menuOpen ? styles.menuOpen : ""}`}
          >
            {[
              ["Studio", "studio"],
              ["Services", "services"],
              ["Live queue", "visit"],
              ["Contact", "contact"],
            ].map(([label, id]) => (
              <a key={id} href={`#${id}`} onClick={() => setMenuOpen(false)}>
                {label}
              </a>
            ))}
          </nav>
          <a
            className={`${styles.button} ${styles.headerBooking}`}
            href={booking}
          >
            Book a chair <ArrowUpRight size={18} />
          </a>
          <button
            className={styles.menuToggle}
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen(!menuOpen)}
          >
            {menuOpen ? <X /> : <Menu />}
          </button>
        </header>
        <div className={styles.heroContent}>
          <p className={styles.eyebrow}>
            <span>01</span> {tenant.arabicName || "Your neighbourhood salon"}
          </p>
          <h1>{settings.heroTitle || "The art of great hair."}</h1>
          <p className={styles.heroDescription}>
            {settings.heroSubtitle ||
              "A little care. A fresh perspective. Discover services made for you, at your own pace."}
          </p>
          <div className={styles.actions}>
            <a className={styles.button} href={booking}>
              Book a chair <ArrowRight size={18} />
            </a>
            <a className={`${styles.button} ${styles.ghost}`} href="#services">
              Explore services <ArrowRight size={18} />
            </a>
          </div>
          <a className={styles.queueJump} href="#visit">
            Check live token queue <ArrowRight size={18} />
          </a>
          {firstService && (
            <a href="#services" className={styles.featured}>
              <Scissors size={26} />
              <span>
                <small>From our service menu</small>
                <strong>{firstService.name}</strong>
                <small>
                  {firstService.durationMinutes} min ·{" "}
                  {price(firstService.serviceFee)}
                </small>
              </span>
              <ArrowUpRight size={20} />
            </a>
          )}
        </div>
        {images.length > 1 && (
          <div className={styles.photoControls} aria-label="Studio photos">
            {images.map((_, i) => (
              <button
                key={i}
                aria-label={`Show photo ${i + 1}`}
                aria-pressed={photo === i}
                onClick={() => setPhoto(i)}
              >
                {String(i + 1).padStart(2, "0")}
              </button>
            ))}
          </div>
        )}
      </section>
      {categories.length > 0 && (
        <div className={styles.ribbon} aria-label="Service categories">
          {categories.map((c) => (
            <span key={c}>
              {c}
              <Scissors size={17} />
            </span>
          ))}
        </div>
      )}
      <main>
        <section className={`${styles.section} ${styles.visit}`} id="visit">
          <p className={styles.label}>
            <span>02</span> Walk-in availability
          </p>
          <div className={styles.sectionHeading}>
            <h2>Live token queue.</h2>
            <p>
              Check the live queue before you leave. Wait times are estimates
              and refresh every 30 seconds.
            </p>
          </div>
          <div className={styles.branches}>
            {branches.map((branch) => (
              <BranchCard key={branch.id} branch={branch} slug={tenant.slug} />
            ))}
          </div>
          {!branches.length && (
            <p>
              Branch information will be available soon. Contact us to plan your
              visit.
            </p>
          )}
        </section>

        <section className={styles.section} id="studio">
          <p className={styles.label}>
            <span>03</span> The studio
          </p>
          <div className={styles.aboutHeading}>
            <h2>
              {settings.aboutTitle || "One studio. A little time for yourself."}
            </h2>
            <p>
              {settings.aboutText ||
                `Welcome to ${tenant.name}. Explore our treatments, find your nearest branch and get in touch with our team to plan your next visit.`}
            </p>
          </div>
          <div className={styles.studioPhoto}>
            <img
              src={settings.aboutImage || STUDIO}
              alt={
                settings.aboutImage
                  ? `Inside ${tenant.name}`
                  : "Salon consultation inspiration"
              }
              loading="lazy"
            />
            <div>
              <span>{tenant.name}</span>
              <a href="#visit">
                Find your chair <ArrowUpRight size={22} />
              </a>
            </div>
          </div>
        </section>
        <section
          className={`${styles.section} ${styles.serviceSection}`}
          id="services"
        >
          <p className={styles.label}>
            <span>04</span> Service menu
          </p>
          <div className={styles.menuHeading}>
            <h2>
              One menu for <span>every kind of care.</span>
            </h2>
            <p>
              Explore our treatments, timings and prices. Your stylist can help
              you choose the right service and confirm the details before you
              begin.
            </p>
          </div>
          {categories.length ? (
            categories.map((category, index) => (
              <div className={styles.serviceCategory} key={category}>
                <button
                  className={styles.categoryButton}
                  aria-expanded={activeCategory === category}
                  aria-controls={`category-${index}`}
                  onClick={() =>
                    setActiveCategory(
                      activeCategory === category ? "" : category,
                    )
                  }
                >
                  <span>{String(index + 1).padStart(2, "0")}</span>
                  <span className={styles.categoryTitle}>
                    <span className={styles.categoryName}>{category}</span>
                    <span className={styles.serviceTags}>
                      {servicesByCategory[category]
                        .slice(0, 3)
                        .map((service) => (
                          <span key={service.id}>{service.name}</span>
                        ))}
                    </span>
                  </span>
                  <span className={styles.plus}>
                    {activeCategory === category ? "−" : "+"}
                  </span>
                </button>
                <div
                  id={`category-${index}`}
                  hidden={activeCategory !== category}
                >
                  <div className={styles.categoryContent}>
                    <img
                      className={styles.servicePhoto}
                      src={
                        settings.aboutImage ||
                        "https://framerusercontent.com/images/TEftg5TOIaCQUq5AKNrwxyHfpO0.webp?scale-down-to=1024"
                      }
                      alt={
                        settings.aboutImage
                          ? `${tenant.name} services`
                          : "Styling and haircut inspiration"
                      }
                      loading="lazy"
                    />
                    <p className={styles.categoryIntro}>
                      Explore {category.toLowerCase()} services at {tenant.name}
                      . Choose your treatment below and get in touch to plan
                      your visit.
                    </p>
                    <div className={styles.serviceList}>
                      {servicesByCategory[category].map((service) => (
                        <article className={styles.service} key={service.id}>
                          <div>
                            <h4>{service.name}</h4>
                            {service.arabicName && (
                              <p lang="ar" dir="rtl">
                                {service.arabicName}
                              </p>
                            )}
                            <p>{service.durationMinutes} minutes</p>
                          </div>
                          <div>
                            <strong>{price(service.serviceFee)}</strong>
                            <a
                              href={
                                whatsapp
                                  ? `https://wa.me/${whatsapp}?text=${encodeURIComponent(`Hello ${tenant.name}, I would like to enquire about ${service.name}.`)}`
                                  : booking
                              }
                            >
                              Enquire <ArrowUpRight size={15} />
                            </a>
                          </div>
                        </article>
                      ))}
                    </div>
                    <p className={styles.priceNote}>
                      Listed service prices. Ask the studio about applicable
                      taxes and any additional treatments.
                    </p>
                    <a
                      className={`${styles.button} ${styles.darkButton}`}
                      href={booking}
                    >
                      Enquire about {category.toLowerCase()}{" "}
                      <ArrowUpRight size={18} />
                    </a>
                  </div>
                </div>
              </div>
            ))
          ) : (
            <p className={styles.empty}>
              No services have been published yet. Contact the studio for the
              current menu and prices.
            </p>
          )}
        </section>
        <SalonTransformations settings={settings} booking={booking} />
        {settings.gallery.length > 0 && (
          <section className={styles.section} id="gallery">
            <p className={styles.label}>
              <span>05</span> Lookbook
            </p>
            <h2>A closer look.</h2>
            <div className={styles.gallery}>
              {settings.gallery.map((src, i) => (
                <img
                  src={src}
                  key={`${src}-${i}`}
                  alt={`${tenant.name} gallery photo ${i + 1}`}
                  loading="lazy"
                />
              ))}
            </div>
          </section>
        )}
        <section className={`${styles.section} ${styles.contact}`} id="contact">
          <div>
            <p className={styles.label}>
              <span>06</span> Let's make time
            </p>
            <h2>
              Ready for your
              <br />
              next look?
            </h2>
            <p>
              Get in touch to discuss your service and preferred time. Your
              appointment is confirmed by the salon team.
            </p>
            <a
              className={`${styles.button} ${styles.darkButton}`}
              href={
                whatsapp
                  ? booking
                  : tenant.phone
                    ? phoneHref(tenant.phone)
                    : tenant.email
                      ? `mailto:${tenant.email}`
                      : "#visit"
              }
            >
              {whatsapp
                ? "Enquire on WhatsApp"
                : tenant.phone
                  ? "Call the studio"
                  : tenant.email
                    ? "Email the studio"
                    : "View branches"}
              <ArrowUpRight size={19} />
            </a>
          </div>
          <div className={styles.contactDetails}>
            <h3>{tenant.name}</h3>
            {tenant.address && (
              <div>
                <span>Visit us</span>
                <p>{tenant.address}</p>
              </div>
            )}
            {tenant.phone && (
              <div>
                <span>Call</span>
                <a href={phoneHref(tenant.phone)}>
                  {tenant.phone} <Phone size={16} />
                </a>
              </div>
            )}
            {tenant.email && (
              <div>
                <span>Email</span>
                <a href={`mailto:${tenant.email}`}>
                  {tenant.email}
                  <ArrowUpRight size={16} />
                </a>
              </div>
            )}
          </div>
        </section>
      </main>
      <footer className={styles.footer}>
        <a href="#home" className={styles.brand}>
          <Scissors />
          {tenant.name}
        </a>
        <p>{tenant.footer || "Care, craft, and a little time for you."}</p>
        <div>
          <span>
            © {new Date().getFullYear()} {tenant.name}
          </span>
          <a href="#home">Back to top ↑</a>
        </div>
      </footer>
    </div>
  );
}

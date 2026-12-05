"use client";
import { useState } from "react";
import { ArrowUpRight, ChevronsLeftRight } from "lucide-react";
import type { WebsiteSettings, Transformation } from "@/lib/website-settings";
import styles from "./salon-transformations.module.css";
const example: Transformation = {
  title: "Skin fade and beard",
  description:
    "Explore the difference a fresh cut and a shaped beard can make. Discuss your preferred look with the studio.",
  beforeImage:
    "https://framerusercontent.com/images/LhnggSRDmXwuz9wL09487hJgU.webp?scale-down-to=1024",
  afterImage:
    "https://framerusercontent.com/images/wylMQVOmaT6gfD7gGw6c2NuZ7CM.webp?scale-down-to=1024",
  service: "Skin fade and beard sculpt",
  duration: "",
  stylist: "",
};
export function SalonTransformations({
  settings,
  booking,
}: {
  settings: WebsiteSettings;
  booking: string;
}) {
  const [selected, setSelected] = useState(0);
  const [position, setPosition] = useState(50);
  if (!settings.transformationsEnabled) return null;
  const items = settings.transformations.length
    ? settings.transformations
    : [example];
  const item = items[selected] ?? items[0];
  const sample = !settings.transformations.length;
  return (
    <section
      id="transformations"
      className={styles.section}
      aria-labelledby="transformations-title"
    >
      <p className={styles.label}>
        <span>05</span>Transformations
      </p>
      <h2 id="transformations-title">
        A fresh look, <span>side by side.</span>
      </h2>
      <p className={styles.intro}>
        Move the handle to compare before and after.
        {sample
          ? " Style inspiration shown with sample photographs."
          : " Explore transformations from our studio."}
      </p>
      <nav className={styles.tabs} aria-label="Choose transformation">
        {items.map((entry, index) => (
          <button
            key={index}
            type="button"
            aria-pressed={selected === index}
            onClick={() => {
              setSelected(index);
              setPosition(50);
            }}
          >
            {entry.title}
            <sup>{String(index + 1).padStart(2, "0")}</sup>
          </button>
        ))}
      </nav>
      <div className={styles.grid}>
        <div className={styles.comparison}>
          <img
            src={item.afterImage}
            alt={`${item.title} — after`}
            loading="lazy"
          />
          <img
            src={item.beforeImage}
            alt={`${item.title} — before`}
            loading="lazy"
            style={{ clipPath: `inset(0 ${100 - position}% 0 0)` }}
          />
          <span className={styles.before}>Before</span>
          <span className={styles.after}>After</span>
          <div
            className={styles.handle}
            style={{ left: `${position}%` }}
            aria-hidden="true"
          >
            <span>
              <ChevronsLeftRight size={28} />
            </span>
          </div>
          <input
            aria-label="Before and after comparison"
            aria-valuetext={`${position}% before, ${100 - position}% after`}
            type="range"
            min="0"
            max="100"
            value={position}
            onChange={(event) => setPosition(Number(event.target.value))}
          />
        </div>
        <div className={styles.detail}>
          <h3>{sample ? "From overgrown to sharp" : item.title}</h3>
          <p>{item.description}</p>
          <dl>
            {(
              [
                ["Service", item.service],
                ["Time in chair", item.duration],
                ["Stylist", item.stylist],
              ] as const
            )
              .filter(([, value]) => value)
              .map(([label, value]) => (
                <div key={label}>
                  <dt>{label}</dt>
                  <dd>{value}</dd>
                </div>
              ))}
          </dl>
          {sample && (
            <p className={styles.note}>
              Sample look · not a documented result from this salon.
            </p>
          )}
          <a href={booking}>
            Enquire about this look <ArrowUpRight size={18} />
          </a>
        </div>
      </div>
    </section>
  );
}

"use client";
import { useState } from "react";

type Bucket = { label: string; sales: string; customers: number };

export function AnalyticsChart({ buckets }: { buckets: Bucket[] }) {
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  if (!buckets.length) {
    return <p className="empty">No sales data for this period.</p>;
  }

  const maxSales = Math.max(...buckets.map((b) => Number(b.sales)), 0.01);

  return (
    <div className="analytics-chart" role="img" aria-label="Sales bar chart">
      <div className="chart-bars">
        {buckets.map((b, i) => {
          const height = Math.max((Number(b.sales) / maxSales) * 100, Number(b.sales) > 0 ? 2 : 0);
          const isHovered = hoveredIndex === i;
          return (
            <div
              key={i}
              className="chart-bar-col"
              onMouseEnter={() => setHoveredIndex(i)}
              onMouseLeave={() => setHoveredIndex(null)}
              onFocus={() => setHoveredIndex(i)}
              onBlur={() => setHoveredIndex(null)}
              tabIndex={0}
              role="button"
              aria-label={`${b.label}: ₹${b.sales}, ${b.customers} customer${b.customers !== 1 ? "s" : ""}`}
            >
              {isHovered && (Number(b.sales) > 0 || b.customers > 0) && (
                <div className="chart-tooltip">
                  <strong>{b.label}</strong>
                  <span>₹{Number(b.sales).toLocaleString("en-IN")}</span>
                  <span>{b.customers} customer{b.customers !== 1 ? "s" : ""}</span>
                </div>
              )}
              <div
                className={`chart-bar ${Number(b.sales) > 0 ? "has-data" : ""}`}
                style={{ height: `${height}%` }}
              />
              <span className="chart-label">{b.label}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}

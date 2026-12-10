"use client";
import { useState } from "react";
import Decimal from "decimal.js";

interface ChartBar {
  label: string;
  sales: string; // serialized Decimal
  customers: number;
}

interface Props {
  chart: ChartBar[];
  period: string;
}

export function AnalyticsChart({ chart, period }: Props) {
  const [selected, setSelected] = useState<number | null>(null);

  if (chart.length === 0) {
    return (
      <p style={{ color: "var(--muted)", fontSize: 13, textAlign: "center", padding: "32px 0" }}>
        No data for this period.
      </p>
    );
  }

  const maxSales = Math.max(
    ...chart.map((b) => Number(new Decimal(b.sales).toFixed(2))),
    1,
  );

  const sel = selected !== null ? chart[selected] : null;

  return (
    <div>
      {/* Selected bar detail */}
      {sel && (
        <div
          style={{
            background: "var(--soft)",
            borderRadius: 10,
            padding: "12px 16px",
            marginBottom: 16,
            fontSize: 13,
          }}
        >
          <strong>{sel.label}</strong>
          <div style={{ marginTop: 4, color: "var(--muted)" }}>
            Sales: <strong style={{ color: "var(--text)" }}>₹{Number(new Decimal(sel.sales)).toLocaleString("en-IN")}</strong>
            {" · "}
            Customers: <strong style={{ color: "var(--text)" }}>{sel.customers}</strong>
          </div>
        </div>
      )}

      {/* Bar chart */}
      <div
        style={{
          display: "flex",
          alignItems: "flex-end",
          gap: period === "monthly" ? 3 : 6,
          height: 120,
          overflowX: "auto",
          paddingBottom: 24,
          paddingTop: 8,
        }}
        role="img"
        aria-label={`${period} sales chart`}
      >
        {chart.map((bar, i) => {
          const h = Math.max(4, (Number(new Decimal(bar.sales)) / maxSales) * 100);
          const isActive = selected === i;
          return (
            <button
              key={i}
              type="button"
              onClick={() => setSelected(selected === i ? null : i)}
              title={`${bar.label}: ₹${Number(new Decimal(bar.sales)).toLocaleString("en-IN")}, ${bar.customers} customers`}
              style={{
                flex: "0 0 auto",
                width: period === "monthly" ? 10 : period === "daily" ? 14 : 24,
                height: `${h}%`,
                background: isActive
                  ? "var(--pc-brand, var(--brand, #35634e))"
                  : "var(--pc-brand, var(--brand, #35634e))",
                opacity: isActive ? 1 : 0.7,
                borderRadius: 4,
                border: "none",
                cursor: "pointer",
                padding: 0,
                transition: "opacity 0.15s, height 0.2s",
                position: "relative",
                alignSelf: "flex-end",
              }}
              aria-label={`${bar.label}: ₹${bar.sales}`}
            />
          );
        })}
      </div>

      {/* X-axis labels — show every Nth */}
      <div
        style={{
          display: "flex",
          gap: period === "monthly" ? 3 : 6,
          overflowX: "hidden",
          marginTop: -20,
        }}
      >
        {chart.map((bar, i) => {
          const step =
            period === "daily" ? 3 : period === "monthly" ? 5 : 1;
          if (i % step !== 0) return <span key={i} style={{ flex: "0 0 auto", width: period === "monthly" ? 10 : period === "daily" ? 14 : 24 }} />;
          return (
            <span
              key={i}
              style={{
                flex: "0 0 auto",
                width: period === "monthly" ? 10 : period === "daily" ? 14 : 24,
                fontSize: 9,
                color: "var(--muted)",
                textAlign: "center",
                overflow: "hidden",
              }}
            >
              {bar.label}
            </span>
          );
        })}
      </div>
    </div>
  );
}

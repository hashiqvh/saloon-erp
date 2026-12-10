import type { ReactNode } from "react";

export interface KpiCardProps {
  tone?: "white" | "brandHero";
  title: string;
  value: string | number;
  subtext?: string;
  delta?: string;
  icon?: ReactNode;
  iconTone?: "green" | "amber" | "neutral";
  children?: ReactNode;
}

export function KpiCard({
  tone = "white",
  title,
  value,
  subtext,
  delta,
  icon,
  iconTone = "green",
  children,
}: KpiCardProps) {
  const cardClasses = [
    "wh-ui-kpi-card",
    tone === "brandHero" && "wh-ui-kpi-card--brandHero",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div className={cardClasses}>
      <div className="wh-ui-kpi-card__header">
        {icon && (
          <div className={`wh-ui-icon-tile wh-ui-icon-tile--${iconTone}`}>
            {icon}
          </div>
        )}
        <h3 className="wh-ui-kpi-card__title">{title}</h3>
      </div>
      <div className="wh-ui-kpi-card__value">{value}</div>
      {subtext && <p className="wh-ui-kpi-card__subtext">{subtext}</p>}
      {delta && <p className="wh-ui-kpi-card__delta">{delta}</p>}
      {children}
    </div>
  );
}

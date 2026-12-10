"use client";

import type { ReactNode, HTMLAttributes } from "react";

export interface FilterChipProps extends HTMLAttributes<HTMLButtonElement> {
  active?: boolean;
  count?: number;
  children: ReactNode;
}

export function FilterChip({
  active = false,
  count,
  children,
  className = "",
  ...props
}: FilterChipProps) {
  const classes = [
    "wh-ui-filter-chip",
    active && "wh-ui-filter-chip--active",
    className,
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <button className={classes} {...props}>
      {children}
      {count !== undefined && (
        <span className="wh-ui-filter-chip__count">{count}</span>
      )}
    </button>
  );
}

import type { ReactNode, HTMLAttributes } from "react";

export interface IconTileProps extends HTMLAttributes<HTMLDivElement> {
  tone?: "green" | "amber" | "neutral";
  icon: ReactNode;
  size?: number;
}

export function IconTile({
  tone = "green",
  icon,
  size = 30,
  className = "",
  style,
  ...props
}: IconTileProps) {
  const classes = ["wh-ui-icon-tile", `wh-ui-icon-tile--${tone}`, className]
    .filter(Boolean)
    .join(" ");

  const computedStyle = {
    width: `${size}px`,
    height: `${size}px`,
    ...style,
  };

  return (
    <div className={classes} style={computedStyle} {...props}>
      {icon}
    </div>
  );
}

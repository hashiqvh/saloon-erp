import type { HTMLAttributes } from "react";

export interface AvatarProps extends HTMLAttributes<HTMLDivElement> {
  variant?: "brand" | "neutral";
  initial: string;
  size?: number;
}

export function Avatar({
  variant = "brand",
  initial,
  size = 34,
  className = "",
  style,
  ...props
}: AvatarProps) {
  const classes = ["wh-ui-avatar", `wh-ui-avatar--${variant}`, className]
    .filter(Boolean)
    .join(" ");

  const computedStyle = {
    width: `${size}px`,
    height: `${size}px`,
    fontSize: `${Math.round(size * 0.4)}px`,
    ...style,
  };

  return (
    <div className={classes} style={computedStyle} {...props}>
      {initial.charAt(0).toUpperCase()}
    </div>
  );
}

export interface StatusBadgeProps {
  status: "live" | "inChair" | "waiting" | "confirmed" | "completed" | "cancelled";
  label?: string;
  showDot?: boolean;
}

const defaultLabels: Record<StatusBadgeProps["status"], string> = {
  live: "Live",
  inChair: "In chair",
  waiting: "Waiting",
  confirmed: "Confirmed",
  completed: "Completed",
  cancelled: "Cancelled",
};

export function StatusBadge({
  status,
  label,
  showDot = true,
}: StatusBadgeProps) {
  const displayLabel = label ?? defaultLabels[status];
  const classes = ["wh-ui-status-badge", `wh-ui-status-badge--${status}`].join(" ");

  return (
    <span className={classes}>
      {showDot && <span className="wh-ui-status-badge__dot" />}
      {displayLabel}
    </span>
  );
}

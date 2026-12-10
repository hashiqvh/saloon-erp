import type { ReactNode } from "react";
import { StatusBadge } from "./StatusBadge";
import { Avatar } from "./Avatar";

export interface BookingRowProps {
  status: "inChair" | "waiting" | "completed";
  token: string;
  customer: string;
  customerSub?: string;
  service: string;
  serviceSub?: string;
  waitTime?: string;
  action?: ReactNode;
}

export function BookingRow({
  status,
  token,
  customer,
  customerSub,
  service,
  serviceSub,
  waitTime,
  action,
}: BookingRowProps) {
  const initial = customer.charAt(0);

  return (
    <div className="wh-ui-booking-row">
      <span className="wh-ui-booking-row__token">{token}</span>
      <Avatar variant="neutral" initial={initial} />
      <div className="wh-ui-booking-row__customer">
        <span className="wh-ui-booking-row__customer-name">{customer}</span>
        {customerSub && (
          <span className="wh-ui-booking-row__customer-sub">{customerSub}</span>
        )}
      </div>
      <div className="wh-ui-booking-row__service">
        <span className="wh-ui-booking-row__service-name">{service}</span>
        {serviceSub && (
          <span className="wh-ui-booking-row__service-sub">{serviceSub}</span>
        )}
      </div>
      {waitTime && <span className="wh-ui-booking-row__wait">{waitTime}</span>}
      <StatusBadge status={status} />
      {action}
    </div>
  );
}

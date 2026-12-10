import figma from "figma";
import { StatusBadge } from "./StatusBadge";

figma.connect(
  StatusBadge,
  "https://www.figma.com/design/kfAJzOKXnanQEZrPBroNRq/WaitHere-Component-Library?node-id=4-40",
  {
    props: {
      status: figma.enum("Status", {
        Live: "live",
        "In Chair": "inChair",
        Waiting: "waiting",
        Confirmed: "confirmed",
        Completed: "completed",
        Cancelled: "cancelled",
      }),
      showDot: figma.boolean("Show Dot"),
    },
    example: () => figma.code`<StatusBadge status="inChair" showDot={true} />`,
  }
);

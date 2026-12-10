import figma from "figma";
import { BookingRow } from "./BookingRow";

figma.connect(
  BookingRow,
  "https://www.figma.com/design/kfAJzOKXnanQEZrPBroNRq/WaitHere-Component-Library?node-id=6-38",
  {
    props: {
      status: figma.enum("Status", {
        "In Chair": "inChair",
        Waiting: "waiting",
        Completed: "completed",
      }),
      token: figma.string("Token"),
      customer: figma.string("Customer"),
      customerSub: figma.string("Customer Subtitle"),
      service: figma.string("Service"),
      serviceSub: figma.string("Service Subtitle"),
      waitTime: figma.string("Wait Time"),
    },
    example: () => figma.code`
      <BookingRow
        status="inChair"
        token="#01"
        customer="Rashid Ahmed"
        customerSub="Walk-in"
        service="Haircut"
        serviceSub="₹150"
        waitTime="15 min"
        action={<Button size="sm">Done</Button>}
      />
    `,
  }
);

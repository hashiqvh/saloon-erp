import figma from "figma";
import { KpiCard } from "./KpiCard";

figma.connect(
  KpiCard,
  "https://www.figma.com/design/kfAJzOKXnanQEZrPBroNRq/WaitHere-Component-Library?node-id=6-2",
  {
    props: {
      tone: figma.enum("Tone", {
        White: "white",
        "Brand Hero": "brandHero",
      }),
      title: figma.string("Title"),
      value: figma.string("Value"),
      subtext: figma.string("Subtext"),
      delta: figma.string("Delta"),
    },
    example: () => figma.code`
      <KpiCard
        tone="white"
        title="Today's revenue"
        value="₹12,450"
        delta="+12% from yesterday"
      />
    `,
  }
);

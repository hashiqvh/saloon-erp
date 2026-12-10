import figma from "figma";
import { IconTile } from "./IconTile";

figma.connect(
  IconTile,
  "https://www.figma.com/design/kfAJzOKXnanQEZrPBroNRq/WaitHere-Component-Library?node-id=4-64",
  {
    props: {
      tone: figma.enum("Tone", {
        Green: "green",
        Amber: "amber",
        Neutral: "neutral",
      }),
      size: figma.number("Size"),
    },
    example: () => figma.code`<IconTile tone="green" icon={<Scissors size={16} />} size={30} />`,
  }
);

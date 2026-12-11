import figma from "figma";
import { Avatar } from "./Avatar";

figma.connect(
  Avatar,
  "https://www.figma.com/design/kfAJzOKXnanQEZrPBroNRq/WaitHere-Component-Library?node-id=4-59",
  {
    props: {
      variant: figma.enum("Variant", {
        Brand: "brand",
        Neutral: "neutral",
      }),
      initial: figma.string("Initial"),
      size: figma.number("Size"),
    },
    example: () => figma.code`<Avatar variant="brand" initial="R" size={34} />`,
  }
);

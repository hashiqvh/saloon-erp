import figma from "figma";
import { Button } from "./Button";

figma.connect(
  Button,
  "https://www.figma.com/design/kfAJzOKXnanQEZrPBroNRq/WaitHere-Component-Library?node-id=3-2",
  {
    props: {
      variant: figma.enum("Variant", {
        Primary: "primary",
        Secondary: "secondary",
        "Soft Green": "softGreen",
        Danger: "danger",
      }),
      size: figma.enum("Size", {
        Small: "sm",
        Medium: "md",
        Large: "lg",
      }),
      children: figma.string("Label"),
    },
    example: () => figma.code`<Button variant="primary" size="md">Book Now</Button>`,
  }
);

import figma from "figma";
import { FilterChip } from "./FilterChip";

figma.connect(
  FilterChip,
  "https://www.figma.com/design/kfAJzOKXnanQEZrPBroNRq/WaitHere-Component-Library?node-id=3-27",
  {
    props: {
      active: figma.boolean("Active"),
      count: figma.number("Count"),
      children: figma.string("Label"),
    },
    example: () => figma.code`<FilterChip active={true} count={12}>Today</FilterChip>`,
  }
);

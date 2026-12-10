import figma from "figma";
import { ToggleSwitch } from "./ToggleSwitch";

figma.connect(
  ToggleSwitch,
  "https://www.figma.com/design/kfAJzOKXnanQEZrPBroNRq/WaitHere-Component-Library?node-id=3-32",
  {
    props: {
      checked: figma.boolean("Checked"),
      disabled: figma.boolean("Disabled"),
      label: figma.string("Label"),
    },
    example: () => figma.code`
      <ToggleSwitch
        checked={shopOpen}
        onChange={setShopOpen}
        label="Shop open"
      />
    `,
  }
);

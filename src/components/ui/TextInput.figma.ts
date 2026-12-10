import figma from "figma";
import { TextInput } from "./TextInput";

figma.connect(
  TextInput,
  "https://www.figma.com/design/kfAJzOKXnanQEZrPBroNRq/WaitHere-Component-Library?node-id=5-47",
  {
    props: {
      label: figma.string("Label"),
      placeholder: figma.string("Placeholder"),
      state: figma.enum("State", {
        Default: "default",
        Focus: "focus",
        Error: "error",
      }),
      error: figma.string("Error Message"),
    },
    example: () => figma.code`
      <TextInput
        label="Customer name"
        placeholder="Enter name..."
        state="default"
      />
    `,
  }
);

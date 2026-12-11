import figma from "figma";
import { SearchInput } from "./SearchInput";

figma.connect(
  SearchInput,
  "https://www.figma.com/design/kfAJzOKXnanQEZrPBroNRq/WaitHere-Component-Library?node-id=5-61",
  {
    props: {
      placeholder: figma.string("Placeholder"),
      value: figma.string("Value"),
    },
    example: () => figma.code`
      <SearchInput
        placeholder="Search bookings..."
        value={searchQuery}
        onChange={setSearchQuery}
      />
    `,
  }
);

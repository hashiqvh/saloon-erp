import figma from "figma";
import { ModalDialog } from "./ModalDialog";

figma.connect(
  ModalDialog,
  "https://www.figma.com/design/kfAJzOKXnanQEZrPBroNRq/WaitHere-Component-Library?node-id=6-90",
  {
    props: {
      title: figma.string("Title"),
      description: figma.string("Description"),
    },
    example: () => figma.code`
      <ModalDialog
        open={isOpen}
        onClose={() => setIsOpen(false)}
        title="New appointment"
        description="Create a new appointment for a customer"
        footer={
          <>
            <Button variant="secondary" onClick={() => setIsOpen(false)}>Cancel</Button>
            <Button variant="primary">Create</Button>
          </>
        }
      >
        {/* Modal content */}
      </ModalDialog>
    `,
  }
);

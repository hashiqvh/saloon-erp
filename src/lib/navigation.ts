export interface NavLink {
  href: string;
  label: string;
  section: string;
  icon: string; // emoji or icon name hint
}

export function paddlecraftLinks(tenantId: string): NavLink[] {
  return [
    {
      href: `/t/${tenantId}/paddlecraft-home`,
      label: "Home",
      section: "paddlecraft-home",
      icon: "home",
    },
    {
      href: `/t/${tenantId}/paddlecraft-bookings`,
      label: "Bookings",
      section: "paddlecraft-bookings",
      icon: "users",
    },
    {
      href: `/t/${tenantId}/paddlecraft-appointments`,
      label: "Appointments",
      section: "paddlecraft-appointments",
      icon: "calendar",
    },
    {
      href: `/t/${tenantId}/paddlecraft-analytics`,
      label: "Analytics",
      section: "paddlecraft-analytics",
      icon: "chart",
    },
    {
      href: `/t/${tenantId}/paddlecraft-ledger`,
      label: "Ledger",
      section: "paddlecraft-ledger",
      icon: "book",
    },
    {
      href: `/t/${tenantId}/paddlecraft-activity`,
      label: "Activity",
      section: "paddlecraft-activity",
      icon: "users",
    },
    {
      href: `/t/${tenantId}/paddlecraft-settings`,
      label: "Settings",
      section: "paddlecraft-settings",
      icon: "settings",
    },
  ];
}

import { can, type Permission } from "./permissions";
export const sections: {
  key: string;
  label: string;
  permission: Permission;
  alternatives?: Permission[];
}[] = [
  {
    key: "weddings",
    label: "Wedding bookings",
    permission: "appointments.view",
  },
  {
    key: "schedule",
    label: "Hours & availability",
    permission: "appointments.view",
  },
  { key: "inventory", label: "Inventory", permission: "inventory.view" },
  { key: "payroll", label: "Salaries & advances", permission: "payroll.view" },
  { key: "whatsapp", label: "WhatsApp booking", permission: "settings.manage" },
  { key: "overview", label: "Overview", permission: "dashboard.view" },
  {
    key: "appointments",
    label: "Appointments",
    permission: "appointments.view",
  },
  { key: "customers", label: "Clients", permission: "customers.view" },
  {
    key: "services",
    label: "Treatments & services",
    permission: "services.view",
  },

  { key: "quotations", label: "Quotations", permission: "quotes.view" },
  {
    key: "invoices",
    label: "Invoices",
    permission: "invoices.view",
    alternatives: ["invoices.draft"],
  },
  { key: "payments", label: "Payments", permission: "payments.view" },
  {
    key: "notifications",
    label: "Notifications",
    permission: "notifications.send",
  },
  {
    key: "suppliers",
    label: "Suppliers",
    permission: "finance.view",
    alternatives: ["finance.manage"],
  },
  {
    key: "expenses",
    label: "Expenses",
    permission: "finance.view",
    alternatives: ["finance.manage"],
  },
  {
    key: "accounts",
    label: "Accounts & income",
    permission: "finance.view",
    alternatives: ["finance.manage"],
  },
  {
    key: "petty-cash",
    label: "Central petty cash",
    permission: "pettycash.manage",
  },
  { key: "reports", label: "Reports", permission: "finance.view" },
  { key: "approvals", label: "Approvals", permission: "approvals.view" },
  {
    key: "closing",
    label: "Daily closing",
    permission: "closing.manage",
    alternatives: ["closing.approve", "finance.view"],
  },
  {
    key: "service-categories",
    label: "Service categories",
    permission: "services.manage",
  },
  {
    key: "service-locations",
    label: "Service locations",
    permission: "services.manage",
  },
  {
    key: "service-pricing",
    label: "Branch pricing",
    permission: "services.manage",
  },
  {
    key: "application-workflows",
    label: "Application workflows",
    permission: "settings.manage",
  },
  { key: "branches", label: "Branches", permission: "branches.view" },
  {
    key: "employees",
    label: "Team & stylists",
    permission: "employees.manage",
  },
  { key: "roles", label: "Roles & permissions", permission: "roles.manage" },
  { key: "bank-details", label: "Bank details", permission: "settings.manage" },
  { key: "branding", label: "Brand & settings", permission: "settings.manage" },
  {
    key: "subscription",
    label: "Subscription",
    permission: "subscription.view",
  },
  { key: "audit", label: "Audit log", permission: "audit.view" },
  { key: "paddlecraft-home", label: "Home", permission: "dashboard.view" },
  { key: "paddlecraft-analytics", label: "Analytics", permission: "dashboard.view" },
  { key: "paddlecraft-ledger", label: "Ledger", permission: "finance.view" },
  { key: "paddlecraft-settings", label: "Settings", permission: "settings.manage" },
];
export const operationalSections = [
  "customers",
  "services",
  "jobs",
  "quotations",
  "invoices",
  "payments",
];
export function sectionPermission(
  role: { owner: boolean; permissions: string[] },
  key: string,
) {
  const s = sections.find((s) => s.key === key)!;
  return (
    [s.permission, ...(s.alternatives ?? [])].find((p) => can(role, p)) ??
    s.permission
  );
}
export function workspaceLinks(
  tenantId: string,
  role: { owner: boolean; permissions: string[] },
) {
  const order = [
    "overview",
    "appointments",
    "customers",
    "services",
    "weddings",
    "schedule",
    "inventory",
    "quotations",
    "invoices",
    "payments",
    "notifications",
    "suppliers",
    "expenses",
    "accounts",
    "payroll",
    "approvals",
    "closing",
    "reports",
    "petty-cash",
    "employees",
    "branches",
    "whatsapp",
    "service-categories",
    "service-pricing",
    "roles",
    "bank-details",
    "branding",
    "subscription",
    "audit",
  ];
  return [...sections]
    .sort((a, b) => order.indexOf(a.key) - order.indexOf(b.key))
    .filter(
      (s) =>
        !["application-workflows", "service-locations", "paddlecraft-home", "paddlecraft-analytics", "paddlecraft-ledger", "paddlecraft-settings"].includes(s.key) &&
        can(role, sectionPermission(role, s.key)),
    )
    .map((s) => ({
      key: s.key,
      label: s.label,
      href: `/t/${tenantId}/${s.key}`,
    }));
}

export const financeSections = [
  "suppliers",
  "expenses",
  "accounts",
  "approvals",
  "closing",
];

export const platformLinks = [
  ["overview", "Overview"],
  ["tenants", "Tenants"],
  ["plans", "Plans"],
  ["payments", "Payments"],
  ["audit", "Audit log"],
].map(([key, label]) => ({ key, label, href: `/platform?tab=${key}` }));

export const paddlecraftTabKeys = [
  "paddlecraft-home",
  "paddlecraft-analytics",
  "paddlecraft-ledger",
  "paddlecraft-settings",
] as const;

export function paddlecraftLinks(
  tenantId: string,
  role: { owner: boolean; permissions: string[] },
) {
  return paddlecraftTabKeys
    .map((key) => sections.find((s) => s.key === key)!)
    .filter((s) => s && can(role, sectionPermission(role, s.key)))
    .map((s) => ({ key: s.key, label: s.label, href: `/t/${tenantId}/${s.key}` }));
}

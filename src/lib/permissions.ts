export type Permission =
  | "dashboard.view"
  | "analytics.view"
  | "ledger.view"
  | "settings.manage"
  | "staff.manage";

export interface RoleCtx {
  id: string;
  name: string;
  owner: boolean;
  permissions: string[];
}

export function can(role: RoleCtx, permission: Permission): boolean {
  if (role.owner) return true;
  return role.permissions.includes(permission);
}

export function writable(tenant: {
  status: string;
  subscription: string;
}): boolean {
  return tenant.status === "active" && tenant.subscription !== "expired";
}

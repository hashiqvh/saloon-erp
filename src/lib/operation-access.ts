import type { TenantContext } from "./auth";
import type { Permission } from "./permissions";
import { can } from "./permissions";

export function permitted(
  ctx: TenantContext,
  permission: Permission | undefined,
): void {
  if (!permission) throw new Error("Unknown operation");
  if (!can(ctx.role, permission)) throw new Error("Permission denied");
}

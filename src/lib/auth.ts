import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { db, withTenant } from "./db";
import { can, type Permission, type RoleCtx } from "./permissions";

export interface TenantContext {
  userId: string;
  tenant: {
    id: string;
    name: string;
    slug: string;
    color: string;
    logo: boolean; // has logo bytes
    status: string;
    subscription: string;
    renewsAt: Date;
  };
  role: RoleCtx;
  member: {
    branchIds: string[];
  };
}

export async function requireUser() {
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) redirect("/login");

  // Read session without tenant context (platform-level)
  const session = await db.$queryRaw<
    { userId: string; expiresAt: Date; mfa: boolean }[]
  >`
    SELECT "userId", "expiresAt", mfa FROM "Session" WHERE id = ${sessionId}
  `;
  const s = session[0];
  if (!s || s.expiresAt < new Date()) redirect("/login");

  const user = await db.user.findUniqueOrThrow({
    where: { id: s.userId },
    select: { id: true, name: true, email: true, appearance: true },
  });
  return user;
}

export async function tenantAccess<T>(
  tenantId: string,
  permission: Permission,
  platformOk: boolean,
  fn: (tx: import("./db").Tx, ctx: TenantContext) => Promise<T>,
): Promise<T> {
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) redirect("/login");

  // Verify session
  const sessions = await db.$queryRaw<
    { userId: string; expiresAt: Date }[]
  >`
    SELECT "userId", "expiresAt" FROM "Session" WHERE id = ${sessionId}
  `;
  const s = sessions[0];
  if (!s || s.expiresAt < new Date()) redirect("/login");
  const userId = s.userId;

  return withTenant(tenantId, userId, async (tx) => {
    const tenant = await tx.tenant.findUniqueOrThrow({
      where: { id: tenantId },
    });
    const membership = await tx.membership.findUniqueOrThrow({
      where: { tenantId_userId: { tenantId, userId } },
      include: { role: true },
    });
    if (!membership.active) throw new Error("Membership inactive");
    const role: RoleCtx = {
      id: membership.role.id,
      name: membership.role.name,
      owner: membership.role.owner,
      permissions: membership.role.permissions ?? [],
    };
    if (!can(role, permission)) throw new Error("Permission denied");
    const ctx: TenantContext = {
      userId,
      tenant: {
        id: tenant.id,
        name: tenant.name,
        slug: tenant.slug,
        color: tenant.color,
        logo: !!tenant.logo,
        status: tenant.status,
        subscription: tenant.subscription,
        renewsAt: tenant.renewsAt,
      },
      role,
      member: { branchIds: membership.branchIds ?? [] },
    };
    return fn(tx, ctx);
  });
}

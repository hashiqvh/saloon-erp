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

/** Verify session cookie and return the authenticated user.
 *  Uses Prisma ORM (not $queryRaw) so the query shares the pool cleanly. */
export async function requireUser() {
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (!sessionId) redirect("/login");

  const session = await db.session.findUnique({
    where: { id: sessionId },
    select: {
      expiresAt: true,
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          appearance: true,
          platform: true,
        },
      },
    },
  });

  if (!session || session.expiresAt < new Date()) redirect("/login");
  return session.user;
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

  // Single ORM query to get session + userId — no raw SQL, no extra connection
  const session = await db.session.findUnique({
    where: { id: sessionId },
    select: { userId: true, expiresAt: true },
  });
  if (!session || session.expiresAt < new Date()) redirect("/login");
  const userId = session.userId;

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

/** Platform status is checked from the current session on every invocation. */
export async function requirePlatform() {
  const user = await requireUser();
  if (!user.platform) redirect("/workspaces");
  return user;
}

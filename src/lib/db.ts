import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const globalForPrisma = global as unknown as { prisma?: PrismaClient };

/**
 * Cap connections well below Supabase session-mode pool_size (15).
 * Layout + page run concurrently via React streaming, so each request
 * can consume 2 slots simultaneously.  With max=4 we keep headroom
 * for 7 concurrent users before approaching the 15-connection ceiling.
 * idleTimeoutMillis releases slots back to Supabase quickly between
 * navigations rather than holding them open for the default 10 s.
 */
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 4,
  idleTimeoutMillis: 5_000,
  connectionTimeoutMillis: 8_000,
});
const adapter = new PrismaPg(pool);

export const db = globalForPrisma.prisma ?? new PrismaClient({ adapter });
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = db;

export type Tx = Omit<
  PrismaClient,
  "$connect" | "$disconnect" | "$on" | "$transaction" | "$use" | "$extends"
>;

/** Set RLS session variables and run callback in a serializable transaction */
export async function withTenant<T>(
  tenantId: string,
  userId: string,
  fn: (tx: Tx) => Promise<T>,
): Promise<T> {
  return db.$transaction(
    async (tx) => {
      await tx.$executeRawUnsafe(`SET LOCAL app.tenant_id = '${tenantId}'`);
      await tx.$executeRawUnsafe(`SET LOCAL app.user_id = '${userId}'`);
      await tx.$executeRawUnsafe(`SET LOCAL app.platform = 'false'`);
      return fn(tx);
    },
    { isolationLevel: "Serializable" },
  );
}

/** Set platform-level RLS variables */
export async function withPlatform<T>(
  fn: (tx: Tx) => Promise<T>,
): Promise<T> {
  return db.$transaction(async (tx) => {
    await tx.$executeRawUnsafe(`SET LOCAL app.platform = 'true'`);
    return fn(tx);
  });
}

/** Check that the runtime DB role is non-owner, non-superuser, non-bypassrls */
let runtimeChecked: Promise<void> | undefined;
export function checkRuntimeRole() {
  return (runtimeChecked ??= (async () => {
    const roles = await db.$queryRaw<
      { rolsuper: boolean; rolbypassrls: boolean; owns_tenant: boolean }[]
    >`SELECT r.rolsuper,r.rolbypassrls,EXISTS(SELECT 1 FROM pg_class c WHERE c.relname='Tenant' AND c.relowner=r.oid) AS owns_tenant FROM pg_roles r WHERE r.rolname=current_user`;
    if (
      !roles[0] ||
      roles[0].rolsuper ||
      roles[0].rolbypassrls ||
      roles[0].owns_tenant
    )
      throw new Error(
        "Unsafe runtime database role. Use a non-owner NOSUPERUSER NOBYPASSRLS account.",
      );
  })());
}

/** RLS-scoped transaction (used by seed and operations) */
export async function scoped<T>(
  userId: string,
  tenantId: string,
  platform: boolean,
  fn: (tx: Tx) => Promise<T>,
): Promise<T> {
  await checkRuntimeRole();
  return db.$transaction(
    async (tx) => {
      await tx.$queryRaw`SELECT set_config('app.user_id',${userId},true), set_config('app.tenant_id',${tenantId},true), set_config('app.platform',${platform ? "true" : "false"},true)`;
      return fn(tx);
    },
    { isolationLevel: "Serializable", timeout: 15000 },
  );
}

/** Write an audit row (called inside an existing tx with RLS already set) */
export async function audit(
  tx: Tx,
  actorId: string,
  tenantId: string | null,
  action: string,
  detail: string = "",
): Promise<void> {
  const { randomBytes } = await import("crypto");
  await tx.audit.create({
    data: {
      id: randomBytes(12).toString("hex"),
      actorId,
      tenantId,
      action,
      detail,
    },
  });
}

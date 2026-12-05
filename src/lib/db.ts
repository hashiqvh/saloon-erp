import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

/**
 * Cache BOTH the Pool and PrismaClient on `global` so Turbopack /
 * Next.js hot-reload does NOT create a new Pool on every module
 * re-evaluation.  Without this, each save spawns a new Pool (up to
 * max connections each) while the old pool's connections stay open in
 * Supabase — quickly exhausting the 15-connection session-mode limit.
 */
const g = global as unknown as {
  _pgPool?: Pool;
  _prisma?: PrismaClient;
};

const pool =
  g._pgPool ??
  new Pool({
    connectionString: process.env.DATABASE_URL,
    max: 3,                   // hard cap: layout (1) + page tx (1) + spare (1)
    idleTimeoutMillis: 5_000, // return idle slots to Supabase quickly
    connectionTimeoutMillis: 8_000,
  });

if (process.env.NODE_ENV !== "production") g._pgPool = pool;

const adapter = new PrismaPg(pool);

export const db =
  g._prisma ?? new PrismaClient({ adapter });

if (process.env.NODE_ENV !== "production") g._prisma = db;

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

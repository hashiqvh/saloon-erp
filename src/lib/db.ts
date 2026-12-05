import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

/**
 * WHY THIS EXISTS
 * ───────────────
 * Supabase offers two connection pooler modes:
 *
 *   Session mode   (port 5432) — holds 1 physical Postgres connection per
 *     client for its entire lifetime, even when idle.  Free tier caps this
 *     at 15 connections.  Exhausted by just a few hot-reloads in dev.
 *
 *   Transaction mode (port 6543) — returns the physical connection to the
 *     pool after EVERY transaction.  Supports 200+ concurrent app clients
 *     with far fewer physical connections.  RLS using SET LOCAL inside
 *     $transaction() blocks still works because all statements in a
 *     transaction are routed to the same server connection by pgBouncer.
 *
 * This module auto-switches any Supabase pooler URL from session-mode
 * (port 5432) → transaction-mode (port 6543) and adds pgbouncer=true so
 * Prisma disables prepared statements (required for transaction mode).
 *
 * CACHING
 * ───────
 * Both Pool and PrismaClient are stored on `global` so Turbopack /
 * Next.js hot-reload re-uses them instead of creating new pools on
 * every module re-evaluation (which leaked connections in session mode).
 */

function transactionModeUrl(url: string | undefined): string {
  if (!url) return url ?? "";
  try {
    const u = new URL(url);
    // Supabase pooler hostnames contain "pooler.supabase.com"
    if (u.hostname.includes("pooler.supabase.com") && u.port === "5432") {
      u.port = "6543"; // switch to transaction mode
      u.searchParams.set("pgbouncer", "true");
      // Prisma must disable prepared statements in transaction mode
      u.searchParams.set("statement_cache_size", "0");
    }
    // Remove sslmode/sslrootcert from URL — SSL is configured on the Pool
    // object directly (ssl: { rejectUnauthorized: false }) because the pg
    // library treats sslmode=require as verify-full, which fails without a
    // local cert file (Supabase's pooler cert is self-signed in its chain).
    u.searchParams.delete("sslmode");
    u.searchParams.delete("sslrootcert");
    return u.toString();
  } catch {
    // not a valid URL — leave unchanged
  }
  return url;
}

const connectionString = transactionModeUrl(process.env.DATABASE_URL);

const g = global as unknown as {
  _pgPool?: Pool;
  _prisma?: PrismaClient;
};

const pool =
  g._pgPool ??
  new Pool({
    connectionString,
    max: 10,                    // transaction mode supports many more clients
    idleTimeoutMillis: 10_000,
    connectionTimeoutMillis: 10_000,
    // Handle SSL at the Pool level — NOT via sslmode= in the URL.
    // The pg library treats sslmode=require as an alias for verify-full,
    // which fails because Supabase's pgBouncer presents a self-signed cert.
    // rejectUnauthorized:false keeps TLS encryption on while skipping
    // certificate chain verification (safe for Supabase-managed endpoints).
    ssl: { rejectUnauthorized: false },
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

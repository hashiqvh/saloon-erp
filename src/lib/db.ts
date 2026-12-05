import { PrismaClient } from "@prisma/client";
import { PrismaPg } from "@prisma/adapter-pg";
import { Pool } from "pg";

const globalForPrisma = global as unknown as { prisma?: PrismaClient };

const pool = new Pool({ connectionString: process.env.DATABASE_URL });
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

/** Write an audit row (called inside an existing tx with RLS already set) */
export async function audit(
  tx: Tx,
  actorId: string,
  tenantId: string,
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

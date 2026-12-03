import "dotenv/config";
import { Client } from "pg";
import { db } from "../src/lib/db";
import {
  channels,
  channelAccess,
  processMessage,
  deliverMessage,
} from "../src/lib/whatsapp";
async function main() {
  const lock = new Client({ connectionString: process.env.DATABASE_URL });
  await lock.connect();
  try {
    const result = await lock.query(
      "SELECT pg_try_advisory_lock(83478129) AS acquired",
    );
    if (!result.rows[0].acquired) {
      console.log("Another WhatsApp worker is running.");
      return;
    }
    for (const c of channels()) {
      const queue = await channelAccess(c, (tx) =>
        tx.whatsAppMessage.findMany({
          where: {
            tenantId: c.tenantId,
            phoneId: c.phoneId,
            status: { in: ["pending", "ready", "failed"] },
            attempts: { lt: 3 },
          },
          orderBy: { createdAt: "asc" },
          take: 100,
        }),
      );
      for (const m of queue) {
        try {
          if (m.status === "pending") await processMessage(c, m.id);
          await deliverMessage(c, m.id);
        } catch {
          console.error(
            `Message ${m.id} could not be processed; retained for retry.`,
          );
        }
      }
    }
  } finally {
    await lock.end();
    await db.$disconnect();
  }
}
main().catch(() => {
  console.error(
    "WhatsApp worker unavailable. Check configuration and service membership.",
  );
  process.exitCode = 1;
});

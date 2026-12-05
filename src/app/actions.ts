"use server";
import { z } from "zod";
import { cookies } from "next/headers";
import { tenantAccess } from "@/lib/auth";
import { db } from "@/lib/db";
import type { Result } from "./auth-actions";

export async function mutate(_: Result, f: FormData): Promise<Result> {
  try {
    const op = String(f.get("op") ?? "");

    if (op === "appearance") {
      const jar = await cookies();
      const sessionId = jar.get("session")?.value;
      if (!sessionId) return { error: "Not authenticated" };
      // ORM query — no raw SQL
      const session = await db.session.findUnique({
        where: { id: sessionId },
        select: { userId: true, expiresAt: true },
      });
      if (!session || session.expiresAt < new Date()) return { error: "Session expired" };
      const appearance = z
        .enum(["system", "light", "dark"])
        .parse(String(f.get("appearance") ?? "system"));
      await db.user.update({
        where: { id: session.userId },
        data: { appearance },
      });
      jar.set("appearance", appearance, {
        path: "/",
        maxAge: 365 * 24 * 3600,
      });
      return { success: "Appearance updated." };
    }

    const tenantId = z.string().cuid().parse(String(f.get("tenantId") ?? ""));

    if (op === "branding.save") {
      return await tenantAccess(
        tenantId,
        "settings.manage",
        false,
        async (tx) => {
          const name = z
            .string()
            .min(1)
            .max(120)
            .parse(String(f.get("name") ?? ""));
          await tx.tenant.update({
            where: { id: tenantId },
            data: {
              name,
              phone: String(f.get("phone") ?? ""),
              email: String(f.get("email") ?? ""),
              address: String(f.get("address") ?? ""),
              footer: String(f.get("footer") ?? ""),
              arabicName: String(f.get("arabicName") ?? ""),
              color: String(f.get("color") ?? "#34363a"),
            },
          });
          return { success: "Salon profile updated." };
        },
      );
    }

    return { error: "Unknown operation" };
  } catch (e: unknown) {
    if (e instanceof Error && e.message.includes("NEXT_REDIRECT")) throw e;
    return { error: e instanceof Error ? e.message : "Error" };
  }
}

"use server";
import { z } from "zod";
import { tenantAccess } from "@/lib/auth";
import {
  runPaddlecraft,
  paddlecraftPermissions,
} from "@/lib/paddlecraft-operations";
import type { Result } from "./auth-actions";

export async function operate(_: Result, f: FormData): Promise<Result> {
  try {
    const op = String(f.get("op") ?? "");
    const tenantId = z.string().cuid().parse(String(f.get("tenantId") ?? ""));
    const permission = paddlecraftPermissions[op];
    if (!permission) return { error: "Unknown operation" };
    return await tenantAccess(
      tenantId,
      permission,
      false,
      async (tx, ctx) => {
        return runPaddlecraft(tx, ctx, op, f);
      },
    );
  } catch (e: unknown) {
    if (e instanceof Error && e.message.includes("NEXT_REDIRECT")) throw e;
    return { error: e instanceof Error ? e.message : "Operation failed" };
  }
}

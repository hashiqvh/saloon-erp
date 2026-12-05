"use server";
import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { z } from "zod";
import { db } from "@/lib/db";
import { verifyPassword } from "@/lib/crypto";
import { randomBytes } from "crypto";

export interface Result {
  error?: string;
  success?: string;
}

export async function login(_: Result, f: FormData): Promise<Result> {
  try {
    const email = z.string().email().parse(String(f.get("email") ?? ""));
    const password = z.string().min(1).parse(String(f.get("password") ?? ""));

    const user = await db.user.findUnique({ where: { email } });
    if (!user) return { error: "Invalid email or password" };

    if (!verifyPassword(password, user.password)) {
      return { error: "Invalid email or password" };
    }

    const sessionId = randomBytes(32).toString("hex");
    const expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000);
    await db.session.create({
      data: { id: sessionId, userId: user.id, expiresAt, mfa: false },
    });

    const jar = await cookies();
    jar.set("session", sessionId, {
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
      sameSite: "lax",
      path: "/",
      maxAge: 30 * 24 * 60 * 60,
    });
    jar.set("appearance", user.appearance, {
      path: "/",
      maxAge: 365 * 24 * 3600,
    });
  } catch (e: unknown) {
    return { error: e instanceof Error ? e.message : "Login failed" };
  }
  redirect("/workspaces");
}

export async function logout(): Promise<void> {
  const jar = await cookies();
  const sessionId = jar.get("session")?.value;
  if (sessionId) {
    await db.session.deleteMany({ where: { id: sessionId } }).catch(() => {});
    jar.delete("session");
  }
  redirect("/login");
}

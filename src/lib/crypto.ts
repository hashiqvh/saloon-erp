import {
  randomBytes,
  scryptSync,
  timingSafeEqual,
  createHash,
} from "node:crypto";

export const token = () => randomBytes(32).toString("hex");

export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");

export function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${scryptSync(password, salt, 64).toString("hex")}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(":");
  if (!salt || !key) return false;
  const derived = scryptSync(password, salt, 64);
  const storedBuf = Buffer.from(key, "hex");
  return (
    storedBuf.length === derived.length && timingSafeEqual(storedBuf, derived)
  );
}

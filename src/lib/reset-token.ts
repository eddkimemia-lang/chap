import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

function secret(): string {
  return process.env.SESSION_SECRET || "chap-development-secret-change-me";
}

/** Signed, self-expiring password reset token (HMAC-SHA256, no DB table needed). */
export function createResetToken(userId: string, ttlMs = 60 * 60_000): string {
  const exp = Date.now() + ttlMs;
  const nonce = randomBytes(8).toString("hex");
  const payload = Buffer.from(JSON.stringify({ uid: userId, exp, n: nonce })).toString("base64url");
  const sig = createHmac("sha256", secret()).update(payload).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyResetToken(token: string): { userId: string } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = createHmac("sha256", secret()).update(payload).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as { uid?: unknown; exp?: unknown };
    if (typeof data.uid !== "string" || typeof data.exp !== "number" || data.exp < Date.now()) return null;
    return { userId: data.uid };
  } catch {
    return null;
  }
}

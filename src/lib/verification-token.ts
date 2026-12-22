import "server-only";
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const PURPOSE = "email_verification";
const DEFAULT_TTL_MS = 24 * 60 * 60_000;

function secret(): string {
  return process.env.SESSION_SECRET || "chap-development-secret-change-me";
}

/**
 * Signed, self-expiring email verification token (HMAC-SHA256, no DB table needed).
 * The email is bound into the token so a token cannot verify a different address.
 */
export function createEmailVerificationToken(userId: string, email: string, ttlMs = DEFAULT_TTL_MS): string {
  const exp = Date.now() + ttlMs;
  const nonce = randomBytes(8).toString("hex");
  const payload = Buffer.from(JSON.stringify({ uid: userId, email: email.toLowerCase(), exp, n: nonce, p: PURPOSE })).toString("base64url");
  const sig = createHmac("sha256", secret()).update(`${PURPOSE}:${payload}`).digest("base64url");
  return `${payload}.${sig}`;
}

export function verifyEmailVerificationToken(token: string): { userId: string; email: string } | null {
  const parts = token.split(".");
  if (parts.length !== 2) return null;
  const [payload, sig] = parts;
  const expected = createHmac("sha256", secret()).update(`${PURPOSE}:${payload}`).digest("base64url");
  const a = Buffer.from(sig);
  const b = Buffer.from(expected);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8")) as {
      uid?: unknown;
      email?: unknown;
      exp?: unknown;
      p?: unknown;
    };
    if (data.p !== PURPOSE) return null;
    if (typeof data.uid !== "string" || typeof data.email !== "string" || typeof data.exp !== "number" || data.exp < Date.now()) return null;
    return { userId: data.uid, email: data.email };
  } catch {
    return null;
  }
}

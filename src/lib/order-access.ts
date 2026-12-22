import "server-only";
import { createHmac, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { normalizeKenyanPhone } from "@/lib/utils";

export const ORDER_ACCESS_COOKIE = "chap_orders";

/** Guest orders placed in this browser are remembered in an httpOnly cookie (order numbers only). */
export async function hasOrderAccess(orderNumber: string, userId: string | null, orderUserId: string | null): Promise<boolean> {
  if (userId && orderUserId && userId === orderUserId) return true;
  const store = await cookies();
  const list = store.get(ORDER_ACCESS_COOKIE)?.value?.split(",").filter(Boolean) ?? [];
  return list.includes(orderNumber);
}

// ─── Short-lived signed links for order documents (track page → PDF/email) ───

const DOCUMENT_TOKEN_TTL_MS = 30 * 60 * 1000;

function documentSecret(): string {
  return process.env.SESSION_SECRET || process.env.CRON_SECRET || "chap-dev-secret";
}

function canonicalContact(contact: string): string {
  const trimmed = contact.trim();
  if (trimmed.includes("@")) return trimmed.toLowerCase();
  return normalizeKenyanPhone(trimmed) ?? trimmed.replace(/\D/g, "");
}

function signDocumentToken(orderNumber: string, expiresAt: number, contact: string): string {
  return createHmac("sha256", documentSecret())
    .update(`${orderNumber.toUpperCase()}.${expiresAt}.${canonicalContact(contact)}`)
    .digest("base64url");
}

/** Create a short-lived token allowing a guest who verified order+contact at /track to download/email documents. */
export function createOrderDocumentToken(orderNumber: string, contact: string, now = Date.now()): string {
  const expiresAt = now + DOCUMENT_TOKEN_TTL_MS;
  return `${expiresAt}.${signDocumentToken(orderNumber, expiresAt, contact)}`;
}

export function verifyOrderDocumentToken(token: string, orderNumber: string, email: string, phone: string, now = Date.now()): boolean {
  const [expRaw, sig] = token.split(".");
  const expiresAt = Number(expRaw);
  if (!sig || !Number.isFinite(expiresAt) || expiresAt <= now) return false;
  const a = Buffer.from(sig);
  for (const candidate of [email, phone]) {
    const expected = Buffer.from(signDocumentToken(orderNumber, expiresAt, candidate));
    if (a.length === expected.length && timingSafeEqual(a, expected)) return true;
  }
  return false;
}

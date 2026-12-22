import "server-only";
import { cache } from "react";
import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { createHash, randomBytes, scrypt as _scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";
import type { Role } from "@prisma/client";
import { db } from "./db";

const scrypt = promisify(_scrypt) as (
  password: string | Buffer,
  salt: string | Buffer,
  keylen: number,
) => Promise<Buffer>;

export const SESSION_COOKIE = "chap_session";
export const REF_COOKIE = "chap_ref";
export const CART_COOKIE = "chap_cart";
const SESSION_DAYS = 30;

export const STAFF_ROLES: Role[] = [
  "SUPPORT",
  "PRODUCT_MANAGER",
  "FINANCE_MANAGER",
  "OPS_MANAGER",
  "SUPER_ADMIN",
];

export function isStaff(role?: Role | string | null): boolean {
  return !!role && (STAFF_ROLES as string[]).includes(role);
}

// ─── Passwords (scrypt, no native dependencies) ──────────────────────────────

export async function hashPassword(password: string): Promise<string> {
  const salt = randomBytes(16).toString("hex");
  const key = await scrypt(password, salt, 64);
  return `scrypt$${salt}$${key.toString("hex")}`;
}

export async function verifyPassword(password: string, stored: string): Promise<boolean> {
  const [scheme, salt, hash] = stored.split("$");
  if (scheme !== "scrypt" || !salt || !hash) return false;
  const key = await scrypt(password, salt, 64);
  const expected = Buffer.from(hash, "hex");
  return expected.length === key.length && timingSafeEqual(key, expected);
}

// ─── Sessions ────────────────────────────────────────────────────────────────

function hashToken(token: string): string {
  return createHash("sha256")
    .update(token + (process.env.SESSION_SECRET ?? "chap-dev-secret"))
    .digest("hex");
}

export async function createSession(userId: string): Promise<void> {
  const token = randomBytes(32).toString("base64url");
  const expiresAt = new Date(Date.now() + SESSION_DAYS * 24 * 60 * 60 * 1000);
  const h = await headers();
  await db.session.create({
    data: {
      userId,
      tokenHash: hashToken(token),
      expiresAt,
      ip: getClientIp(h),
      userAgent: h.get("user-agent")?.slice(0, 250) ?? null,
    },
  });
  const store = await cookies();
  store.set(SESSION_COOKIE, token, {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    expires: expiresAt,
  });
}

export async function destroySession(): Promise<void> {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (token) {
    await db.session.deleteMany({ where: { tokenHash: hashToken(token) } }).catch(() => undefined);
  }
  store.delete(SESSION_COOKIE);
}

export type SessionUser = {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  role: Role;
  status: "ACTIVE" | "SUSPENDED";
  emailVerifiedAt: Date | null;
  referralCode: string | null;
  welcomeCouponCode: string | null;
};

/** Current signed-in user (cached per request). Returns null when signed out. */
export const getSessionUser = cache(async (): Promise<SessionUser | null> => {
  const store = await cookies();
  const token = store.get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const session = await db.session.findUnique({
    where: { tokenHash: hashToken(token) },
    include: {
      user: {
        select: {
          id: true,
          name: true,
          email: true,
          phone: true,
          role: true,
          status: true,
          emailVerifiedAt: true,
          referralCode: true,
          welcomeCouponCode: true,
        },
      },
    },
  });
  if (!session) return null;
  if (session.expiresAt.getTime() < Date.now()) {
    await db.session.delete({ where: { id: session.id } }).catch(() => undefined);
    return null;
  }
  if (session.user.status !== "ACTIVE") return null;
  return session.user;
});

export async function requireUser(nextPath?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) {
    redirect(`/login${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`);
  }
  return user;
}

function homeForRole(role: Role): string {
  if (isStaff(role)) return "/admin";
  if (role === "SUPPLIER") return "/supplier";
  if (role === "RESELLER") return "/reseller";
  return "/account";
}

/** Require one of the given roles. Redirects unauthorized users to their own home. */
export async function requireRole(roles: Role[], nextPath?: string): Promise<SessionUser> {
  const user = await getSessionUser();
  if (!user) redirect(`/login${nextPath ? `?next=${encodeURIComponent(nextPath)}` : ""}`);
  if (!roles.includes(user.role)) redirect(homeForRole(user.role));
  return user;
}

/** For API routes: returns the user or null (no redirect). */
export async function getApiUser(roles?: Role[]): Promise<SessionUser | null> {
  const user = await getSessionUser();
  if (!user) return null;
  if (roles && !roles.includes(user.role)) return null;
  return user;
}

export function getClientIp(h?: Headers): string {
  const hdrs = h ?? new Headers();
  const fwd = hdrs.get("x-forwarded-for");
  if (fwd) return fwd.split(",")[0].trim();
  return hdrs.get("x-real-ip") ?? "0.0.0.0";
}

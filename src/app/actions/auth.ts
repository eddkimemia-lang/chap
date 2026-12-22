"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import type { Role } from "@prisma/client";
import { db } from "@/lib/db";
import { createSession, destroySession, getClientIp, getSessionUser, hashPassword, isStaff, verifyPassword } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { logAudit } from "@/lib/audit";
import { notify, BRAND_SIGNATURE } from "@/lib/notify";
import { siteUrl } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import { normalizeKenyanPhone } from "@/lib/utils";
import { createResetToken, verifyResetToken } from "@/lib/reset-token";
import { mergeCartsOnLogin } from "@/modules/cart/service";
import { sendVerificationEmail } from "@/modules/auth/emails";
import { generateUniqueCouponCode, generateUniqueReferralCode, resolveReferralCode } from "@/modules/referrals/service";

export type AuthFormState = { ok: boolean; message: string } | null;

function homeFor(role: Role): string {
  if (isStaff(role)) return "/admin";
  if (role === "SUPPLIER") return "/supplier";
  if (role === "RESELLER") return "/reseller";
  return "/account";
}

function safeNext(next: string | null | undefined): string | null {
  if (!next) return null;
  if (!next.startsWith("/") || next.startsWith("//") || next.startsWith("/api")) return null;
  return next;
}

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// ─── Login ───────────────────────────────────────────────────────────────────

export async function loginAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const password = String(formData.get("password") ?? "");
  const next = safeNext(String(formData.get("next") ?? ""));

  if (!EMAIL_RE.test(email) || !password) return { ok: false, message: "Enter your email address and password" };

  const ip = getClientIp(await headers());
  const limit = rateLimit(`login:${ip}:${email}`, 10, 15 * 60_000);
  if (!limit.ok) return { ok: false, message: "Too many sign-in attempts. Please wait a few minutes and try again." };

  const user = await db.user.findUnique({ where: { email } });
  // Always run a hash comparison to keep timing uniform even for unknown emails
  const stored = user?.passwordHash ?? "scrypt$0000000000000000$0000000000000000";
  const valid = await verifyPassword(password, stored).catch(() => false);
  if (!user || !valid) return { ok: false, message: "Incorrect email or password" };
  if (user.status !== "ACTIVE") return { ok: false, message: "Your account has been suspended. Please contact support." };

  await createSession(user.id);
  await mergeCartsOnLogin(user.id);
  await logAudit({ actor: { id: user.id, name: user.name, role: user.role }, action: "auth.login", entity: "User", entityId: user.id });

  redirect(next ?? homeFor(user.role));
}

// ─── Register ────────────────────────────────────────────────────────────────

export async function registerAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const name = String(formData.get("name") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const rawPhone = String(formData.get("phone") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");
  const next = safeNext(String(formData.get("next") ?? ""));
  const optIn = formData.get("newsletter") === "on";
  const cookieStore = await cookies();
  const rawReferral = String(formData.get("ref") ?? "").trim() || cookieStore.get("chap_ref")?.value || "";

  if (name.length < 2 || name.length > 80) return { ok: false, message: "Enter your full name" };
  if (!EMAIL_RE.test(email)) return { ok: false, message: "Enter a valid email address" };
  const phone = normalizeKenyanPhone(rawPhone);
  if (!phone) return { ok: false, message: "Enter a valid Kenyan phone number, e.g. 0712 345 678" };
  if (password.length < 8) return { ok: false, message: "Password must be at least 8 characters" };
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return { ok: false, message: "Password must include both letters and numbers" };
  if (password !== confirm) return { ok: false, message: "Passwords do not match" };

  const ip = getClientIp(await headers());
  const limit = rateLimit(`register:${ip}`, 6, 60 * 60_000);
  if (!limit.ok) return { ok: false, message: "Too many sign-up attempts. Please try again later." };

  const existing = await db.user.findUnique({ where: { email }, select: { id: true } });
  if (existing) {
    return { ok: false, message: "An account with this email already exists. Try signing in instead." };
  }

  const passwordHash = await hashPassword(password);
  const settings = await getSettings();
  const referrer = settings.referralEnabled ? await resolveReferralCode(rawReferral) : null;
  const welcomePct = referrer ? settings.referralFriendDiscountPct : settings.welcomeDiscountPct;
  const now = new Date();
  const referralCode = await generateUniqueReferralCode();
  const welcomeCouponCode = welcomePct > 0 ? await generateUniqueCouponCode("WELCOME") : null;

  let userId: string;
  try {
    const created = await db.$transaction(async (tx) => {
      if (welcomeCouponCode) {
        await tx.coupon.create({
          data: {
            code: welcomeCouponCode,
            type: "PERCENT",
            value: welcomePct,
            description: `${referrer ? "Referred friend" : "New account"} welcome discount — ${email}`,
            minSubtotalCents: settings.welcomeMinSubtotalCents,
            maxDiscountCents: settings.welcomeMaxDiscountCents > 0 ? settings.welcomeMaxDiscountCents : null,
            startsAt: now,
            endsAt: new Date(now.getTime() + settings.welcomeCouponDays * 24 * 60 * 60_000),
            usageLimit: 1,
            perCustomerLimit: 1,
            firstOrderOnly: true,
            active: true,
          },
        });
      }
      const user = await tx.user.create({
        data: {
          name,
          email,
          phone,
          passwordHash,
          role: "CUSTOMER",
          status: "ACTIVE",
          referralCode,
          welcomeCouponCode,
        },
        select: { id: true },
      });
      if (referrer) {
        await tx.referral.create({
          data: { referrerId: referrer.id, referredUserId: user.id, code: referrer.code, friendCouponCode: welcomeCouponCode },
        });
      }
      return user;
    });
    userId = created.id;
    await db.loyaltyAccount.create({ data: { userId } }).catch(() => undefined);
  } catch (err) {
    console.error("[auth] register failed", err);
    const code = (err as { code?: string }).code;
    if (code === "P2002") return { ok: false, message: "That email or phone number is already used by another account." };
    return { ok: false, message: "We couldn't create your account right now. Please try again." };
  }

  if (optIn) {
    await db.newsletterSubscriber
      .upsert({
        where: { email },
        create: { email, phone, source: "register" },
        update: { unsubscribedAt: null },
      })
      .catch(() => undefined);
  }

  await createSession(userId);
  await mergeCartsOnLogin(userId);
  await logAudit({
    actor: { id: userId, name, role: "CUSTOMER" },
    action: "auth.register",
    entity: "User",
    entityId: userId,
    meta: { referredBy: referrer?.id ?? null, welcomeCouponCode, welcomePct },
  });

  // Registration verification email (also carries the welcome discount + referral link).
  await sendVerificationEmail(
    { id: userId, name, email, referralCode, welcomeCouponCode },
    { referredByName: referrer?.name ?? null },
  ).catch((err) => console.error("[auth] verification email failed", err));

  redirect(next ?? "/account?welcome=1");
}

// ─── Email verification ──────────────────────────────────────────────────────

/** Re-send the verification link to a signed-in, unverified account. */
export async function resendVerificationEmailAction(_prev: AuthFormState, _formData: FormData): Promise<AuthFormState> {
  const user = await getSessionUser();
  if (!user) return { ok: false, message: "Sign in to resend your verification email." };
  if (user.emailVerifiedAt) return { ok: true, message: "Your email address is already verified." };

  const limit = rateLimit(`verify-resend:${user.id}`, 3, 15 * 60_000);
  if (!limit.ok) return { ok: false, message: "Too many requests. Please wait a few minutes before trying again." };

  const row = await db.user.findUnique({
    where: { id: user.id },
    select: { id: true, name: true, email: true, referralCode: true, welcomeCouponCode: true, status: true },
  });
  if (!row || row.status !== "ACTIVE") return { ok: false, message: "This account is not active. Please contact support." };

  const result = await sendVerificationEmail(row).catch((err) => {
    console.error("[auth] resend verification failed", err);
    return { ok: false, provider: "smtp", error: "send failed" };
  });
  await logAudit({ actor: user, action: "auth.verification_resent", entity: "User", entityId: user.id, meta: { provider: result.provider, ok: result.ok } });

  if (!result.ok) return { ok: false, message: "We couldn't send the verification email right now. Please try again shortly." };
  if (result.provider === "console") {
    return { ok: true, message: "Verification email generated, but SMTP delivery is not configured in this environment. Ask the site owner to set the SMTP_* variables." };
  }
  return { ok: true, message: `Verification email sent to ${user.email}. Check your inbox and spam folder.` };
}

// ─── Logout ──────────────────────────────────────────────────────────────────

export async function logoutAction(): Promise<void> {
  await destroySession();
  redirect("/");
}

// ─── Password reset ──────────────────────────────────────────────────────────

export async function forgotPasswordAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  if (!EMAIL_RE.test(email)) return { ok: false, message: "Enter a valid email address" };

  const ip = getClientIp(await headers());
  const limit = rateLimit(`forgot:${ip}`, 5, 30 * 60_000);
  if (!limit.ok) return { ok: false, message: "Too many requests. Please wait a while and try again." };

  const user = await db.user.findUnique({ where: { email }, select: { id: true, name: true, status: true } });
  if (user && user.status === "ACTIVE") {
    const token = createResetToken(user.id);
    const link = `${siteUrl()}/reset-password?token=${encodeURIComponent(token)}`;
    await notify({
      channel: "EMAIL",
      to: email,
      subject: "Reset your CHAP password",
      body: `Hi ${user.name},\n\nWe received a request to reset your CHAP password. Open this link within 1 hour to choose a new password:\n\n${link}\n\nIf you didn't request this, you can safely ignore this email.${BRAND_SIGNATURE}`,
      template: "password_reset",
      userId: user.id,
    }).catch(() => undefined);
  }

  // Always return the same response so we never reveal whether an email is registered
  return {
    ok: true,
    message: "If an account exists for that email, we've sent password reset instructions. Please check your inbox (and spam folder).",
  };
}

export async function resetPasswordAction(_prev: AuthFormState, formData: FormData): Promise<AuthFormState> {
  const token = String(formData.get("token") ?? "");
  const password = String(formData.get("password") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");

  const verified = verifyResetToken(token);
  if (!verified) return { ok: false, message: "This reset link is invalid or has expired. Please request a new one." };
  if (password.length < 8) return { ok: false, message: "Password must be at least 8 characters" };
  if (!/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return { ok: false, message: "Password must include both letters and numbers" };
  if (password !== confirm) return { ok: false, message: "Passwords do not match" };

  const user = await db.user.findUnique({ where: { id: verified.userId }, select: { id: true, status: true, name: true, role: true } });
  if (!user || user.status !== "ACTIVE") return { ok: false, message: "This account is not active. Please contact support." };

  const passwordHash = await hashPassword(password);
  await db.$transaction([
    db.user.update({ where: { id: user.id }, data: { passwordHash } }),
    db.session.deleteMany({ where: { userId: user.id } }),
  ]);
  await logAudit({ actor: { id: user.id, name: user.name, role: user.role }, action: "auth.password_reset", entity: "User", entityId: user.id });

  return { ok: true, message: "Your password has been updated. You can now sign in with your new password." };
}

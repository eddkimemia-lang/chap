import "server-only";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/audit";
import { formatKES } from "@/lib/money";
import { siteUrl } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import { randomCode } from "@/lib/utils";
import { sendReferralRewardEmail } from "@/modules/auth/emails";

function shortCode(length = 6): string {
  return randomCode(length);
}

/** Generate a unique customer referral code, e.g. FRIEND-8F3K2A. */
export async function generateUniqueReferralCode(): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const code = `FRIEND-${shortCode(6)}`;
    const clash = await db.user.findUnique({ where: { referralCode: code }, select: { id: true } });
    if (!clash) return code;
  }
  return `FRIEND-${shortCode(10)}`;
}

/** Generate a unique coupon code for personal welcome / referral reward discounts. */
export async function generateUniqueCouponCode(prefix: "WELCOME" | "REWARD"): Promise<string> {
  for (let i = 0; i < 8; i++) {
    const code = `${prefix}-${shortCode(6)}`;
    const clash = await db.coupon.findUnique({ where: { code }, select: { id: true } });
    if (!clash) return code;
  }
  return `${prefix}-${shortCode(10)}`;
}

/** Return the user's referral code, creating one lazily for accounts created before referrals existed. */
export async function ensureUserReferralCode(userId: string): Promise<string> {
  const user = await db.user.findUnique({ where: { id: userId }, select: { referralCode: true } });
  if (user?.referralCode) return user.referralCode;
  const code = await generateUniqueReferralCode();
  try {
    const updated = await db.user.update({ where: { id: userId }, data: { referralCode: code }, select: { referralCode: true } });
    return updated.referralCode ?? code;
  } catch {
    // Concurrent request created a code first — return whichever code is stored now.
    const again = await db.user.findUnique({ where: { id: userId }, select: { referralCode: true } });
    if (again?.referralCode) return again.referralCode;
    throw new Error("Could not create referral code");
  }
}

/** Resolve a referral code entered at registration to an active referrer. */
export async function resolveReferralCode(input: string | null | undefined) {
  const code = (input ?? "").trim().toUpperCase();
  if (!code) return null;
  const user = await db.user.findUnique({
    where: { referralCode: code },
    select: { id: true, name: true, status: true, referralCode: true },
  });
  if (!user || user.status !== "ACTIVE" || !user.referralCode) return null;
  return { id: user.id, name: user.name, code: user.referralCode };
}

export type ReferralSummary = Awaited<ReturnType<typeof getReferralSummary>>;

export async function getReferralSummary(userId: string) {
  const code = await ensureUserReferralCode(userId);
  const settings = await getSettings();
  const referrals = await db.referral.findMany({
    where: { referrerId: userId },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { referredUser: { select: { name: true, createdAt: true } } },
  });

  const rewarded = referrals.filter((r) => r.status === "REWARDED");
  const pending = referrals.filter((r) => r.status === "PENDING");
  const totalRewardCents = rewarded.reduce((sum, r) => sum + r.rewardCents, 0);
  const link = `${siteUrl()}/register?ref=${encodeURIComponent(code)}`;

  return {
    code,
    link,
    settings: {
      enabled: settings.referralEnabled,
      friendPct: settings.referralFriendDiscountPct,
      rewardCents: settings.referralRewardCents,
      rewardMinSpendCents: settings.referralRewardMinSpendCents,
      rewardExpiryDays: settings.referralRewardExpiryDays,
      welcomePct: settings.welcomeDiscountPct,
      welcomeMinSpendCents: settings.welcomeMinSubtotalCents,
      welcomeMaxDiscountCents: settings.welcomeMaxDiscountCents,
      welcomeCouponDays: settings.welcomeCouponDays,
    },
    stats: {
      total: referrals.length,
      pending: pending.length,
      rewarded: rewarded.length,
      totalRewardCents,
    },
    referrals: referrals.map((r) => ({
      id: r.id,
      friendName: r.referredUser.name,
      joinedAt: r.referredUser.createdAt,
      status: r.status,
      rewardCents: r.rewardCents,
      rewardCouponCode: r.rewardCouponCode,
      rewardedAt: r.rewardedAt,
    })),
  };
}

/**
 * Called when an order is marked delivered. If the buyer joined via a friend's referral,
 * issue the referrer a one-time reward coupon (idempotent — only the first delivered
 * order triggers it because the Referral row moves from PENDING to REWARDED).
 */
export async function rewardReferralForOrder(orderId: string): Promise<{ rewarded: boolean; couponCode?: string }> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    select: { id: true, orderNumber: true, userId: true, user: { select: { name: true } } },
  });
  if (!order?.userId) return { rewarded: false };

  const referral = await db.referral.findUnique({
    where: { referredUserId: order.userId },
    include: { referrer: { select: { id: true, name: true, email: true, status: true } } },
  });
  if (!referral || referral.status !== "PENDING") return { rewarded: false };
  if (referral.referrer.status !== "ACTIVE") return { rewarded: false };

  const settings = await getSettings();
  if (!settings.referralEnabled || settings.referralRewardCents <= 0) return { rewarded: false };

  const couponCode = await generateUniqueCouponCode("REWARD");
  const now = new Date();
  const endsAt = new Date(now.getTime() + settings.referralRewardExpiryDays * 24 * 60 * 60_000);
  const friendName = order.user?.name ?? "Your friend";

  const claimed = await db.$transaction(async (tx) => {
    const updated = await tx.referral.updateMany({
      where: { id: referral.id, status: "PENDING" },
      data: {
        status: "REWARDED",
        rewardCouponCode: couponCode,
        rewardCents: settings.referralRewardCents,
        rewardedAt: now,
      },
    });
    if (updated.count === 0) return false;
    await tx.coupon.create({
      data: {
        code: couponCode,
        type: "FIXED",
        value: settings.referralRewardCents,
        description: `Referral reward — ${referral.referrer.name} invited ${friendName}`,
        minSubtotalCents: settings.referralRewardMinSpendCents,
        startsAt: now,
        endsAt,
        usageLimit: 1,
        perCustomerLimit: 1,
        firstOrderOnly: false,
        active: true,
      },
    });
    return true;
  });
  if (!claimed) return { rewarded: false };

  await logAudit({
    action: "referral.rewarded",
    entity: "Referral",
    entityId: referral.id,
    meta: { referrerId: referral.referrerId, referredUserId: referral.referredUserId, orderId, orderNumber: order.orderNumber, couponCode, rewardCents: settings.referralRewardCents },
  });

  await sendReferralRewardEmail({
    referrer: referral.referrer,
    friendName,
    rewardCouponCode: couponCode,
    rewardCents: settings.referralRewardCents,
    minSpendCents: settings.referralRewardMinSpendCents,
    expiryDays: settings.referralRewardExpiryDays,
  }).catch((err) => console.error("[referrals] reward email failed", err));

  return { rewarded: true, couponCode };
}

/** Human-readable reward summary for emails/UI. */
export function referralOfferText(settings: { referralFriendDiscountPct: number; referralRewardCents: number; referralRewardMinSpendCents: number }): string {
  return `Give ${settings.referralFriendDiscountPct}% off, get ${formatKES(settings.referralRewardCents)} (min. spend ${formatKES(settings.referralRewardMinSpendCents)})`;
}

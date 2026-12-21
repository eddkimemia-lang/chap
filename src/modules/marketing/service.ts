import "server-only";
import type { Coupon } from "@prisma/client";
import { db } from "@/lib/db";
import { roundToShilling } from "@/lib/money";
import { computeCouponDiscount, couponWindowStatus } from "./coupons";

export type CouponValidation = {
  ok: boolean;
  reason?: string;
  coupon?: Coupon;
  discountCents: number;
  freeShipping: boolean;
};

/**
 * Validate a coupon code against the current cart and customer context.
 * Enforces: active window, global usage limit, first-order-only rule and
 * per-customer redemption limits.
 */
export async function validateCouponForCart(
  codeInput: string,
  lines: { categoryId: string; lineTotalCents: number }[],
  subtotalCents: number,
  ctx: { userId?: string | null; email?: string | null },
): Promise<CouponValidation> {
  const code = codeInput.trim().toUpperCase();
  if (!code) return { ok: false, reason: "Enter a coupon code", discountCents: 0, freeShipping: false };
  const coupon = await db.coupon.findUnique({ where: { code } });
  if (!coupon) return { ok: false, reason: "That coupon code is not valid", discountCents: 0, freeShipping: false };

  const window = couponWindowStatus(coupon);
  if (!window.ok) return { ok: false, reason: window.reason, discountCents: 0, freeShipping: false };

  if (coupon.firstOrderOnly) {
    const prior = await db.order.count({
      where: {
        status: { not: "CANCELLED" },
        OR: [
          ...(ctx.userId ? [{ userId: ctx.userId }] : []),
          ...(ctx.email ? [{ email: ctx.email.toLowerCase() }] : []),
        ],
      },
    });
    if (prior > 0) return { ok: false, reason: "This coupon is valid on your first order only", discountCents: 0, freeShipping: false };
  }

  if (coupon.perCustomerLimit && (ctx.userId || ctx.email)) {
    const used = await db.couponRedemption.count({
      where: {
        couponId: coupon.id,
        OR: [
          ...(ctx.userId ? [{ userId: ctx.userId }] : []),
          ...(ctx.email ? [{ email: ctx.email.toLowerCase() }] : []),
        ],
      },
    });
    if (used >= coupon.perCustomerLimit) {
      return { ok: false, reason: "You have already used this coupon the maximum number of times", discountCents: 0, freeShipping: false };
    }
  }

  const eligibleSubtotal = coupon.categoryId
    ? lines.filter((l) => l.categoryId === coupon.categoryId).reduce((s, l) => s + l.lineTotalCents, 0)
    : subtotalCents;

  const calc = computeCouponDiscount(coupon, subtotalCents, eligibleSubtotal);
  if (!calc.eligible) return { ok: false, reason: calc.reason, discountCents: 0, freeShipping: false };
  // Round to whole shillings here so cart, checkout preview and the placed order all agree.
  return { ok: true, coupon, discountCents: Math.min(roundToShilling(calc.discountCents), subtotalCents), freeShipping: calc.freeShipping };
}

// ─── Newsletter ──────────────────────────────────────────────────────────────

export async function subscribeNewsletter(input: { email: string; phone?: string | null; source?: string }): Promise<{ ok: boolean; message: string }> {
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Enter a valid email address" };
  await db.newsletterSubscriber.upsert({
    where: { email },
    create: { email, phone: input.phone?.trim() || null, source: input.source ?? "website" },
    update: { phone: input.phone?.trim() || undefined, unsubscribedAt: null },
  });
  return { ok: true, message: "You're in! Watch your inbox for Super Deals." };
}

export async function unsubscribeNewsletter(email: string): Promise<void> {
  await db.newsletterSubscriber.updateMany({ where: { email: email.trim().toLowerCase() }, data: { unsubscribedAt: new Date() } });
}

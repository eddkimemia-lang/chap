import type { CouponType } from "@prisma/client";

export type CouponLike = {
  type: CouponType;
  value: number; // percent (0-100) for PERCENT, cents for FIXED
  minSubtotalCents?: number | null;
  maxDiscountCents?: number | null;
  categoryId?: string | null;
};

/**
 * Pure coupon discount calculator.
 * `eligibleSubtotalCents` is the subtotal of items the coupon applies to
 * (the whole subtotal unless the coupon is category-scoped).
 */
export function computeCouponDiscount(
  coupon: CouponLike,
  subtotalCents: number,
  eligibleSubtotalCents: number = subtotalCents,
): { discountCents: number; freeShipping: boolean; eligible: boolean; reason?: string } {
  if (coupon.minSubtotalCents && subtotalCents < coupon.minSubtotalCents) {
    return { discountCents: 0, freeShipping: false, eligible: false, reason: "Cart subtotal is below the minimum for this coupon" };
  }
  if (coupon.categoryId && eligibleSubtotalCents <= 0) {
    return { discountCents: 0, freeShipping: false, eligible: false, reason: "Coupon only applies to products in a specific category" };
  }
  if (coupon.type === "FREE_SHIPPING") {
    return { discountCents: 0, freeShipping: true, eligible: true };
  }
  const base = Math.max(0, eligibleSubtotalCents);
  let discount = 0;
  if (coupon.type === "PERCENT") {
    discount = Math.round((base * Math.min(100, Math.max(0, coupon.value))) / 100);
  } else if (coupon.type === "FIXED") {
    discount = Math.round(coupon.value);
  }
  if (coupon.maxDiscountCents) discount = Math.min(discount, coupon.maxDiscountCents);
  discount = Math.max(0, Math.min(discount, subtotalCents));
  return { discountCents: discount, freeShipping: false, eligible: true };
}

/** Validate date window, usage limits and active flag of a coupon row. */
export function couponWindowStatus(
  coupon: { active: boolean; startsAt?: Date | null; endsAt?: Date | null; usageLimit?: number | null; usedCount: number },
  now: Date = new Date(),
): { ok: boolean; reason?: string } {
  if (!coupon.active) return { ok: false, reason: "This coupon is no longer active" };
  if (coupon.startsAt && coupon.startsAt > now) return { ok: false, reason: "This coupon is not active yet" };
  if (coupon.endsAt && coupon.endsAt < now) return { ok: false, reason: "This coupon has expired" };
  if (coupon.usageLimit !== null && coupon.usageLimit !== undefined && coupon.usedCount >= coupon.usageLimit) {
    return { ok: false, reason: "This coupon has reached its usage limit" };
  }
  return { ok: true };
}

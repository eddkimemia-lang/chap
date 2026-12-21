import { describe, expect, it } from "vitest";
import { computeCouponDiscount, couponWindowStatus } from "@/modules/marketing/coupons";

describe("computeCouponDiscount", () => {
  it("computes percentage discounts", () => {
    const r = computeCouponDiscount({ type: "PERCENT", value: 10 }, 100_000);
    expect(r).toEqual({ discountCents: 10000, freeShipping: false, eligible: true });
  });

  it("caps percentage discounts at maxDiscountCents", () => {
    const r = computeCouponDiscount({ type: "PERCENT", value: 20, maxDiscountCents: 15_000 }, 100_000);
    expect(r.discountCents).toBe(15000);
    expect(r.eligible).toBe(true);
  });

  it("computes fixed discounts stored in cents", () => {
    const r = computeCouponDiscount({ type: "FIXED", value: 50_000 }, 80_000);
    expect(r.discountCents).toBe(50000);
  });

  it("never discounts more than the subtotal", () => {
    const r = computeCouponDiscount({ type: "FIXED", value: 50_000 }, 30_000);
    expect(r.discountCents).toBe(30000);
  });

  it("rejects orders below the minimum subtotal", () => {
    const r = computeCouponDiscount({ type: "FIXED", value: 50_000, minSubtotalCents: 100_000 }, 99_999);
    expect(r.eligible).toBe(false);
    expect(r.discountCents).toBe(0);
    expect(r.reason).toMatch(/minimum/i);
  });

  it("handles free-shipping coupons", () => {
    const r = computeCouponDiscount({ type: "FREE_SHIPPING", value: 0, minSubtotalCents: 300_000 }, 350_000);
    expect(r).toEqual({ discountCents: 0, freeShipping: true, eligible: true });
  });

  it("rejects free-shipping coupons below the minimum subtotal", () => {
    const r = computeCouponDiscount({ type: "FREE_SHIPPING", value: 0, minSubtotalCents: 300_000 }, 250_000);
    expect(r.eligible).toBe(false);
    expect(r.freeShipping).toBe(false);
  });

  it("applies category-scoped coupons only to eligible items", () => {
    const coupon = { type: "PERCENT" as const, value: 15, categoryId: "electronics", maxDiscountCents: 500_000 };
    expect(computeCouponDiscount(coupon, 200_000, 0).eligible).toBe(false);
    const r = computeCouponDiscount(coupon, 200_000, 100_000);
    expect(r.eligible).toBe(true);
    expect(r.discountCents).toBe(15000);
  });

  it("clamps percent values to 0–100", () => {
    expect(computeCouponDiscount({ type: "PERCENT", value: 150 }, 100_000).discountCents).toBe(100000);
    expect(computeCouponDiscount({ type: "PERCENT", value: -10 }, 100_000).discountCents).toBe(0);
  });
});

describe("couponWindowStatus", () => {
  const now = new Date("2026-06-15T12:00:00Z");
  it("accepts an active coupon inside its window", () => {
    expect(couponWindowStatus({ active: true, startsAt: new Date("2026-06-01"), endsAt: new Date("2026-06-30"), usageLimit: 100, usedCount: 5 }, now)).toEqual({ ok: true });
  });
  it("rejects inactive coupons", () => {
    expect(couponWindowStatus({ active: false, usedCount: 0 }, now).ok).toBe(false);
  });
  it("rejects coupons that have not started", () => {
    expect(couponWindowStatus({ active: true, startsAt: new Date("2026-06-20"), usedCount: 0 }, now)).toMatchObject({ ok: false });
  });
  it("rejects expired coupons", () => {
    expect(couponWindowStatus({ active: true, endsAt: new Date("2026-06-10"), usedCount: 0 }, now).reason).toMatch(/expired/i);
  });
  it("rejects coupons that reached their usage limit", () => {
    expect(couponWindowStatus({ active: true, usageLimit: 10, usedCount: 10 }, now).reason).toMatch(/limit/i);
    expect(couponWindowStatus({ active: true, usageLimit: 10, usedCount: 9 }, now).ok).toBe(true);
    expect(couponWindowStatus({ active: true, usageLimit: null, usedCount: 9999 }, now).ok).toBe(true);
  });
});

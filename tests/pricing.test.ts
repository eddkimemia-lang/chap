import { describe, expect, it } from "vitest";
import { computePricing, isDiscountWithinFloor, PRICE_ROUNDING_STEP_CENTS, suggestBundlePrice } from "@/modules/pricing/engine";

const BASE = { paymentFeePct: 1.5, resellerCommissionPct: 4, deliverySubsidyCents: 15000, minMarginPct: 8 };

describe("computePricing", () => {
  it("ignores profitability flags when no cost is set but still deducts variable fees", () => {
    const r = computePricing({ sellingPriceCents: 1_000_000, costCents: 0, paymentFeePct: 1.5, resellerCommissionPct: 4 });
    expect(r.flags.hasCost).toBe(false);
    expect(r.flags.lossMaking).toBe(false);
    expect(r.flags.belowMinMargin).toBe(false);
    expect(r.paymentFeeCents).toBe(15000); // 1.5%
    expect(r.resellerCommissionCents).toBe(40000); // 4%
    expect(r.contributionProfitCents).toBe(945000);
  });

  it("calculates true contribution profit after payment fees, reseller commission and delivery subsidy", () => {
    const r = computePricing({ ...BASE, costCents: 500_000, sellingPriceCents: 650_000 });
    expect(r.grossSpreadCents).toBe(150000);
    expect(r.paymentFeeCents).toBe(9750);
    expect(r.resellerCommissionCents).toBe(26000);
    expect(r.fixedVariableCents).toBe(15000);
    expect(r.totalVariableCents).toBe(50750);
    expect(r.contributionProfitCents).toBe(99250);
    expect(r.contributionMarginPct).toBeCloseTo(15.27, 1);
    expect(r.grossMarginPct).toBeCloseTo(23.08, 1);
    expect(r.floorPriceCents).toBe(544974);
    expect(r.minPriceCents).toBe(595376);
    expect(r.suggestedPriceCents).toBe(600000);
    expect(r.maxSafeDiscountPct).toBe(8);
    expect(r.flags).toMatchObject({ hasCost: true, lossMaking: false, belowMinMargin: false, lowMargin: false, discountUnsafe: false });
  });

  it("flags loss-making products", () => {
    const r = computePricing({ costCents: 500_000, sellingPriceCents: 450_000, paymentFeePct: 1.5, resellerCommissionPct: 4 });
    expect(r.contributionProfitCents).toBe(-74750);
    expect(r.flags.lossMaking).toBe(true);
    expect(r.flags.belowMinMargin).toBe(true);
  });

  it("flags loss-making products even when price sits above cost (fees push it under)", () => {
    // 520,000 price vs 500,000 cost looks like a 20,000 spread, but fees exceed it.
    const r = computePricing({ costCents: 500_000, sellingPriceCents: 520_000, paymentFeePct: 1.5, resellerCommissionPct: 4 });
    expect(r.grossSpreadCents).toBe(20000);
    expect(r.totalVariableCents).toBe(28600);
    expect(r.contributionProfitCents).toBe(-8600);
    expect(r.flags.lossMaking).toBe(true);
  });

  it("applies promotional discounts before computing fees and profit", () => {
    const r = computePricing({ ...BASE, costCents: 500_000, sellingPriceCents: 650_000, discountPct: 20 });
    expect(r.effectivePriceCents).toBe(520000);
    expect(r.paymentFeeCents).toBe(7800);
    expect(r.resellerCommissionCents).toBe(20800);
    // 520,000 − 500,000 cost − 28,600 fees − 15,000 delivery subsidy
    expect(r.contributionProfitCents).toBe(-23600);
    expect(r.flags.discountUnsafe).toBe(true);
    expect(r.flags.lossMaking).toBe(true);
  });

  it("flags a low margin when contribution margin is within 4 points of the floor", () => {
    // price 605,000 → contribution = 605000-500000-15000-0.055*605000 = 56725 → 9.38% vs 8% floor → lowMargin
    const r = computePricing({ ...BASE, costCents: 500_000, sellingPriceCents: 605_000 });
    expect(r.flags.belowMinMargin).toBe(false);
    expect(r.flags.lowMargin).toBe(true);
    expect(r.flags.lossMaking).toBe(false);
  });

  it("handles zero price safely", () => {
    const r = computePricing({ costCents: 500_000, sellingPriceCents: 0 });
    expect(r.effectivePriceCents).toBe(0);
    expect(r.contributionMarginPct).toBe(0);
    expect(r.flags.lossMaking).toBe(true);
  });

  it("rounds the suggested price up to the KES 50 step", () => {
    expect(PRICE_ROUNDING_STEP_CENTS).toBe(5000);
    const r = computePricing({ costCents: 100_000, sellingPriceCents: 200_000, paymentFeePct: 1.5, resellerCommissionPct: 4, minMarginPct: 8 });
    expect(r.minPriceCents).toBe(115607);
    expect(r.suggestedPriceCents).toBe(120000);
    expect(r.suggestedPriceCents % PRICE_ROUNDING_STEP_CENTS).toBe(0);
  });
});

describe("isDiscountWithinFloor", () => {
  const input = { ...BASE, costCents: 500_000, sellingPriceCents: 650_000 };
  it("allows discounts that keep the effective price at or above the minimum", () => {
    expect(isDiscountWithinFloor({ ...input, discountPct: 8 })).toBe(true);
  });
  it("blocks discounts that push the effective price below the minimum", () => {
    expect(isDiscountWithinFloor({ ...input, discountPct: 9 })).toBe(false);
  });
  it("always allows discounts when no cost price is recorded", () => {
    expect(isDiscountWithinFloor({ costCents: 0, sellingPriceCents: 650_000, discountPct: 50 })).toBe(true);
  });
});

describe("suggestBundlePrice", () => {
  const items = [
    { priceCents: 200_000, costCents: 120_000, quantity: 1 },
    { priceCents: 100_000, costCents: 60_000, quantity: 2 },
  ];
  const fees = { paymentFeePct: 1.5, resellerCommissionPct: 4, minMarginPct: 8 };

  it("prices a bundle at the regular total less the bundle discount", () => {
    const s = suggestBundlePrice(items, 10, fees);
    expect(s.regularTotalCents).toBe(400000);
    expect(s.bundlePriceCents).toBe(360000);
    expect(s.savingsCents).toBe(40000);
    expect(s.pricing.contributionProfitCents).toBe(100200);
    expect(s.safe).toBe(true);
  });

  it("marks deep bundle discounts as unsafe", () => {
    const s = suggestBundlePrice(items, 50, fees);
    expect(s.bundlePriceCents).toBe(200000);
    expect(s.pricing.flags.belowMinMargin).toBe(true);
    expect(s.safe).toBe(false);
  });

  it("treats bundles with no cost data as safe", () => {
    const s = suggestBundlePrice([{ priceCents: 100_000, costCents: 0 }], 30, fees);
    expect(s.safe).toBe(true);
    expect(s.pricing.flags.hasCost).toBe(false);
  });
});

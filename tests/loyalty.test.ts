import { describe, expect, it } from "vitest";
import {
  TIER_LABEL,
  computeEarnedPoints,
  earnMultiplierForTier,
  maxRedeemablePoints,
  tierForLifetimeSpent,
} from "@/modules/loyalty/service";

const tiers = { tierPlusCents: 5_000_000, tierVipCents: 20_000_000 };
const multipliers = { plusEarnMultiplier: 1.25, vipEarnMultiplier: 1.5 };

describe("computeEarnedPoints", () => {
  it("awards 1 point per KES 100 by default", () => {
    expect(computeEarnedPoints(100_000, 1, 1)).toBe(10);
    expect(computeEarnedPoints(999_999, 1, 1)).toBe(99);
  });
  it("ignores amounts below KES 100", () => {
    expect(computeEarnedPoints(9_999, 1, 1)).toBe(0);
    expect(computeEarnedPoints(0, 1, 1)).toBe(0);
    expect(computeEarnedPoints(-5000, 1, 1)).toBe(0);
  });
  it("applies the tier multiplier and rounds down", () => {
    expect(computeEarnedPoints(100_000, 1, 1.25)).toBe(12);
    expect(computeEarnedPoints(100_000, 1, 1.5)).toBe(15);
    expect(computeEarnedPoints(150_000, 2, 1.25)).toBe(37);
  });
});

describe("tierForLifetimeSpent", () => {
  it("classifies STARTER, PLUS and VIP at the configured thresholds", () => {
    expect(tierForLifetimeSpent(0, tiers)).toBe("STARTER");
    expect(tierForLifetimeSpent(4_999_999, tiers)).toBe("STARTER");
    expect(tierForLifetimeSpent(5_000_000, tiers)).toBe("PLUS");
    expect(tierForLifetimeSpent(19_999_999, tiers)).toBe("PLUS");
    expect(tierForLifetimeSpent(20_000_000, tiers)).toBe("VIP");
  });
});

describe("earnMultiplierForTier", () => {
  it("returns the configured multiplier per tier", () => {
    expect(earnMultiplierForTier("STARTER", multipliers)).toBe(1);
    expect(earnMultiplierForTier("PLUS", multipliers)).toBe(1.25);
    expect(earnMultiplierForTier("VIP", multipliers)).toBe(1.5);
  });
});

describe("maxRedeemablePoints", () => {
  const settings = { loyaltyPointValueCents: 100, loyaltyMaxRedeemPct: 20 };

  it("caps redemption at 20% of the subtotal by default", () => {
    expect(maxRedeemablePoints(5000, 100_000, settings)).toEqual({ points: 200, valueCents: 20000 });
  });
  it("never exceeds the customer's balance", () => {
    expect(maxRedeemablePoints(150, 100_000, settings)).toEqual({ points: 150, valueCents: 15000 });
  });
  it("returns zero for invalid inputs", () => {
    expect(maxRedeemablePoints(0, 100_000, settings)).toEqual({ points: 0, valueCents: 0 });
    expect(maxRedeemablePoints(500, 0, settings)).toEqual({ points: 0, valueCents: 0 });
    expect(maxRedeemablePoints(500, 100_000, { ...settings, loyaltyPointValueCents: 0 })).toEqual({ points: 0, valueCents: 0 });
  });
  it("floors fractional points", () => {
    // 20% of 1,050 = 210 cents → 2 points at 100 cents each
    expect(maxRedeemablePoints(500, 1_050, settings)).toEqual({ points: 2, valueCents: 200 });
  });
});

describe("TIER_LABEL", () => {
  it("uses customer-facing tier names", () => {
    expect(TIER_LABEL).toEqual({ STARTER: "Chap Starter", PLUS: "Chap Plus", VIP: "Chap VIP" });
  });
});

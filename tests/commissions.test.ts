import { describe, expect, it } from "vitest";
import { calculateCommissionCents, resolveCommissionRate } from "@/modules/commissions/service";

describe("calculateCommissionCents", () => {
  it("calculates a percentage of the line total rounded to cents", () => {
    expect(calculateCommissionCents(4_699_900, 4)).toBe(187_996);
    expect(calculateCommissionCents(4_699_900, 3)).toBe(140_997);
  });

  it("rounds to the nearest cent", () => {
    expect(calculateCommissionCents(1333, 2.5)).toBe(33);
    expect(calculateCommissionCents(1499, 4)).toBe(60);
  });

  it("returns zero for empty lines or zero/negative rates", () => {
    expect(calculateCommissionCents(0, 5)).toBe(0);
    expect(calculateCommissionCents(-1000, 5)).toBe(0);
    expect(calculateCommissionCents(10_000, 0)).toBe(0);
    expect(calculateCommissionCents(10_000, -2)).toBe(0);
  });
});

describe("resolveCommissionRate", () => {
  it("prefers the product override when set (including 0% opt-outs)", () => {
    expect(resolveCommissionRate(6, 4)).toBe(6);
    expect(resolveCommissionRate(0, 4)).toBe(0);
  });
  it("falls back to the store default when no override exists", () => {
    expect(resolveCommissionRate(null, 4)).toBe(4);
    expect(resolveCommissionRate(undefined, 5)).toBe(5);
  });
});

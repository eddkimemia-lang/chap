import { describe, expect, it } from "vitest";
import { calcDeliveryFee, etaTextFor } from "@/modules/delivery/service";

describe("calcDeliveryFee", () => {
  const zone = { baseFeeCents: 19900, perKgFeeCents: 3000 };

  it("charges only the base fee for parcels up to 1kg", () => {
    expect(calcDeliveryFee({ ...zone, weightGrams: 500, method: "DOORSTEP" })).toBe(19900);
    expect(calcDeliveryFee({ ...zone, weightGrams: 1000, method: "DOORSTEP" })).toBe(19900);
  });

  it("charges the per-kg fee for each additional (or part) kilogram", () => {
    expect(calcDeliveryFee({ ...zone, weightGrams: 1001, method: "DOORSTEP" })).toBe(22900);
    expect(calcDeliveryFee({ ...zone, weightGrams: 2500, method: "COURIER" })).toBe(25900);
    expect(calcDeliveryFee({ ...zone, weightGrams: 3200, method: "COURIER" })).toBe(28900);
  });

  it("treats a heavy item like a fridge as multiple kilograms", () => {
    // 52kg → 51 extra kg × KES 30 = KES 1,530 + KES 199 base
    expect(calcDeliveryFee({ ...zone, weightGrams: 52000, method: "DOORSTEP" })).toBe(19900 + 51 * 3000);
  });

  it("handles zero or negative weight like the base parcel", () => {
    expect(calcDeliveryFee({ ...zone, weightGrams: 0, method: "DOORSTEP" })).toBe(19900);
    expect(calcDeliveryFee({ ...zone, weightGrams: -500, method: "DOORSTEP" })).toBe(19900);
  });

  it("charges half the base fee for pickup points and ignores weight", () => {
    expect(calcDeliveryFee({ baseFeeCents: 34900, perKgFeeCents: 5000, weightGrams: 20000, method: "PICKUP" })).toBe(17450);
    expect(calcDeliveryFee({ ...zone, weightGrams: 500, method: "PICKUP" })).toBe(9950);
  });
});

describe("etaTextFor", () => {
  it("formats sub-24-hour windows in hours", () => {
    expect(etaTextFor({ etaMinHours: 4, etaMaxHours: 24 } as never)).toBe("4 hrs – 1 day");
  });
  it("uses singular 'day' for 24 hours and plural for 48+", () => {
    expect(etaTextFor({ etaMinHours: 24, etaMaxHours: 24 } as never)).toBe("1 day");
    expect(etaTextFor({ etaMinHours: 48, etaMaxHours: 72 } as never)).toBe("2 days – 3 days");
    expect(etaTextFor({ etaMinHours: 12, etaMaxHours: 36 } as never)).toBe("12 hrs – 2 days");
  });
});

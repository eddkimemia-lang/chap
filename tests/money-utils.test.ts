import { describe, expect, it } from "vitest";
import {
  centsToKes,
  centsToMpesaAmount,
  discountPct,
  formatKES,
  grossMarginPct,
  kesToCents,
  pctOf,
  roundToShilling,
} from "@/lib/money";
import {
  csvEscape,
  maskPhone,
  normalizeKenyanPhone,
  parseCsv,
  parseJson,
  randomCode,
  slugify,
  toCsv,
  truncate,
} from "@/lib/utils";

describe("money helpers", () => {
  it("converts KES to integer cents without float drift", () => {
    expect(kesToCents(12999)).toBe(1299900);
    expect(kesToCents(19.99)).toBe(1999);
    expect(kesToCents(0.1 + 0.2)).toBe(30);
    expect(centsToKes(1999)).toBe(19.99);
  });

  it("rounds to whole shillings for M-Pesa", () => {
    expect(roundToShilling(199_949)).toBe(199_900);
    expect(roundToShilling(199_950)).toBe(200_000);
    expect(centsToMpesaAmount(199_999)).toBe(2000);
    expect(centsToMpesaAmount(0)).toBe(1);
  });

  it("calculates percentages of amounts", () => {
    expect(pctOf(100_000, 1.5)).toBe(1500);
    expect(pctOf(469_990, 4)).toBe(18800);
    expect(pctOf(0, 10)).toBe(0);
  });

  it("formats KES amounts for display", () => {
    expect(formatKES(1_234_500)).toBe("KES 12,345");
    expect(formatKES(199_999)).toBe("KES 1,999.99");
    expect(formatKES(-50_000)).toBe("-KES 500");
    expect(formatKES(0)).toBe("KES 0");
    expect(formatKES(Number.NaN)).toBe("KES 0");
  });

  it("computes discounts and margins", () => {
    expect(discountPct(800, 1000)).toBe(20);
    expect(discountPct(1000, 1000)).toBe(0);
    expect(discountPct(1000, null)).toBe(0);
    expect(discountPct(1000, 900)).toBe(0);
    expect(grossMarginPct(1000, 600)).toBeCloseTo(40, 5);
    expect(grossMarginPct(0, 100)).toBe(0);
  });
});

describe("phone helpers", () => {
  it("normalises Kenyan mobile numbers to 2547XXXXXXXX / 2541XXXXXXXX", () => {
    expect(normalizeKenyanPhone("0712345678")).toBe("254712345678");
    expect(normalizeKenyanPhone("+254 712 345 678")).toBe("254712345678");
    expect(normalizeKenyanPhone("254712345678")).toBe("254712345678");
    expect(normalizeKenyanPhone("0110123456")).toBe("254110123456");
    expect(normalizeKenyanPhone("712345678")).toBe("254712345678");
  });

  it("rejects invalid phone numbers", () => {
    expect(normalizeKenyanPhone("0812345678")).toBeNull();
    expect(normalizeKenyanPhone("12345")).toBeNull();
    expect(normalizeKenyanPhone("")).toBeNull();
  });

  it("masks phone numbers for privacy", () => {
    expect(maskPhone("0712345678")).toBe("07123***678");
    expect(maskPhone(null)).toBe("");
    expect(maskPhone("123")).toBe("123");
  });
});

describe("text & CSV helpers", () => {
  it("slugifies names into URL-safe slugs", () => {
    expect(slugify("HP Pavilion 15\" — Core i5!!")).toBe("hp-pavilion-15-core-i5");
    expect(slugify("  Samsung Galaxy  A55 5G ")).toBe("samsung-galaxy-a55-5g");
    expect(slugify("Nike Air Force 1 '07 — White")).toBe("nike-air-force-1-07-white");
  });

  it("generates human-friendly random codes", () => {
    const code = randomCode(8);
    expect(code).toHaveLength(8);
    expect(code).toMatch(/^[A-HJ-NP-Z2-9]+$/);
    expect(randomCode(8)).not.toBe(randomCode(8));
  });

  it("escapes and builds CSV safely", () => {
    expect(csvEscape('a,"b"')).toBe('"a,""b"""');
    expect(csvEscape("plain")).toBe("plain");
    expect(parseCsv('a,b\n"x, y",2\n')).toEqual([
      ["a", "b"],
      ["x, y", "2"],
    ]);
    expect(toCsv(["a", "b"], [["1", "x,y"]])).toBe('a,b\r\n1,"x,y"');
  });

  it("truncates long text and parses JSON safely", () => {
    expect(truncate("hello world", 8)).toBe("hello w…");
    expect(truncate("short", 20)).toBe("short");
    expect(parseJson(null, 5)).toBe(5);
    expect(parseJson({ a: 1 }, {})).toEqual({ a: 1 });
  });
});

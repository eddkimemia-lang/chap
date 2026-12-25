import { describe, expect, it } from "vitest";
import { hashString, mulberry32, pageSlice, pickRotated, rotationSeed, seededShuffle } from "@/modules/catalog/rotation";
import { parseRotationToken } from "@/modules/catalog/params";

/** Simulate the server-side seed recipe: visitorKey + refresh nonce + section scope. */
const seedFor = (visitorKey: string, nonce: string, scope: string) => rotationSeed([visitorKey, nonce, scope]);

const CATALOGUE = Array.from({ length: 104 }, (_, i) => `product-${i + 1}`);

describe("seeded product rotation", () => {
  it("hashes deterministically and separates different inputs and part boundaries", () => {
    expect(hashString("chap")).toBe(hashString("chap"));
    expect(hashString("chap")).not.toBe(hashString("chao"));
    expect(rotationSeed(["ab", "c"])).not.toBe(rotationSeed(["a", "bc"]));
    expect(rotationSeed(["visitor", "nonce", "scope"])).not.toBe(rotationSeed(["visitor", "nonce", "other"]));
  });

  it("mulberry32 stays in [0, 1) and is deterministic per seed", () => {
    const a = mulberry32(12345);
    const b = mulberry32(12345);
    for (let i = 0; i < 50; i++) {
      const x = a();
      expect(x).toBeGreaterThanOrEqual(0);
      expect(x).toBeLessThan(1);
      expect(x).toBe(b());
    }
  });

  it("seededShuffle is deterministic for a seed and preserves every item exactly once", () => {
    const first = seededShuffle(CATALOGUE, 42);
    const second = seededShuffle(CATALOGUE, 42);
    expect(first).toEqual(second);
    expect(first).not.toEqual(CATALOGUE);
    expect([...first].sort()).toEqual([...CATALOGUE].sort());
    expect(new Set(first).size).toBe(CATALOGUE.length);
    expect(CATALOGUE[0]).toBe("product-1"); // input array is not mutated
  });

  it("same visitor + same refresh + same section → identical mix", () => {
    const seedA = seedFor("visitor-A", "nonce-1", "home:trending");
    const seedB = seedFor("visitor-A", "nonce-1", "home:trending");
    expect(seedA).toBe(seedB);
    expect(pickRotated(CATALOGUE, 10, seedA)).toEqual(pickRotated(CATALOGUE, 10, seedB));
  });

  it("every refresh (new nonce) shows a different mix of products", () => {
    const visitor = "visitor-A";
    const mixes = new Set<string>();
    for (const nonce of ["refresh-1", "refresh-2", "refresh-3", "refresh-4", "refresh-5"]) {
      const picked = pickRotated(CATALOGUE, 10, seedFor(visitor, nonce, "home:trending"));
      expect(picked).toHaveLength(10);
      expect(new Set(picked).size).toBe(10);
      mixes.add(picked.join(","));
    }
    // Five refreshes should not collapse into the same slate.
    expect(mixes.size).toBeGreaterThanOrEqual(4);
  });

  it("different customers see different products for the same refresh and section", () => {
    const nonce = "refresh-1";
    const seen = new Set<string>();
    for (const visitor of ["visitor-A", "visitor-B", "visitor-C", "visitor-D", "visitor-E"]) {
      const picked = pickRotated(CATALOGUE, 10, seedFor(visitor, nonce, "home:trending"));
      seen.add(picked.join(","));
    }
    expect(seen.size).toBeGreaterThanOrEqual(4);
  });

  it("rotates sections independently for the same visitor and refresh", () => {
    const trending = pickRotated(CATALOGUE, 10, seedFor("visitor-A", "nonce-1", "home:trending"));
    const bestSellers = pickRotated(CATALOGUE, 10, seedFor("visitor-A", "nonce-1", "home:best-sellers"));
    expect(trending).not.toEqual(bestSellers);
  });

  it("rotates listings per visitor and keeps pagination consistent (no gaps, no repeats)", () => {
    const seed = seedFor("visitor-A", "listing-token", "listing");
    const ordered = seededShuffle(CATALOGUE, seed);
    const perPage = 24;
    const pages = Math.ceil(ordered.length / perPage);
    const collected: string[] = [];
    for (let page = 1; page <= pages; page++) collected.push(...pageSlice(ordered, page, perPage));
    expect(collected).toEqual(ordered);
    expect(new Set(collected).size).toBe(CATALOGUE.length);
    expect([...collected].sort()).toEqual([...CATALOGUE].sort());

    // A different customer using the same shared `?r=` token still gets a different order.
    const otherCustomer = seededShuffle(CATALOGUE, seedFor("visitor-B", "listing-token", "listing"));
    expect(pageSlice(otherCustomer, 1, perPage)).not.toEqual(pageSlice(ordered, 1, perPage));

    // A new refresh without a token gets a fresh order for the same visitor.
    const refreshed = seededShuffle(CATALOGUE, seedFor("visitor-A", "nonce-2", "listing"));
    expect(pageSlice(refreshed, 1, perPage)).not.toEqual(pageSlice(ordered, 1, perPage));
  });

  it("pickRotated returns at most `count` unique items and handles edge cases", () => {
    expect(pickRotated(CATALOGUE, 0, 1)).toEqual([]);
    expect(pickRotated([], 5, 1)).toEqual([]);
    const picked = pickRotated(["a", "b", "c"], 5, 7);
    expect([...picked].sort()).toEqual(["a", "b", "c"]);
    expect(new Set(pickRotated(CATALOGUE, 24, 99)).size).toBe(24);
  });

  it("pageSlice clamps invalid page numbers safely", () => {
    const list = [1, 2, 3, 4, 5];
    expect(pageSlice(list, 1, 2)).toEqual([1, 2]);
    expect(pageSlice(list, 3, 2)).toEqual([5]);
    expect(pageSlice(list, 0, 2)).toEqual([1, 2]);
    expect(pageSlice(list, 4, 2)).toEqual([]);
  });

  it("validates ?r= rotation tokens", () => {
    expect(parseRotationToken("abcDEF123_-")).toBe("abcDEF123_-");
    expect(parseRotationToken("short")).toBeUndefined();
    expect(parseRotationToken("<script>alert(1)</script>")).toBeUndefined();
    expect(parseRotationToken(["validtoken123", "other"])).toBe("validtoken123");
    expect(parseRotationToken(undefined)).toBeUndefined();
  });
});

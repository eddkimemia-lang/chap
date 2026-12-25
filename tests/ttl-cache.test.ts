import { afterEach, describe, expect, it, vi } from "vitest";
import { cachedTtl, invalidateTtl } from "@/lib/ttl-cache";

const sleep = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

afterEach(() => invalidateTtl());

describe("cachedTtl", () => {
  it("serves repeated reads from cache within the TTL", async () => {
    const loader = vi.fn(async () => ({ value: 42 }));
    const first = await cachedTtl("t:basic", 1000, loader);
    const second = await cachedTtl("t:basic", 1000, loader);
    expect(second).toBe(first);
    expect(loader).toHaveBeenCalledTimes(1);
  });

  it("de-duplicates concurrent loads into a single query (single-flight)", async () => {
    let calls = 0;
    const loader = async () => {
      calls += 1;
      await sleep(20);
      return `result-${calls}`;
    };
    const results = await Promise.all(Array.from({ length: 8 }, () => cachedTtl("t:inflight", 1000, loader)));
    expect(calls).toBe(1);
    expect(new Set(results).size).toBe(1);
  });

  it("reloads after the TTL expires", async () => {
    let n = 0;
    const loader = async () => {
      n += 1;
      return n;
    };
    expect(await cachedTtl("t:expiry", 15, loader)).toBe(1);
    await sleep(35);
    expect(await cachedTtl("t:expiry", 15, loader)).toBe(2);
  });

  it("never caches failures and allows a retry", async () => {
    let calls = 0;
    const loader = async () => {
      calls += 1;
      if (calls === 1) throw new Error("db unavailable");
      return "ok";
    };
    await expect(cachedTtl("t:errors", 1000, loader)).rejects.toThrow("db unavailable");
    expect(await cachedTtl("t:errors", 1000, loader)).toBe("ok");
    expect(calls).toBe(2);
  });

  it("invalidateTtl(prefix) drops only matching keys", async () => {
    let catalogCalls = 0;
    let settingsCalls = 0;
    const loadCatalog = async () => ++catalogCalls;
    const loadSettings = async () => ++settingsCalls;

    await cachedTtl("catalog:tree", 1000, loadCatalog);
    await cachedTtl("settings:store", 1000, loadSettings);
    invalidateTtl("catalog:");

    expect(await cachedTtl("catalog:tree", 1000, loadCatalog)).toBe(2);
    expect(await cachedTtl("settings:store", 1000, loadSettings)).toBe(1);
  });

  it("invalidateTtl() with no prefix clears every entry", async () => {
    let calls = 0;
    const loader = async () => ++calls;
    await cachedTtl("catalog:one", 1000, loader);
    await cachedTtl("settings:two", 1000, loader);
    invalidateTtl();
    expect(await cachedTtl("catalog:one", 1000, loader)).toBe(3);
    expect(await cachedTtl("settings:two", 1000, loader)).toBe(4);
  });
});

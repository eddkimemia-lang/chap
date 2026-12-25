/**
 * Seedable product-rotation helpers (pure — safe to import from server components, client
 * components and unit tests).
 *
 * Why seeded instead of Math.random():
 *   • deterministic for a given seed, so the same visitor + refresh + section always renders the
 *     same order (no hydration mismatches, no flicker between SSR/RSC passes);
 *   • changing the seed (new visitor or new page load) produces a fresh, uniformly shuffled mix;
 *   • paginated listings can pass their seed token through the URL so page 2 continues the same
 *     shuffle instead of repeating or skipping products.
 */

/** FNV-1a 32-bit hash of a string → unsigned 32-bit integer. */
export function hashString(input: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < input.length; i++) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 0x01000193);
  }
  return hash >>> 0;
}

/**
 * Combine any number of seed parts (visitor id, per-refresh nonce, section name, …) into one
 * 32-bit seed. Parts are separated with a unit separator so ("ab", "c") ≠ ("a", "bc").
 */
export function rotationSeed(parts: ReadonlyArray<string | number | null | undefined>): number {
  return hashString(parts.map((part) => (part === null || part === undefined ? "" : String(part))).join("\u241f"));
}

/** Small, fast, well-distributed 32-bit PRNG (mulberry32) returning floats in [0, 1). */
export function mulberry32(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let t = state;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Fisher–Yates shuffle driven by a seeded PRNG. Returns a new array; the input is untouched.
 * Every permutation is equally likely and no item is ever repeated.
 */
export function seededShuffle<T>(items: readonly T[], seed: number): T[] {
  const out = [...items];
  const rand = mulberry32(seed);
  for (let i = out.length - 1; i > 0; i--) {
    const j = Math.floor(rand() * (i + 1));
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** Shuffle a candidate pool with the seed and take the first `count` items (no duplicates). */
export function pickRotated<T>(items: readonly T[], count: number, seed: number): T[] {
  if (count <= 0 || items.length === 0) return [];
  return seededShuffle(items, seed).slice(0, count);
}

/** Extract a page's slice from an already shuffled list (used by rotating listings). */
export function pageSlice<T>(shuffled: readonly T[], page: number, perPage: number): T[] {
  const safePage = Math.max(1, Math.floor(page));
  const safePerPage = Math.max(1, Math.floor(perPage));
  return shuffled.slice((safePage - 1) * safePerPage, safePage * safePerPage);
}

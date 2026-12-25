/**
 * Tiny in-process TTL cache for read-mostly, shared data (store settings, category tree,
 * active deal map, brand facets, homepage content blocks).
 *
 * Why: those values are identical for every visitor and change only from the admin portal, yet
 * they were re-queried on every page render (3+ queries per request just for layout chrome).
 * A short TTL (seconds) removes almost all of those round-trips while keeping edits visible
 * within the TTL; mutations can also call `invalidateTtl(prefix)` for instant refresh.
 *
 * Notes:
 *   • values are cached per server instance (per serverless lambda on Vercel) — fine for
 *     read-mostly data with a short TTL;
 *   • in-flight promises are de-duplicated so a burst of concurrent renders issues one query;
 *   • failed loads are never cached;
 *   • the store is bounded so dynamic keys (e.g. per-category facets) cannot grow unbounded.
 */

type CacheEntry = { value: unknown; expiresAt: number };

const MAX_ENTRIES = 300;
const store = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<unknown>>();

export async function cachedTtl<T>(key: string, ttlMs: number, loader: () => Promise<T>): Promise<T> {
  const now = Date.now();
  const hit = store.get(key);
  if (hit && hit.expiresAt > now) return hit.value as T;

  const pending = inFlight.get(key);
  if (pending) return pending as Promise<T>;

  const promise = loader()
    .then((value) => {
      store.delete(key); // re-insert so Map order tracks recency
      store.set(key, { value, expiresAt: Date.now() + ttlMs });
      if (store.size > MAX_ENTRIES) {
        const cutoff = Date.now();
        for (const [k, entry] of store) {
          if (entry.expiresAt <= cutoff) store.delete(k);
        }
        while (store.size > MAX_ENTRIES) {
          const oldest = store.keys().next().value;
          if (oldest === undefined) break;
          store.delete(oldest);
        }
      }
      return value;
    })
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, promise);
  return promise;
}

/** Drop cached entries whose key starts with `prefix` (or everything when omitted). */
export function invalidateTtl(prefix?: string): void {
  if (!prefix) {
    store.clear();
    inFlight.clear();
    return;
  }
  for (const key of [...store.keys()]) {
    if (key.startsWith(prefix)) store.delete(key);
  }
  for (const key of [...inFlight.keys()]) {
    if (key.startsWith(prefix)) inFlight.delete(key);
  }
}

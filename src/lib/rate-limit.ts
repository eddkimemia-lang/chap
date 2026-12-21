/**
 * Lightweight in-memory sliding-window rate limiter.
 * Suitable for a single Node instance; swap the store for Redis/Upstash when
 * running multiple instances (interface stays the same).
 */

type Bucket = { hits: number[]; };

const globalStore = globalThis as unknown as { __chapRate?: Map<string, Bucket> };
const buckets: Map<string, Bucket> = globalStore.__chapRate ?? new Map();
globalStore.__chapRate = buckets;

let lastSweep = Date.now();

export function rateLimit(
  key: string,
  limit: number,
  windowMs: number,
): { ok: boolean; remaining: number; retryAfterSec: number } {
  const now = Date.now();
  // opportunistic sweep to avoid unbounded memory growth
  if (now - lastSweep > 60_000) {
    lastSweep = now;
    for (const [k, b] of buckets) {
      if (b.hits.length === 0 || b.hits[b.hits.length - 1] < now - 3_600_000) buckets.delete(k);
    }
  }
  const bucket = buckets.get(key) ?? { hits: [] };
  bucket.hits = bucket.hits.filter((t) => t > now - windowMs);
  if (bucket.hits.length >= limit) {
    buckets.set(key, bucket);
    const retryAfterSec = Math.ceil((bucket.hits[0] + windowMs - now) / 1000);
    return { ok: false, remaining: 0, retryAfterSec };
  }
  bucket.hits.push(now);
  buckets.set(key, bucket);
  return { ok: true, remaining: limit - bucket.hits.length, retryAfterSec: 0 };
}

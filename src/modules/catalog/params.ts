import type { ListingParams } from "./queries";

export type RawSearchParams = Record<string, string | string[] | undefined>;

export function firstParam(v: string | string[] | undefined): string | undefined {
  if (Array.isArray(v)) return v[0];
  return v;
}

export function allParams(v: string | string[] | undefined): string[] {
  if (Array.isArray(v)) return v.flatMap((x) => x.split(",")).map((s) => s.trim()).filter(Boolean);
  if (typeof v === "string" && v.trim()) return v.split(",").map((s) => s.trim()).filter(Boolean);
  return [];
}

function num(v: string | undefined): number | undefined {
  if (v === undefined || v === "") return undefined;
  const n = Number(v);
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

export const SORT_OPTIONS: { value: string; label: string }[] = [
  { value: "recommended", label: "Recommended" },
  { value: "best_selling", label: "Best selling" },
  { value: "price_asc", label: "Price: low to high" },
  { value: "price_desc", label: "Price: high to low" },
  { value: "newest", label: "Newest arrivals" },
  { value: "rating", label: "Top rated" },
  { value: "discount", label: "Biggest discount" },
];

export const CONDITION_OPTIONS = [
  { value: "NEW", label: "New" },
  { value: "REFURBISHED", label: "Refurbished" },
  { value: "USED", label: "Used" },
];

/**
 * Optional rotation token (`?r=`) that keeps the visitor/refresh shuffle stable while paginating.
 * Invalid/absent tokens are ignored → the server generates a fresh one for the request.
 */
export function parseRotationToken(v: string | string[] | undefined): string | undefined {
  const raw = firstParam(v);
  return raw && /^[a-zA-Z0-9_-]{8,48}$/.test(raw) ? raw : undefined;
}

export function parseListingParams(sp: RawSearchParams): ListingParams {
  const sortRaw = firstParam(sp.sort);
  const sort = SORT_OPTIONS.some((s) => s.value === sortRaw) ? sortRaw : "recommended";
  const page = Math.max(1, Math.floor(num(firstParam(sp.page)) ?? 1));
  return {
    rotationToken: parseRotationToken(sp.r),
    q: firstParam(sp.q)?.trim() || undefined,
    category: firstParam(sp.category) || undefined,
    brands: allParams(sp.brand),
    conditions: allParams(sp.condition).filter((c) => ["NEW", "REFURBISHED", "USED"].includes(c)),
    minKes: num(firstParam(sp.min)),
    maxKes: num(firstParam(sp.max)),
    minRating: num(firstParam(sp.rating)),
    minDiscount: num(firstParam(sp.discount)),
    inStock: firstParam(sp.stock) === "1",
    dealOnly: firstParam(sp.deal) === "1",
    sort,
    page,
    perPage: 24,
  };
}

/** Serialisable query object (without undefined values) for building URLs. */
export function cleanQuery(sp: RawSearchParams): Record<string, string | string[]> {
  const out: Record<string, string | string[]> = {};
  for (const [k, v] of Object.entries(sp)) {
    if (v === undefined || v === "") continue;
    if (Array.isArray(v)) {
      if (v.length > 0) out[k] = v;
    } else out[k] = v;
  }
  return out;
}

export function buildQueryString(base: Record<string, string | string[] | undefined>, overrides: Record<string, string | null | undefined> = {}): string {
  const sp = new URLSearchParams();
  for (const [k, v] of Object.entries(base)) {
    if (v === undefined || v === "") continue;
    if (Array.isArray(v)) v.forEach((x) => sp.append(k, x));
    else sp.set(k, v);
  }
  for (const [k, v] of Object.entries(overrides)) {
    sp.delete(k);
    if (v !== undefined && v !== null && v !== "") sp.set(k, v);
  }
  const s = sp.toString();
  return s ? `?${s}` : "";
}

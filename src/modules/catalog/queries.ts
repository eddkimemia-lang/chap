import "server-only";
import { cache } from "react";
import { Prisma, type ProductStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { discountPct } from "@/lib/money";
import { cachedTtl } from "@/lib/ttl-cache";
import { pageSlice, pickRotated, seededShuffle } from "./rotation";
import { getListingRotation, getRotationContext } from "./rotation-server";

// ─── Public card shape (never contains cost / supplier pricing) ──────────────

/**
 * Narrow projection for product cards. Using `include` here made Prisma fetch EVERY Product
 * column (long description, specs, SEO copy, private cost, …) for each card in every rail and
 * listing; selecting only the fields the card actually renders cuts row width and JSON/parse CPU
 * dramatically with zero UI change.
 */
export const cardSelect = {
  id: true,
  name: true,
  slug: true,
  status: true,
  priceCents: true,
  compareAtCents: true,
  ratingAvg: true,
  ratingCount: true,
  salesCount: true,
  viewCount: true,
  wishlistCount: true,
  stock: true,
  condition: true,
  images: { orderBy: { sortOrder: "asc" as const }, take: 1, select: { url: true, alt: true } },
  category: { select: { name: true, slug: true } },
  brand: { select: { name: true } },
  variants: { where: { active: true }, select: { id: true }, take: 1 },
} satisfies Prisma.ProductSelect;

export type ProductWithCard = Prisma.ProductGetPayload<{ select: typeof cardSelect }>;

export type ProductCard = {
  id: string;
  name: string;
  slug: string;
  priceCents: number;
  compareAtCents: number | null;
  basePriceCents: number;
  image: string;
  imageAlt: string;
  ratingAvg: number;
  ratingCount: number;
  stock: number;
  condition: string;
  categoryName: string | null;
  categorySlug: string | null;
  brandName: string | null;
  isDeal: boolean;
  dealEndsAt: number | null;
  campaignSlug: string | null;
  discountPct: number;
  freeDelivery: boolean;
  hasVariants: boolean;
};

export type DealInfo = { dealPriceCents: number; endsAt: number; campaignSlug: string; campaignName: string };

const PLACEHOLDER = "/products/placeholder.svg";

const DEAL_MAP_TTL_MS = 20_000;

async function loadActiveDealMap(): Promise<Map<string, DealInfo>> {
  const now = new Date();
  const rows = await db.campaignProduct.findMany({
    where: { campaign: { active: true, startsAt: { lte: now }, endsAt: { gte: now } } },
    relationLoadStrategy: "join",
    select: {
      productId: true,
      dealPriceCents: true,
      campaign: { select: { slug: true, name: true, endsAt: true } },
    },
  });
  const map = new Map<string, DealInfo>();
  for (const row of rows) {
    const existing = map.get(row.productId);
    if (!existing || row.dealPriceCents < existing.dealPriceCents) {
      map.set(row.productId, {
        dealPriceCents: row.dealPriceCents,
        endsAt: row.campaign.endsAt.getTime(),
        campaignSlug: row.campaign.slug,
        campaignName: row.campaign.name,
      });
    }
  }
  return map;
}

/**
 * Map of productId → best active deal across running campaigns.
 * Cached for 20s across requests (shared by every catalogue section) and de-duplicated per
 * request. Admin campaign mutations call `invalidateTtl("catalog:")` for an instant refresh.
 */
export const getActiveDealMap = cache(async (): Promise<Map<string, DealInfo>> => {
  return cachedTtl("catalog:deal-map", DEAL_MAP_TTL_MS, loadActiveDealMap);
});

export function toCard(p: ProductWithCard, deals: Map<string, DealInfo>): ProductCard {
  const deal = deals.get(p.id);
  const dealActive = !!deal && deal.dealPriceCents < p.priceCents;
  const priceCents = dealActive && deal ? deal.dealPriceCents : p.priceCents;
  const compareAtCents = dealActive
    ? Math.max(p.compareAtCents ?? 0, p.priceCents)
    : p.compareAtCents && p.compareAtCents > p.priceCents
      ? p.compareAtCents
      : null;
  return {
    id: p.id,
    name: p.name,
    slug: p.slug,
    priceCents,
    compareAtCents,
    basePriceCents: p.priceCents,
    image: p.images[0]?.url ?? PLACEHOLDER,
    imageAlt: p.images[0]?.alt ?? p.name,
    ratingAvg: p.ratingAvg,
    ratingCount: p.ratingCount,
    stock: p.stock,
    condition: p.condition,
    categoryName: p.category?.name ?? null,
    categorySlug: p.category?.slug ?? null,
    brandName: p.brand?.name ?? null,
    isDeal: dealActive,
    dealEndsAt: dealActive && deal ? deal.endsAt : null,
    campaignSlug: dealActive && deal ? deal.campaignSlug : null,
    discountPct: discountPct(priceCents, compareAtCents),
    freeDelivery: false,
    hasVariants: (p.variants?.length ?? 0) > 0,
  };
}

// ─── Listing / search ────────────────────────────────────────────────────────

export type ListingParams = {
  q?: string;
  category?: string;
  brands?: string[];
  minKes?: number;
  maxKes?: number;
  minRating?: number;
  conditions?: string[];
  minDiscount?: number;
  inStock?: boolean;
  dealOnly?: boolean;
  sort?: string;
  page?: number;
  perPage?: number;
  /** `?r=` token that pins the rotation shuffle across pagination (see rotation-server.ts). */
  rotationToken?: string;
};

export type ListingResult = {
  items: ProductCard[];
  total: number;
  page: number;
  pages: number;
  didYouMean?: string | null;
  categoryId?: string | null;
  /** Present when the listing used visitor/refresh rotation; pagination links carry it as `?r=`. */
  rotationToken?: string;
};

/** Hydrate product cards for an explicit, pre-ordered list of ids (preserves that order). */
async function cardsForOrderedIds(ids: string[], deals: Map<string, DealInfo>): Promise<ProductCard[]> {
  if (ids.length === 0) return [];
  const rows = await db.product.findMany({
    where: { id: { in: ids }, status: "ACTIVE" },
    select: cardSelect,
    relationLoadStrategy: "join",
  });
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids
    .map((id) => byId.get(id))
    .filter((p): p is ProductWithCard => !!p)
    .map((p) => toCard(p, deals));
}

const SORTS: Record<string, Prisma.ProductOrderByWithRelationInput[]> = {
  recommended: [{ featured: "desc" }, { salesCount: "desc" }, { ratingAvg: "desc" }],
  best_selling: [{ salesCount: "desc" }, { ratingAvg: "desc" }],
  price_asc: [{ priceCents: "asc" }],
  price_desc: [{ priceCents: "desc" }],
  newest: [{ createdAt: "desc" }],
  rating: [{ ratingAvg: "desc" }, { ratingCount: "desc" }],
};

/**
 * Active category tree: cached for 30s across requests and de-duplicated per request. Header,
 * footer, listing filters, category pages and homepage rails all share this one result instead
 * of re-querying the categories table on every page view.
 */
const getCategoryTree = cache(async () => {
  return cachedTtl("catalog:category-tree", 30_000, () =>
    db.category.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, slug: true, parentId: true, icon: true, imageUrl: true },
    }),
  );
});

const resolveCategoryIds = cache(async (slug?: string): Promise<string[] | null> => {
  if (!slug) return null;
  const all = await getCategoryTree();
  const cat = all.find((c) => c.slug === slug);
  if (!cat) return [];
  return [cat.id, ...all.filter((c) => c.parentId === cat.id).map((c) => c.id)];
});

// Simple in-memory catalogue index used for typo tolerance ("did you mean").
let fuzzyCache: { at: number; items: { id: string; name: string; brand: string | null }[] } | null = null;

async function getFuzzyIndex() {
  if (fuzzyCache && Date.now() - fuzzyCache.at < 60_000) return fuzzyCache.items;
  const items = await db.product.findMany({
    where: { status: "ACTIVE" },
    select: { id: true, name: true, brand: { select: { name: true } } },
    take: 3000,
  });
  fuzzyCache = {
    at: Date.now(),
    items: items.map((i) => ({ id: i.id, name: i.name, brand: i.brand?.name ?? null })),
  };
  return fuzzyCache.items;
}

export function levenshtein(a: string, b: string): number {
  if (a === b) return 0;
  const m = a.length;
  const n = b.length;
  if (m === 0) return n;
  if (n === 0) return m;
  let prev = Array.from({ length: n + 1 }, (_, i) => i);
  for (let i = 1; i <= m; i++) {
    const cur = [i, ...Array(n).fill(0)];
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1));
    }
    prev = cur;
  }
  return prev[n];
}

/** Find products whose name/brand is within edit distance ≤ 2 of the query tokens. */
async function fuzzyMatchIds(q: string): Promise<{ ids: string[]; suggestion: string | null }> {
  const tokens = q.toLowerCase().split(/\s+/).filter((t) => t.length >= 3);
  if (tokens.length === 0) return { ids: [], suggestion: null };
  const index = await getFuzzyIndex();
  const scored: { id: string; score: number; name: string }[] = [];
  for (const item of index) {
    const words = `${item.name} ${item.brand ?? ""}`.toLowerCase().split(/[\s,/]+/);
    let total = 0;
    let matchedAll = true;
    for (const token of tokens) {
      let best = 99;
      for (const w of words) {
        const d = levenshtein(token, w);
        if (d < best) best = d;
        if (best === 0) break;
      }
      const allowed = token.length >= 6 ? 2 : 1;
      if (best > allowed) {
        matchedAll = false;
        break;
      }
      total += best;
    }
    if (matchedAll) scored.push({ id: item.id, score: total, name: item.name });
  }
  scored.sort((a, b) => a.score - b.score);
  return { ids: scored.slice(0, 60).map((s) => s.id), suggestion: scored[0]?.name ?? null };
}

export async function listProducts(params: ListingParams): Promise<ListingResult> {
  const page = Math.max(1, params.page ?? 1);
  const perPage = Math.min(60, Math.max(4, params.perPage ?? 24));
  const now = new Date();

  const where: Prisma.ProductWhereInput = { status: "ACTIVE" };
  const and: Prisma.ProductWhereInput[] = [];

  const categoryIds = await resolveCategoryIds(params.category);
  if (categoryIds) and.push({ categoryId: { in: categoryIds } });

  if (params.brands?.length) {
    and.push({ brand: { slug: { in: params.brands } } });
  }
  if (params.conditions?.length) {
    and.push({ condition: { in: params.conditions as ("NEW" | "REFURBISHED" | "USED")[] } });
  }
  if (params.minRating) and.push({ ratingAvg: { gte: params.minRating } });
  if (params.inStock) and.push({ stock: { gt: 0 } });
  if (params.minKes) and.push({ priceCents: { gte: Math.round(params.minKes * 100) } });
  if (params.maxKes) and.push({ priceCents: { lte: Math.round(params.maxKes * 100) } });
  if (params.dealOnly) {
    and.push({
      campaignProducts: { some: { campaign: { active: true, startsAt: { lte: now }, endsAt: { gte: now } } } },
    });
  }

  let didYouMean: string | null = null;
  // For searches, the probe count doubles as the final total when there are matches,
  // avoiding a second identical COUNT query.
  let knownTotal: number | null = null;
  const q = params.q?.trim();
  if (q) {
    const tokens = q.split(/\s+/).filter(Boolean).slice(0, 6);
    const tokenFilter = (t: string): Prisma.ProductWhereInput => ({
      OR: [
        { name: { contains: t, mode: "insensitive" } },
        { searchHint: { contains: t, mode: "insensitive" } },
        { keywords: { contains: t, mode: "insensitive" } },
        { sku: { contains: t, mode: "insensitive" } },
        { brand: { name: { contains: t, mode: "insensitive" } } },
        { category: { name: { contains: t, mode: "insensitive" } } },
      ],
    });
    const baseAnd = [...and];
    let searchFilter: Prisma.ProductWhereInput = { AND: tokens.map(tokenFilter) };
    const probe = await db.product.count({ where: { ...where, AND: [...baseAnd, searchFilter] } });
    if (probe === 0) {
      const fuzzy = await fuzzyMatchIds(q);
      if (fuzzy.ids.length > 0) {
        searchFilter = { id: { in: fuzzy.ids } };
        didYouMean = fuzzy.suggestion;
      }
    } else {
      knownTotal = probe;
    }
    and.push(searchFilter);
  }

  where.AND = and;

  const deals = await getActiveDealMap();
  const sort = params.sort ?? "recommended";

  // Discovery rotation: the default "Recommended" view on /products and /category/* gets a fresh,
  // uniformly shuffled mix per visitor + refresh. Searches (q) and explicit sorts stay predictable.
  const rotation = !q && sort === "recommended" ? await getListingRotation(params.rotationToken) : null;

  // Filters/sorts that depend on computed columns are resolved in memory on a
  // lightweight id projection, then paginated with a scoped `id in` query.
  const needsMemoryPass = !!params.minDiscount || sort === "discount";
  if (needsMemoryPass) {
    const candidates = await db.product.findMany({
      where,
      select: { id: true, priceCents: true, compareAtCents: true },
      orderBy: { id: "asc" },
      take: 5000,
    });
    let scored = candidates.map((c) => {
      const deal = deals.get(c.id);
      const price = deal && deal.dealPriceCents < c.priceCents ? deal.dealPriceCents : c.priceCents;
      const compare = deal ? Math.max(c.compareAtCents ?? 0, c.priceCents) : c.compareAtCents;
      return { id: c.id, pct: discountPct(price, compare) };
    });
    if (params.minDiscount) scored = scored.filter((s) => s.pct >= params.minDiscount!);
    if (sort === "discount") scored.sort((a, b) => b.pct - a.pct);
    else if (rotation) scored = seededShuffle(scored, rotation.seed);
    const total = scored.length;
    const pageIds = scored.slice((page - 1) * perPage, page * perPage).map((s) => s.id);
    const items = await cardsForOrderedIds(pageIds, deals);
    return {
      items,
      total,
      page,
      pages: Math.max(1, Math.ceil(total / perPage)),
      didYouMean,
      categoryId: categoryIds?.[0] ?? null,
      rotationToken: rotation?.token,
    };
  }

  if (rotation) {
    const CANDIDATE_CAP = 5000;
    const candidates = await db.product.findMany({ where, select: { id: true }, orderBy: { id: "asc" }, take: CANDIDATE_CAP });
    // One scan serves both the pool and the total; only fall back to COUNT when the cap is hit.
    const total = candidates.length < CANDIDATE_CAP ? candidates.length : await db.product.count({ where });
    // Same seed → same order across pages; new visitor or refresh → new order.
    const orderedIds = seededShuffle(candidates.map((c) => c.id), rotation.seed);
    const items = await cardsForOrderedIds(pageSlice(orderedIds, page, perPage), deals);
    return {
      items,
      total,
      page,
      pages: Math.max(1, Math.ceil(total / perPage)),
      didYouMean,
      categoryId: categoryIds?.[0] ?? null,
      rotationToken: rotation.token,
    };
  }

  const [total, rows] = await Promise.all([
    knownTotal !== null ? Promise.resolve(knownTotal) : db.product.count({ where }),
    db.product.findMany({
      where,
      select: cardSelect,
      relationLoadStrategy: "join",
      orderBy: SORTS[sort] ?? SORTS.recommended,
      skip: (page - 1) * perPage,
      take: perPage,
    }),
  ]);

  return {
    items: rows.map((r) => toCard(r, deals)),
    total,
    page,
    pages: Math.max(1, Math.ceil(total / perPage)),
    didYouMean,
    categoryId: categoryIds?.[0] ?? null,
  };
}

// ─── Facets / navigation ─────────────────────────────────────────────────────

export const getNavCategories = cache(async () => {
  const all = await getCategoryTree();
  return all
    .filter((c) => !c.parentId)
    .map((c) => ({
      id: c.id,
      name: c.name,
      slug: c.slug,
      icon: c.icon,
      imageUrl: c.imageUrl,
      children: all.filter((child) => child.parentId === c.id).map((child) => ({ id: child.id, name: child.name, slug: child.slug })),
    }));
});

export async function getBrandFacets(categorySlug?: string) {
  const categoryIds = await resolveCategoryIds(categorySlug);
  // Brand lists/counts rarely change → cache per category for 30s (invalidated on catalog edits).
  const brands = await cachedTtl(`catalog:brand-facets:${categorySlug ?? "all"}`, 30_000, () =>
    db.brand.findMany({
      where: {
        products: { some: { status: "ACTIVE", ...(categoryIds ? { categoryId: { in: categoryIds } } : {}) } },
      },
      orderBy: { name: "asc" },
      relationLoadStrategy: "join",
      select: { name: true, slug: true, _count: { select: { products: { where: { status: "ACTIVE" } } } } },
    }),
  );
  return brands.map((b) => ({ name: b.name, slug: b.slug, count: b._count.products }));
}

// ─── Home page sections ──────────────────────────────────────────────────────

export async function getDealProducts(limit = 12): Promise<{ items: ProductCard[]; campaign: { name: string; slug: string; headline: string; endsAt: number } | null }> {
  const now = new Date();
  const campaign = await db.campaign.findFirst({
    where: { active: true, startsAt: { lte: now }, endsAt: { gte: now } },
    orderBy: [{ homepagePriority: "desc" }, { endsAt: "asc" }],
    relationLoadStrategy: "join",
    select: {
      name: true,
      slug: true,
      headline: true,
      endsAt: true,
      products: {
        orderBy: [{ sortOrder: "asc" }, { productId: "asc" }],
        // Wider pool than the visible rail so the deal selection rotates per visitor/refresh.
        take: Math.max(limit * 3, 30),
        select: { dealPriceCents: true, product: { select: cardSelect } },
      },
    },
  });
  if (!campaign || campaign.products.length === 0) return { items: [], campaign: null };
  const [deals, ctx] = await Promise.all([getActiveDealMap(), getRotationContext()]);
  const cards = campaign.products
    .filter((cp) => cp.product.status === "ACTIVE")
    .map((cp) => {
      const card = toCard(cp.product, deals);
      // ensure this campaign's deal price is reflected on its landing collection
      const price = Math.min(cp.dealPriceCents, card.basePriceCents);
      const compareAt = Math.max(card.compareAtCents ?? 0, card.basePriceCents);
      return {
        ...card,
        priceCents: price,
        compareAtCents: compareAt,
        isDeal: price < card.basePriceCents,
        dealEndsAt: campaign.endsAt.getTime(),
        campaignSlug: campaign.slug,
        discountPct: discountPct(price, compareAt),
      };
    });
  const items = pickRotated(cards, limit, ctx.seedFor(`deals:${campaign.slug}`));
  return {
    items,
    campaign: {
      name: campaign.name,
      slug: campaign.slug,
      headline: campaign.headline,
      endsAt: campaign.endsAt.getTime(),
    },
  };
}

/**
 * Homepage rails: each rail is a single joined query over a bounded candidate pool (40 rows by
 * default), shuffled in memory with the per-visitor/refresh seed and cut to `limit`. One DB
 * round-trip per rail; bounded rows keep DB work and Prisma/JS CPU small on every render.
 */
export async function getTrendingProducts(limit = 8): Promise<ProductCard[]> {
  const [rows, deals, ctx] = await Promise.all([
    db.product.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ salesCount: "desc" }, { id: "asc" }],
      take: Math.max(limit * 4, 40),
      select: cardSelect,
      relationLoadStrategy: "join",
    }),
    getActiveDealMap(),
    getRotationContext(),
  ]);
  if (rows.length === 0) return [];
  // Rank the pool by engagement score, then rotate which of the strongest products are shown.
  const score = (p: ProductWithCard) => p.salesCount * 5 + p.viewCount * 0.05 + p.wishlistCount * 2 + p.ratingAvg * 3;
  const ranked = [...rows].sort((a, b) => score(b) - score(a));
  return pickRotated(ranked, limit, ctx.seedFor("home:trending")).map((p) => toCard(p, deals));
}

export async function getBestSellers(limit = 8): Promise<ProductCard[]> {
  const [rows, deals, ctx] = await Promise.all([
    db.product.findMany({
      where: { status: "ACTIVE", salesCount: { gt: 0 } },
      orderBy: [{ salesCount: "desc" }, { id: "asc" }],
      take: Math.max(limit * 4, 40),
      select: cardSelect,
      relationLoadStrategy: "join",
    }),
    getActiveDealMap(),
    getRotationContext(),
  ]);
  return pickRotated(rows, limit, ctx.seedFor("home:best-sellers")).map((p) => toCard(p, deals));
}

export async function getNewArrivals(limit = 8): Promise<ProductCard[]> {
  const [rows, deals, ctx] = await Promise.all([
    db.product.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ createdAt: "desc" }, { id: "asc" }],
      take: Math.max(limit * 4, 30),
      select: cardSelect,
      relationLoadStrategy: "join",
    }),
    getActiveDealMap(),
    getRotationContext(),
  ]);
  return pickRotated(rows, limit, ctx.seedFor("home:new-arrivals")).map((p) => toCard(p, deals));
}

export async function getProductsByCategorySlug(categorySlug: string, limit = 8, sort: "best" | "new" | "price" = "best"): Promise<ProductCard[]> {
  const categoryIds = await resolveCategoryIds(categorySlug);
  if (!categoryIds || categoryIds.length === 0) return [];
  const [rows, deals, ctx] = await Promise.all([
    db.product.findMany({
      where: { status: "ACTIVE", categoryId: { in: categoryIds } },
      orderBy:
        sort === "new"
          ? [{ createdAt: "desc" }, { id: "asc" }]
          : sort === "price"
            ? [{ priceCents: "asc" }, { id: "asc" }]
            : [{ salesCount: "desc" }, { featured: "desc" }, { id: "asc" }],
      take: Math.max(limit * 4, 40),
      select: cardSelect,
      relationLoadStrategy: "join",
    }),
    getActiveDealMap(),
    getRotationContext(),
  ]);
  return pickRotated(rows, limit, ctx.seedFor(`category:${categorySlug}:${sort}`)).map((p) => toCard(p, deals));
}

export async function getProductsByCategorySlugs(slugs: string[], limit = 8, sort: "best" | "new" = "best"): Promise<ProductCard[]> {
  // Resolve from the cached category tree instead of querying categories again for each homepage rail.
  const all = await getCategoryTree();
  const wanted = new Set(slugs);
  const selected = all.filter((c) => wanted.has(c.slug));
  const categoryIds = [...new Set(selected.flatMap((c) => [c.id, ...all.filter((ch) => ch.parentId === c.id).map((ch) => ch.id)]))];
  if (categoryIds.length === 0) return [];
  const [rows, deals, ctx] = await Promise.all([
    db.product.findMany({
      where: { status: "ACTIVE", categoryId: { in: categoryIds } },
      orderBy:
        sort === "new"
          ? [{ createdAt: "desc" }, { id: "asc" }]
          : [{ salesCount: "desc" }, { featured: "desc" }, { ratingAvg: "desc" }, { id: "asc" }],
      take: Math.max(limit * 4, 40),
      select: cardSelect,
      relationLoadStrategy: "join",
    }),
    getActiveDealMap(),
    getRotationContext(),
  ]);
  return pickRotated(
    rows,
    limit,
    ctx.seedFor(`categories:${[...slugs].sort().join(",")}:${sort}`),
  ).map((p) => toCard(p, deals));
}

/** Personalised recommendations: based on recent views/orders, else best sellers. */
export async function getRecommendedProducts(userId: string | null, recentProductIds: string[], limit = 8): Promise<ProductCard[]> {
  let categoryIds: string[] = [];
  const seedIds = [...recentProductIds];
  if (userId) {
    const [views, orderItems] = await Promise.all([
      db.analyticsEvent.findMany({
        where: { userId, type: "product_view", productId: { not: null } },
        orderBy: { createdAt: "desc" },
        take: 12,
        select: { productId: true },
      }),
      db.orderItem.findMany({
        where: { order: { userId } },
        orderBy: { order: { createdAt: "desc" } },
        take: 10,
        select: { productId: true, product: { select: { categoryId: true } } },
      }),
    ]);
    seedIds.push(...views.map((v) => v.productId!).filter(Boolean));
    categoryIds = orderItems.map((o) => o.product.categoryId);
    seedIds.push(...orderItems.map((o) => o.productId));
  }
  if (seedIds.length > 0) {
    const viewed = await db.product.findMany({ where: { id: { in: seedIds.slice(0, 12) } }, select: { categoryId: true } });
    categoryIds.push(...viewed.map((v) => v.categoryId));
  }
  const [deals, ctx] = await Promise.all([getActiveDealMap(), getRotationContext()]);
  if (categoryIds.length > 0) {
    const pool = await db.product.findMany({
      where: { status: "ACTIVE", categoryId: { in: [...new Set(categoryIds)] }, id: { notIn: seedIds.slice(0, 20) } },
      orderBy: [{ ratingAvg: "desc" }, { salesCount: "desc" }, { id: "asc" }],
      take: Math.max(limit * 4, 40),
      select: cardSelect,
      relationLoadStrategy: "join",
    });
    // Keep the category affinity from the customer's views/orders, rotate which items are shown.
    if (pool.length >= 4) {
      return pickRotated(pool, limit, ctx.seedFor("recommended:affinity")).map((p) => toCard(p, deals));
    }
  }
  const fallback = await db.product.findMany({
    where: { status: "ACTIVE", ...(seedIds.length ? { id: { notIn: seedIds.slice(0, 20) } } : {}) },
    orderBy: [{ featured: "desc" }, { ratingAvg: "desc" }, { salesCount: "desc" }, { id: "asc" }],
    take: Math.max(limit * 4, 40),
    select: cardSelect,
    relationLoadStrategy: "join",
  });
  return pickRotated(fallback, limit, ctx.seedFor("recommended:fallback")).map((p) => toCard(p, deals));
}

export type BrandLogo = { id: string; name: string; slug: string; logoUrl: string };

/**
 * Brands that have a logo and at least one active product (homepage "Shop by brand" marquee).
 * Cached for 60s across requests; ordered by active product count so the biggest brands lead.
 */
export const getBrandLogos = cache(async (): Promise<BrandLogo[]> => {
  return cachedTtl("catalog:brand-logos", 60_000, async () => {
    const rows = await db.brand.findMany({
      where: { logoUrl: { not: null }, products: { some: { status: "ACTIVE" } } },
      select: {
        id: true,
        name: true,
        slug: true,
        logoUrl: true,
        _count: { select: { products: { where: { status: "ACTIVE" } } } },
      },
    });
    return rows
      .filter((b): b is typeof b & { logoUrl: string } => !!b.logoUrl)
      .sort((a, b) => b._count.products - a._count.products || a.name.localeCompare(b.name))
      .map((b) => ({ id: b.id, name: b.name, slug: b.slug, logoUrl: b.logoUrl }));
  });
});

export async function getProductsByIds(ids: string[]): Promise<ProductCard[]> {
  if (ids.length === 0) return [];
  const rows = await db.product.findMany({ where: { id: { in: ids }, status: "ACTIVE" }, select: cardSelect, relationLoadStrategy: "join" });
  const deals = await getActiveDealMap();
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.map((id) => byId.get(id)).filter(Boolean).map((p) => toCard(p!, deals));
}

// ─── Campaign landing ────────────────────────────────────────────────────────

export const getCampaignBySlug = cache(async (slug: string) => {
  const now = new Date();
  const [campaign, deals] = await Promise.all([
    db.campaign.findUnique({
      where: { slug },
      relationLoadStrategy: "join",
      include: {
        products: {
          orderBy: { sortOrder: "asc" },
          select: { dealPriceCents: true, product: { select: cardSelect } },
        },
      },
    }),
    getActiveDealMap(),
  ]);
  if (!campaign) return null;
  const isLive = campaign.active && campaign.startsAt <= now && campaign.endsAt >= now;
  const items: ProductCard[] = campaign.products
    .filter((cp) => cp.product.status === "ACTIVE")
    .map((cp) => {
      const card = toCard(cp.product, deals);
      const price = isLive ? Math.min(cp.dealPriceCents, card.basePriceCents) : card.basePriceCents;
      const compareAt = Math.max(card.compareAtCents ?? 0, card.basePriceCents);
      return {
        ...card,
        priceCents: price,
        compareAtCents: compareAt,
        isDeal: isLive && price < card.basePriceCents,
        dealEndsAt: isLive ? campaign.endsAt.getTime() : null,
        campaignSlug: campaign.slug,
        discountPct: discountPct(price, compareAt),
      };
    });
  return { campaign, items, isLive };
});

export async function getRunningCampaigns(limit = 6) {
  // Campaign banners/headlines change only from the admin portal → 30s TTL per limit.
  return cachedTtl(`catalog:running-campaigns:${limit}`, 30_000, () => {
    const now = new Date();
    return db.campaign.findMany({
      where: { active: true, endsAt: { gte: now } },
      orderBy: [{ homepagePriority: "desc" }, { endsAt: "asc" }],
      take: limit,
      relationLoadStrategy: "join",
      select: { id: true, name: true, slug: true, headline: true, subheading: true, type: true, bannerUrl: true, startsAt: true, endsAt: true, _count: { select: { products: true } } },
    });
  });
}

// ─── Product detail (public fields only) ─────────────────────────────────────

/**
 * Full product detail for the product page. Cached per request so generateMetadata()
 * and the page component share one set of queries, and the independent follow-up
 * queries (bundles, FBT, related, rating breakdown) run in parallel.
 */
export const getProductDetail = cache(async (slug: string) => {
  const now = new Date();
  const [product, deals, ctx] = await Promise.all([
    db.product.findFirst({
      where: { slug, status: "ACTIVE" },
      relationLoadStrategy: "join",
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        variants: { where: { active: true }, orderBy: { sortOrder: "asc" } },
        category: { select: { id: true, name: true, slug: true, parent: { select: { name: true, slug: true } } } },
        brand: { select: { name: true, slug: true } },
        reviews: { where: { status: "APPROVED" }, orderBy: { createdAt: "desc" }, take: 10 },
        associationsOut: { select: { type: true, associated: { select: cardSelect } } },
        supplier: { select: { businessName: true, status: true, verifiedAt: true } },
        campaignProducts: {
          where: { campaign: { active: true, startsAt: { lte: now }, endsAt: { gte: now } } },
          include: { campaign: { select: { name: true, slug: true, endsAt: true, headline: true } } },
          orderBy: { dealPriceCents: "asc" },
          take: 1,
        },
      },
    }),
    getActiveDealMap(),
    getRotationContext(),
  ]);
  if (!product) return null;

  const card = toCard(product as unknown as ProductWithCard, deals);

  // Frequently bought together / add-ons: explicit associations first, then same-category fallback.
  const fbtExplicit = product.associationsOut.filter((a) => a.type === "FBT" || a.type === "ADDON");
  const relatedExplicit = product.associationsOut.filter((a) => a.type === "RELATED");

  // One same-category pool feeds both "Frequently bought together" and "Related products"
  // (previously two near-identical queries); each rail then applies its own rotation seed.
  const needsPool = fbtExplicit.length < 3 || relatedExplicit.length < 4;
  const explicitIds = [
    product.id,
    ...fbtExplicit.map((a) => a.associated.id),
    ...relatedExplicit.map((a) => a.associated.id),
  ];
  const [bundles, sameCategoryPool, ratingGroups] = await Promise.all([
    db.bundle.findMany({
      where: { active: true, items: { some: { productId: product.id } } },
      include: { items: { orderBy: { sortOrder: "asc" }, include: { product: { select: cardSelect } } } },
      relationLoadStrategy: "join",
      take: 3,
    }),
    needsPool
      ? db.product.findMany({
          where: {
            status: "ACTIVE",
            categoryId: product.categoryId,
            id: { notIn: explicitIds },
          },
          orderBy: [{ salesCount: "desc" }, { id: "asc" }],
          take: 24,
          select: cardSelect,
          relationLoadStrategy: "join",
        })
      : Promise.resolve([] as ProductWithCard[]),
    db.review.groupBy({
      by: ["rating"],
      where: { productId: product.id, status: "APPROVED" },
      _count: { _all: true },
    }),
  ]);

  const fbtPool =
    fbtExplicit.length < 3
      ? sameCategoryPool.filter((p) => p.priceCents <= Math.max(product.priceCents * 2, 500_000))
      : [];

  let fbt: ProductCard[] = fbtExplicit.map((a) => toCard(a.associated, deals));
  if (fbtPool.length > 0) {
    const picked = pickRotated(fbtPool, 4 - fbtExplicit.length, ctx.seedFor(`fbt:${product.id}`));
    fbt = [...fbt, ...picked.map((p) => toCard(p, deals))];
  }

  let related: ProductCard[] = relatedExplicit.map((a) => toCard(a.associated, deals));
  if (related.length < 4) {
    const fbtIds = new Set(fbt.map((p) => p.id));
    const relatedIds = new Set(related.map((p) => p.id));
    const extras = seededShuffle(sameCategoryPool, ctx.seedFor(`related:${product.id}`))
      .filter((p) => !fbtIds.has(p.id) && !relatedIds.has(p.id))
      .slice(0, 8 - related.length)
      .map((p) => toCard(p, deals));
    related = [...related, ...extras];
  }

  const breakdown = [5, 4, 3, 2, 1].map((star) => ({
    star,
    count: ratingGroups.find((g) => g.rating === star)?._count._all ?? 0,
  }));

  return {
    product: {
      id: product.id,
      name: product.name,
      slug: product.slug,
      sku: product.sku,
      description: product.description,
      highlights: (product.highlights as string[] | null) ?? [],
      specs: (product.specs as { label: string; value: string }[] | null) ?? [],
      condition: product.condition,
      warrantyMonths: product.warrantyMonths,
      warrantyInfo: product.warrantyInfo,
      deliveryEstimateText: product.deliveryEstimateText,
      weightGrams: product.weightGrams,
      stock: product.stock,
      videoUrl: product.videoUrl,
      category: product.category,
      brand: product.brand,
      images: product.images.map((i) => ({ url: i.url, alt: i.alt ?? product.name })),
      variants: product.variants.map((v) => ({
        id: v.id,
        name: v.name,
        options: (v.options as { name: string; value: string }[] | null) ?? [],
        priceCents: v.priceCents,
        compareAtCents: v.compareAtCents,
        stock: v.stock,
        imageUrl: v.imageUrl,
      })),
      supplierVerified: product.source === "SUPPLIER" && product.supplier?.status === "APPROVED",
      supplierName: product.source === "SUPPLIER" ? product.supplier?.businessName ?? null : null,
      reviewCount: product.ratingCount,
      ratingAvg: product.ratingAvg,
    },
    card,
    deal: card.isDeal
      ? {
          priceCents: card.priceCents,
          endsAt: card.dealEndsAt,
          campaignSlug: card.campaignSlug,
          campaignName: product.campaignProducts[0]?.campaign.name ?? null,
        }
      : null,
    reviews: product.reviews.map((r) => ({
      id: r.id,
      name: r.name,
      rating: r.rating,
      title: r.title,
      body: r.body,
      verifiedPurchase: r.verifiedPurchase,
      adminResponse: r.adminResponse,
      createdAt: r.createdAt.toISOString(),
    })),
    ratingBreakdown: breakdown,
    bundles: bundles.map((b) => ({
      id: b.id,
      name: b.name,
      slug: b.slug,
      discountPct: b.discountPct,
      fixedPriceCents: b.fixedPriceCents,
      items: b.items.map((i) => ({ quantity: i.quantity, card: toCard(i.product, deals) })),
    })),
    fbt,
    related,
  };
});

export type ProductDetail = NonNullable<Awaited<ReturnType<typeof getProductDetail>>>;

/** Record a product view (best-effort, never blocks rendering). */
export async function recordProductView(productId: string, userId: string | null, sessionKey?: string): Promise<void> {
  try {
    await Promise.all([
      db.product.update({ where: { id: productId }, data: { viewCount: { increment: 1 } } }),
      db.analyticsEvent.create({ data: { type: "product_view", productId, userId, sessionKey: sessionKey ?? null } }),
    ]);
  } catch (err) {
    console.error("[catalog] view tracking failed", err);
  }
}

export async function recordSearch(term: string, resultCount: number, userId: string | null): Promise<void> {
  try {
    await db.searchLog.create({ data: { term: term.slice(0, 120), resultCount, userId } });
  } catch {
    /* non-critical */
  }
}

export const PUBLIC_PRODUCT_STATUS: ProductStatus[] = ["ACTIVE"];

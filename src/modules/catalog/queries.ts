import "server-only";
import { Prisma, type ProductStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { discountPct } from "@/lib/money";

// ─── Public card shape (never contains cost / supplier pricing) ──────────────

export const cardInclude = {
  images: { orderBy: { sortOrder: "asc" as const }, take: 1, select: { url: true, alt: true } },
  category: { select: { name: true, slug: true } },
  brand: { select: { name: true } },
  variants: { where: { active: true }, select: { id: true }, take: 1 },
} satisfies Prisma.ProductInclude;

export type ProductWithCard = Prisma.ProductGetPayload<{ include: typeof cardInclude }>;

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

/** Map of productId → best active deal across running campaigns. */
export async function getActiveDealMap(): Promise<Map<string, DealInfo>> {
  const now = new Date();
  const rows = await db.campaignProduct.findMany({
    where: { campaign: { active: true, startsAt: { lte: now }, endsAt: { gte: now } } },
    include: { campaign: { select: { slug: true, name: true, endsAt: true } } },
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
};

export type ListingResult = {
  items: ProductCard[];
  total: number;
  page: number;
  pages: number;
  didYouMean?: string | null;
  categoryId?: string | null;
};

const SORTS: Record<string, Prisma.ProductOrderByWithRelationInput[]> = {
  recommended: [{ featured: "desc" }, { salesCount: "desc" }, { ratingAvg: "desc" }],
  best_selling: [{ salesCount: "desc" }, { ratingAvg: "desc" }],
  price_asc: [{ priceCents: "asc" }],
  price_desc: [{ priceCents: "desc" }],
  newest: [{ createdAt: "desc" }],
  rating: [{ ratingAvg: "desc" }, { ratingCount: "desc" }],
};

async function resolveCategoryIds(slug?: string): Promise<string[] | null> {
  if (!slug) return null;
  const cat = await db.category.findUnique({ where: { slug }, select: { id: true, children: { select: { id: true } } } });
  if (!cat) return [];
  return [cat.id, ...cat.children.map((c) => c.id)];
}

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
    }
    and.push(searchFilter);
  }

  where.AND = and;

  const deals = await getActiveDealMap();
  const sort = params.sort ?? "recommended";

  // Filters/sorts that depend on computed columns are resolved in memory on a
  // lightweight id projection, then paginated with a scoped `id in` query.
  const needsMemoryPass = !!params.minDiscount || sort === "discount";
  if (needsMemoryPass) {
    const candidates = await db.product.findMany({
      where,
      select: { id: true, priceCents: true, compareAtCents: true },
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
    const total = scored.length;
    const pageIds = scored.slice((page - 1) * perPage, page * perPage).map((s) => s.id);
    const rows = await db.product.findMany({ where: { id: { in: pageIds } }, include: cardInclude });
    const byId = new Map(rows.map((r) => [r.id, r]));
    const items = pageIds.map((id) => byId.get(id)).filter(Boolean).map((p) => toCard(p!, deals));
    return { items, total, page, pages: Math.max(1, Math.ceil(total / perPage)), didYouMean, categoryId: categoryIds?.[0] ?? null };
  }

  const [total, rows] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      include: cardInclude,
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

export async function getNavCategories() {
  return db.category.findMany({
    where: { active: true, parentId: null },
    orderBy: { sortOrder: "asc" },
    select: {
      id: true,
      name: true,
      slug: true,
      icon: true,
      imageUrl: true,
      children: {
        where: { active: true },
        orderBy: { sortOrder: "asc" },
        select: { id: true, name: true, slug: true },
      },
    },
  });
}

export async function getBrandFacets(categorySlug?: string) {
  const categoryIds = await resolveCategoryIds(categorySlug);
  const brands = await db.brand.findMany({
    where: {
      products: { some: { status: "ACTIVE", ...(categoryIds ? { categoryId: { in: categoryIds } } : {}) } },
    },
    orderBy: { name: "asc" },
    select: { name: true, slug: true, _count: { select: { products: { where: { status: "ACTIVE" } } } } },
  });
  return brands.map((b) => ({ name: b.name, slug: b.slug, count: b._count.products }));
}

// ─── Home page sections ──────────────────────────────────────────────────────

export async function getDealProducts(limit = 12): Promise<{ items: ProductCard[]; campaign: { name: string; slug: string; headline: string; endsAt: number } | null }> {
  const now = new Date();
  const campaign = await db.campaign.findFirst({
    where: { active: true, startsAt: { lte: now }, endsAt: { gte: now } },
    orderBy: [{ homepagePriority: "desc" }, { endsAt: "asc" }],
    include: {
      products: {
        orderBy: { sortOrder: "asc" },
        take: limit,
        include: { product: { include: cardInclude } },
      },
    },
  });
  if (!campaign || campaign.products.length === 0) return { items: [], campaign: null };
  const deals = await getActiveDealMap();
  const items = campaign.products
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

export async function getTrendingProducts(limit = 8): Promise<ProductCard[]> {
  const rows = await db.product.findMany({
    where: { status: "ACTIVE" },
    orderBy: { salesCount: "desc" },
    take: 200,
    include: cardInclude,
  });
  const deals = await getActiveDealMap();
  const score = (p: ProductWithCard) => p.salesCount * 5 + p.viewCount * 0.05 + p.wishlistCount * 2 + p.ratingAvg * 3;
  return rows
    .sort((a, b) => score(b) - score(a))
    .slice(0, limit)
    .map((p) => toCard(p, deals));
}

export async function getBestSellers(limit = 8): Promise<ProductCard[]> {
  const rows = await db.product.findMany({
    where: { status: "ACTIVE", salesCount: { gt: 0 } },
    orderBy: { salesCount: "desc" },
    take: limit,
    include: cardInclude,
  });
  const deals = await getActiveDealMap();
  return rows.map((p) => toCard(p, deals));
}

export async function getNewArrivals(limit = 8): Promise<ProductCard[]> {
  const rows = await db.product.findMany({
    where: { status: "ACTIVE" },
    orderBy: { createdAt: "desc" },
    take: limit,
    include: cardInclude,
  });
  const deals = await getActiveDealMap();
  return rows.map((p) => toCard(p, deals));
}

export async function getProductsByCategorySlug(categorySlug: string, limit = 8, sort: "best" | "new" | "price" = "best"): Promise<ProductCard[]> {
  const categoryIds = await resolveCategoryIds(categorySlug);
  if (!categoryIds || categoryIds.length === 0) return [];
  const rows = await db.product.findMany({
    where: { status: "ACTIVE", categoryId: { in: categoryIds } },
    orderBy: sort === "new" ? [{ createdAt: "desc" }] : sort === "price" ? [{ priceCents: "asc" }] : [{ salesCount: "desc" }, { featured: "desc" }],
    take: limit,
    include: cardInclude,
  });
  const deals = await getActiveDealMap();
  return rows.map((p) => toCard(p, deals));
}

export async function getProductsByCategorySlugs(slugs: string[], limit = 8, sort: "best" | "new" = "best"): Promise<ProductCard[]> {
  const cats = await db.category.findMany({ where: { slug: { in: slugs } }, select: { id: true, children: { where: { active: true }, select: { id: true } } } });
  if (cats.length === 0) return [];
  const categoryIds = [...new Set(cats.flatMap((c) => [c.id, ...c.children.map((ch) => ch.id)]))];
  const rows = await db.product.findMany({
    where: { status: "ACTIVE", categoryId: { in: categoryIds } },
    orderBy: sort === "new" ? [{ createdAt: "desc" }] : [{ salesCount: "desc" }, { featured: "desc" }, { ratingAvg: "desc" }],
    take: limit,
    include: cardInclude,
  });
  const deals = await getActiveDealMap();
  return rows.map((p) => toCard(p, deals));
}

/** Personalised recommendations: based on recent views/orders, else best sellers. */
export async function getRecommendedProducts(userId: string | null, recentProductIds: string[], limit = 8): Promise<ProductCard[]> {
  let categoryIds: string[] = [];
  const seedIds = [...recentProductIds];
  if (userId) {
    const views = await db.analyticsEvent.findMany({
      where: { userId, type: "product_view", productId: { not: null } },
      orderBy: { createdAt: "desc" },
      take: 12,
      select: { productId: true },
    });
    seedIds.push(...views.map((v) => v.productId!).filter(Boolean));
    const orderItems = await db.orderItem.findMany({
      where: { order: { userId } },
      orderBy: { order: { createdAt: "desc" } },
      take: 10,
      select: { productId: true, product: { select: { categoryId: true } } },
    });
    categoryIds = orderItems.map((o) => o.product.categoryId);
    seedIds.push(...orderItems.map((o) => o.productId));
  }
  if (seedIds.length > 0) {
    const viewed = await db.product.findMany({ where: { id: { in: seedIds.slice(0, 12) } }, select: { categoryId: true } });
    categoryIds.push(...viewed.map((v) => v.categoryId));
  }
  const deals = await getActiveDealMap();
  if (categoryIds.length > 0) {
    const rows = await db.product.findMany({
      where: { status: "ACTIVE", categoryId: { in: [...new Set(categoryIds)] }, id: { notIn: seedIds.slice(0, 20) } },
      orderBy: [{ ratingAvg: "desc" }, { salesCount: "desc" }],
      take: limit,
      include: cardInclude,
    });
    if (rows.length >= 4) return rows.map((p) => toCard(p, deals));
  }
  const fallback = await db.product.findMany({
    where: { status: "ACTIVE", ...(seedIds.length ? { id: { notIn: seedIds.slice(0, 20) } } : {}) },
    orderBy: [{ featured: "desc" }, { ratingAvg: "desc" }, { salesCount: "desc" }],
    take: limit,
    include: cardInclude,
  });
  return fallback.map((p) => toCard(p, deals));
}

export async function getProductsByIds(ids: string[]): Promise<ProductCard[]> {
  if (ids.length === 0) return [];
  const rows = await db.product.findMany({ where: { id: { in: ids }, status: "ACTIVE" }, include: cardInclude });
  const deals = await getActiveDealMap();
  const byId = new Map(rows.map((r) => [r.id, r]));
  return ids.map((id) => byId.get(id)).filter(Boolean).map((p) => toCard(p!, deals));
}

// ─── Campaign landing ────────────────────────────────────────────────────────

export async function getCampaignBySlug(slug: string) {
  const now = new Date();
  const campaign = await db.campaign.findUnique({
    where: { slug },
    include: {
      products: {
        orderBy: { sortOrder: "asc" },
        include: { product: { include: cardInclude } },
      },
    },
  });
  if (!campaign) return null;
  const deals = await getActiveDealMap();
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
}

export async function getRunningCampaigns(limit = 6) {
  const now = new Date();
  return db.campaign.findMany({
    where: { active: true, endsAt: { gte: now } },
    orderBy: [{ homepagePriority: "desc" }, { endsAt: "asc" }],
    take: limit,
    select: { id: true, name: true, slug: true, headline: true, subheading: true, type: true, bannerUrl: true, startsAt: true, endsAt: true, _count: { select: { products: true } } },
  });
}

// ─── Product detail (public fields only) ─────────────────────────────────────

export async function getProductDetail(slug: string) {
  const now = new Date();
  const product = await db.product.findFirst({
    where: { slug, status: "ACTIVE" },
    include: {
      images: { orderBy: { sortOrder: "asc" } },
      variants: { where: { active: true }, orderBy: { sortOrder: "asc" } },
      category: { select: { id: true, name: true, slug: true, parent: { select: { name: true, slug: true } } } },
      brand: { select: { name: true, slug: true } },
      reviews: { where: { status: "APPROVED" }, orderBy: { createdAt: "desc" }, take: 10 },
      associationsOut: { include: { associated: { include: cardInclude } } },
      supplier: { select: { businessName: true, status: true, verifiedAt: true } },
      campaignProducts: {
        where: { campaign: { active: true, startsAt: { lte: now }, endsAt: { gte: now } } },
        include: { campaign: { select: { name: true, slug: true, endsAt: true, headline: true } } },
        orderBy: { dealPriceCents: "asc" },
        take: 1,
      },
    },
  });
  if (!product) return null;

  const deals = await getActiveDealMap();
  const card = toCard(product as unknown as ProductWithCard, deals);

  const bundles = await db.bundle.findMany({
    where: { active: true, items: { some: { productId: product.id } } },
    include: { items: { orderBy: { sortOrder: "asc" }, include: { product: { include: cardInclude } } } },
    take: 3,
  });

  // Frequently bought together / add-ons: explicit associations first, then same-category fallback
  const fbtExplicit = product.associationsOut.filter((a) => a.type === "FBT" || a.type === "ADDON");
  const relatedExplicit = product.associationsOut.filter((a) => a.type === "RELATED");
  let fbt: ProductCard[] = fbtExplicit.map((a) => toCard(a.associated, deals));
  if (fbt.length < 3) {
    const extra = await db.product.findMany({
      where: {
        status: "ACTIVE",
        categoryId: product.categoryId,
        id: { notIn: [product.id, ...fbt.map((f) => f.id)] },
        priceCents: { lte: Math.max(product.priceCents * 2, 500_000) },
      },
      orderBy: [{ salesCount: "desc" }],
      take: 4 - fbt.length,
      include: cardInclude,
    });
    fbt = [...fbt, ...extra.map((p) => toCard(p, deals))];
  }
  let related: ProductCard[] = relatedExplicit.map((a) => toCard(a.associated, deals));
  if (related.length < 4) {
    const extra = await db.product.findMany({
      where: { status: "ACTIVE", categoryId: product.categoryId, id: { notIn: [product.id, ...related.map((r) => r.id), ...fbt.map((f) => f.id)] } },
      orderBy: [{ salesCount: "desc" }],
      take: 8 - related.length,
      include: cardInclude,
    });
    related = [...related, ...extra.map((p) => toCard(p, deals))];
  }

  // rating breakdown
  const ratingGroups = await db.review.groupBy({
    by: ["rating"],
    where: { productId: product.id, status: "APPROVED" },
    _count: { _all: true },
  });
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
}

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

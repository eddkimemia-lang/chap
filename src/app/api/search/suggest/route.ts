import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";

export const dynamic = "force-dynamic";

const DEFAULT_TRENDING = ["laptops", "smartphones", "sneakers", "blenders", "smart tv", "power bank"];

export async function GET(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || "local";
  const limit = rateLimit(`suggest:${ip}`, 90, 60_000);
  if (!limit.ok) return NextResponse.json({ products: [], categories: [], trending: [] }, { status: 429 });

  const q = (req.nextUrl.searchParams.get("q") ?? "").trim().slice(0, 60);

  if (q.length < 2) {
    const logs = await db.searchLog
      .groupBy({ by: ["term"], where: { resultCount: { gt: 0 } }, _count: { _all: true }, orderBy: { _count: { term: "desc" } }, take: 6 })
      .catch(() => []);
    const trending = logs.map((l) => l.term).filter(Boolean);
    return NextResponse.json({ products: [], categories: [], trending: trending.length > 0 ? trending : DEFAULT_TRENDING });
  }

  const tokens = q.split(/\s+/).filter(Boolean).slice(0, 4);

  const [products, categories] = await Promise.all([
    db.product.findMany({
      where: {
        status: "ACTIVE",
        AND: tokens.map((t) => ({
          OR: [
            { name: { contains: t, mode: "insensitive" as const } },
            { keywords: { contains: t, mode: "insensitive" as const } },
            { searchHint: { contains: t, mode: "insensitive" as const } },
            { brand: { name: { contains: t, mode: "insensitive" as const } } },
            { category: { name: { contains: t, mode: "insensitive" as const } } },
          ],
        })),
      },
      orderBy: [{ salesCount: "desc" }, { featured: "desc" }],
      take: 6,
      select: {
        id: true,
        name: true,
        slug: true,
        priceCents: true,
        images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
        category: { select: { name: true } },
      },
    }),
    db.category.findMany({
      where: { active: true, name: { contains: q, mode: "insensitive" } },
      take: 3,
      select: { name: true, slug: true },
    }),
  ]);

  return NextResponse.json({
    products: products.map((p) => ({
      id: p.id,
      name: p.name,
      slug: p.slug,
      image: p.images[0]?.url ?? "/products/placeholder.svg",
      priceCents: p.priceCents,
      categoryName: p.category?.name ?? null,
    })),
    categories,
    trending: [],
  });
}

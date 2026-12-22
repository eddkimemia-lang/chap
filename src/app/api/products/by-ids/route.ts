import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { getActiveDealMap } from "@/modules/catalog/queries";

export const dynamic = "force-dynamic";

// Product cards for "Recently viewed" are public and URL-addressable; let Vercel's edge cache serve repeats.
const CACHE_HEADERS = { "Cache-Control": "public, s-maxage=60, stale-while-revalidate=300" };

export async function GET(req: NextRequest) {
  const ids = [...new Set((req.nextUrl.searchParams.get("ids") ?? "").split(",").map((s) => s.trim()).filter(Boolean))].slice(0, 12);
  if (ids.length === 0) return NextResponse.json({ items: [] }, { headers: CACHE_HEADERS });

  const [rows, deals] = await Promise.all([
    db.product.findMany({
      where: { id: { in: ids }, status: "ACTIVE" },
      select: {
        id: true,
        name: true,
        slug: true,
        priceCents: true,
        compareAtCents: true,
        images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
      },
    }),
    getActiveDealMap(),
  ]);

  const byId = new Map(rows.map((r) => [r.id, r]));
  const items = ids
    .map((id) => byId.get(id))
    .filter(Boolean)
    .map((p) => {
      const deal = deals.get(p!.id);
      const priceCents = deal && deal.dealPriceCents < p!.priceCents ? deal.dealPriceCents : p!.priceCents;
      const compareAtCents = deal && deal.dealPriceCents < p!.priceCents ? Math.max(p!.compareAtCents ?? 0, p!.priceCents) : p!.compareAtCents;
      return {
        id: p!.id,
        name: p!.name,
        slug: p!.slug,
        image: p!.images[0]?.url ?? "/products/placeholder.svg",
        priceCents,
        compareAtCents,
      };
    });

  return NextResponse.json({ items }, { headers: CACHE_HEADERS });
}

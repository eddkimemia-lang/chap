import Link from "next/link";
import { redirect } from "next/navigation";
import { Info, Link2, Percent, Search } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { formatKES } from "@/lib/money";
import { absoluteUrl } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import { calculateCommissionCents } from "@/modules/commissions/service";
import { PageHeader, Notice, EmptyState, Price } from "@/components/ui/Misc";
import { ShareTools } from "@/components/reseller/ShareTools";

export const metadata = { title: "Share Products" };

type Props = { searchParams: Promise<{ q?: string; category?: string }> };

export default async function ResellerProductsPage({ searchParams }: Props) {
  const user = await requireRole(["RESELLER"], "/reseller/products");
  const reseller = await db.reseller.findUnique({ where: { userId: user.id }, select: { id: true, code: true, status: true } });
  if (!reseller) redirect("/resellers/register");

  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 60);
  const categorySlug = (typeof sp.category === "string" ? sp.category : "").trim();

  const settings = await getSettings();
  const [products, categories] = await Promise.all([
    db.product.findMany({
      where: {
        status: "ACTIVE",
        ...(categorySlug ? { category: { slug: categorySlug } } : {}),
        ...(q
          ? {
              OR: [
                { name: { contains: q, mode: "insensitive" } },
                { brand: { name: { contains: q, mode: "insensitive" } } },
                { category: { name: { contains: q, mode: "insensitive" } } },
              ],
            }
          : {}),
      },
      orderBy: [{ salesCount: "desc" }, { createdAt: "desc" }],
      take: 60,
      select: {
        id: true,
        name: true,
        slug: true,
        priceCents: true,
        compareAtCents: true,
        resellerCommissionPct: true,
        stock: true,
        category: { select: { name: true } },
        brand: { select: { name: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
      },
    }),
    db.category.findMany({ where: { active: true, parentId: null }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], select: { name: true, slug: true } }),
  ]);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Share products & earn"
        description="Pick a product, share your personal link, and earn commission when your referral's order is delivered. CHAP handles payment, delivery and customer support."
      />

      <Notice tone="info" title="How you get paid">
        <span className="inline-flex items-start gap-1.5">
          <Info className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Customers always check out and pay on CHAP — never collect money yourself. Your commission is calculated on the item price and becomes withdrawable once the order is
            delivered and the {settings.returnWindowDays}-day return window has passed.
          </span>
        </span>
      </Notice>

      <form method="get" className="card flex flex-col gap-3 p-4 sm:flex-row sm:items-end">
        <div className="flex-1">
          <label htmlFor="reseller-q" className="mb-1 block text-xs font-bold text-ink-700">
            Search products
          </label>
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input id="reseller-q" name="q" defaultValue={q} placeholder="Laptop, phone, sneakers, brand…" className="input pl-9" />
          </div>
        </div>
        <div className="sm:w-56">
          <label htmlFor="reseller-cat" className="mb-1 block text-xs font-bold text-ink-700">
            Category
          </label>
          <select id="reseller-cat" name="category" defaultValue={categorySlug} className="input">
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.slug} value={c.slug}>
                {c.name}
              </option>
            ))}
          </select>
        </div>
        <button type="submit" className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-brand-600 px-5 text-sm font-bold text-white hover:bg-brand-700">
          <Search className="h-4 w-4" /> Search
        </button>
        {(q || categorySlug) && (
          <Link href="/reseller/products" className="inline-flex h-11 items-center justify-center rounded-xl border border-ink-200 px-4 text-sm font-bold text-ink-700 hover:bg-ink-50">
            Clear
          </Link>
        )}
      </form>

      <div className="flex items-center justify-between">
        <p className="text-sm text-ink-500">
          <strong className="text-ink-900">{products.length}</strong> product{products.length === 1 ? "" : "s"} available to share
          {q ? ` for “${q}”` : ""}
        </p>
        <p className="hidden text-xs text-ink-400 sm:block">Default commission {settings.defaultResellerCommissionPct}% unless a product-specific rate is shown</p>
      </div>

      {products.length === 0 ? (
        <EmptyState
          icon={<Link2 className="h-5 w-5" />}
          title="No products match your search"
          description="Try a different keyword or category — new deals are added regularly."
          action={
            <Link href="/reseller/products" className="inline-flex h-10 items-center rounded-xl bg-brand-600 px-4 text-sm font-bold text-white hover:bg-brand-700">
              Browse all products
            </Link>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3 2xl:grid-cols-4">
          {products.map((p) => {
            const pct = p.resellerCommissionPct ?? settings.defaultResellerCommissionPct;
            const commission = calculateCommissionCents(p.priceCents, pct);
            const shareUrl = absoluteUrl(`/product/${p.slug}?ref=${reseller.code}`);
            return (
              <article key={p.id} className="card flex flex-col overflow-hidden">
                <div className="flex gap-3 p-3.5">
                  <Link href={`/product/${p.slug}`} target="_blank" className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-ink-100 bg-ink-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.images[0]?.url ?? "/products/placeholder.svg"} alt={p.name} className="h-full w-full object-cover" />
                  </Link>
                  <div className="min-w-0 flex-1">
                    <p className="text-[11px] font-bold uppercase tracking-wide text-ink-400">
                      {p.brand?.name ? `${p.brand.name} · ` : ""}
                      {p.category.name}
                    </p>
                    <Link href={`/product/${p.slug}`} target="_blank" className="mt-0.5 line-clamp-2 text-sm font-extrabold text-ink-900 hover:text-brand-600">
                      {p.name}
                    </Link>
                    <div className="mt-1.5">
                      <Price priceCents={p.priceCents} compareAtCents={p.compareAtCents} size="sm" />
                    </div>
                    <p className="mt-1.5 inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2 py-1 text-[11px] font-extrabold text-emerald-700">
                      <Percent className="h-3 w-3" /> You earn {formatKES(commission)} ({pct}%)
                    </p>
                  </div>
                </div>
                <div className="mt-auto border-t border-ink-100 bg-ink-50/50 px-3.5 py-3">
                  <ShareTools url={shareUrl} title={p.name} code={reseller.code} compact />
                  <p className="mt-2 truncate font-mono text-[10px] text-ink-400" title={shareUrl}>
                    {shareUrl}
                  </p>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

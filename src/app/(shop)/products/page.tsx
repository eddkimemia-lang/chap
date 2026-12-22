import type { Metadata } from "next";
import Link from "next/link";
import { after } from "next/server";
import { ChevronRight, Home } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { getBrandFacets, getNavCategories, listProducts, recordSearch } from "@/modules/catalog/queries";
import { parseListingParams, type RawSearchParams } from "@/modules/catalog/params";
import { CatalogView } from "@/components/shop/CatalogView";
import { absoluteUrl, breadcrumbJsonLd, defaultOgImage, itemListJsonLd } from "@/lib/seo";

type Props = { searchParams: Promise<RawSearchParams> };

export async function generateMetadata({ searchParams }: Props): Promise<Metadata> {
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q : Array.isArray(sp.q) ? sp.q[0] : undefined;
  const title = q ? `Search results for “${q}”` : "All Products — Shop Electronics, Fashion & Home in Kenya";
  const description = q
    ? `Shop ${q} at CHAP Super Deals. Genuine products with M-Pesa, Lipa Mdogo Mdogo installments or pay on delivery — delivered across all 47 Kenyan counties.`
    : "Browse all products on CHAP Super Deals — laptops, smartphones, TVs, home appliances, sneakers and more at unbeatable prices. Pay with M-Pesa, Lipa Mdogo Mdogo weekly installments (30% deposit) or on delivery.";
  return {
    title,
    description,
    keywords: q ? [q, `buy ${q} in Kenya`, "CHAP Super Deals"] : ["buy electronics online Kenya", "shop online Kenya", "phones Kenya", "laptops Kenya", "home appliances Kenya", "Lipa Mdogo Mdogo", "pay on delivery Kenya"],
    alternates: { canonical: q ? `/products?q=${encodeURIComponent(q)}` : "/products" },
    robots: q ? { index: false, follow: true } : { index: true, follow: true },
    openGraph: { type: "website", locale: "en_KE", siteName: "CHAP Super Deals", title: `${title} | CHAP Super Deals`, description, url: q ? `/products?q=${encodeURIComponent(q)}` : "/products", images: [{ url: defaultOgImage(), alt: "CHAP Super Deals products" }] },
    twitter: { card: "summary_large_image", title, description, images: [defaultOgImage()] },
  };
}

export default async function ProductsPage({ searchParams }: Props) {
  const sp = await searchParams;
  const params = parseListingParams(sp);
  const [result, brands, categories, user] = await Promise.all([
    listProducts(params),
    getBrandFacets(params.category),
    getNavCategories(),
    getSessionUser(),
  ]);
  if (params.q) {
    const term = params.q;
    const userId = user?.id ?? null;
    after(() => recordSearch(term, result.total, userId));
  }

  const q = params.q;
  const crumbs = [
    { name: "Home", url: "/" },
    { name: "Products", url: "/products" },
    ...(q ? [{ name: `Search: ${q}`, url: `/products?q=${encodeURIComponent(q)}` }] : []),
  ];

  return (
    <div className="container-chap py-5 sm:py-7">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd(crumbs)) }} />
      {result.items.length > 0 && (
        <script
          type="application/ld+json"
          dangerouslySetInnerHTML={{
            __html: JSON.stringify(
              itemListJsonLd({
                name: q ? `Search results for ${q}` : "All products on CHAP Super Deals",
                url: q ? `/products?q=${encodeURIComponent(q)}` : "/products",
                items: result.items.slice(0, 20).map((p) => ({ name: p.name, url: `/product/${p.slug}` })),
              }),
            ),
          }}
        />
      )}
      {/* Photo header: breadcrumb + catalogue title */}
      <div className="relative mb-5 overflow-hidden rounded-2xl bg-ink-950 text-white shadow-card">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/banners/page-products.jpg"
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[80%_center]"
        />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(3,7,18,0.95)_0%,rgba(3,7,18,0.86)_34%,rgba(3,7,18,0.42)_56%,rgba(3,7,18,0.06)_74%,rgba(3,7,18,0)_100%)] max-md:bg-[linear-gradient(0deg,rgba(3,7,18,0.95)_0%,rgba(3,7,18,0.8)_60%,rgba(3,7,18,0.4)_100%)]" />
        <div className="absolute inset-x-0 top-0 flex h-1.5">
          <span className="flex-1 bg-brand-500" />
          <span className="w-24 bg-sun-500" />
        </div>
        <div className="relative z-10 p-5 sm:p-8">
          <nav className="mb-4 flex flex-wrap items-center gap-1.5 text-xs text-ink-200" aria-label="Breadcrumb">
            <Link href="/" className="inline-flex items-center gap-1 hover:text-white">
              <Home className="h-3.5 w-3.5" /> Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-white/45" />
            <Link href="/products" className="hover:text-white">
              Products
            </Link>
            {q && (
              <>
                <ChevronRight className="h-3.5 w-3.5 text-white/45" />
                <span className="font-semibold text-white">“{q}”</span>
              </>
            )}
          </nav>
          <h1 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
            {q ? (
              <>
                Search results for <span className="text-sun-300">“{q}”</span>
              </>
            ) : (
              "All products"
            )}
          </h1>
          <p className="mt-1 max-w-xl text-sm text-ink-200">
            {q
              ? "Showing the best matches across CHAP. Use filters to narrow down by price, brand or rating."
              : "Explore the full CHAP catalogue — filter by category, brand, price and rating to find your next deal."}
          </p>
        </div>
      </div>

      <CatalogView
        basePath="/products"
        params={sp}
        result={result}
        brands={brands}
        categories={categories}
        showCategoryFilter
      />
      <p className="mt-6 text-xs text-ink-400" data-canonical={absoluteUrl("/products")} />
    </div>
  );
}

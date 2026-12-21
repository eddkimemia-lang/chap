import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, ChevronRight, Flame, Home, Tag, Timer } from "lucide-react";
import { getDealProducts, getRunningCampaigns } from "@/modules/catalog/queries";
import { ProductCard } from "@/components/shop/ProductCard";
import { Countdown } from "@/components/shop/Countdown";
import { EmptyState } from "@/components/ui/Misc";
import { formatDate } from "@/lib/utils";
import { breadcrumbJsonLd, itemListJsonLd } from "@/lib/seo";

export const metadata: Metadata = {
  title: "CHAP Super Deals — Flash Sales, Payday Offers & Lipa Mdogo Mdogo Deals",
  description:
    "Shop CHAP Super Deals: flash sales, payday offers and clearance prices on genuine phones, laptops, TVs, appliances and fashion in Kenya. Pay with M-Pesa, Lipa Mdogo Mdogo weekly installments or on delivery — delivered to all 47 counties.",
  keywords: ["CHAP Super Deals", "Kenya deals today", "flash sale Kenya", "payday deals Kenya", "phones offers Kenya", "laptops offers Kenya", "Lipa Mdogo Mdogo deals", "pay on delivery offers"],
  alternates: { canonical: "/deals" },
  openGraph: {
    type: "website",
    locale: "en_KE",
    siteName: "CHAP Super Deals",
    title: "CHAP Super Deals — limited-time offers in Kenya",
    description: "Flash sales, payday offers and clearance prices on genuine products. M-Pesa, Lipa Mdogo Mdogo or pay on delivery.",
    url: "/deals",
    images: [{ url: "/banners/deals-header.jpg", alt: "CHAP Super Deals" }],
  },
  twitter: { card: "summary_large_image", title: "CHAP Super Deals — limited-time offers", description: "Save on phones, laptops, TVs and home essentials — pay small small with Lipa Mdogo Mdogo.", images: ["/banners/deals-header.jpg"] },
};

export default async function DealsPage() {
  const [result, campaigns] = await Promise.all([getDealProducts(48), getRunningCampaigns(12)]);
  const now = Date.now();
  const liveCampaigns = campaigns.filter((c) => c.startsAt.getTime() <= now);
  const primary = liveCampaigns[0] ?? null;
  const dealsList = itemListJsonLd({
    name: "CHAP Super Deals — live deals",
    url: "/deals",
    items: result.items.slice(0, 20).map((p) => ({ name: p.name, url: `/product/${p.slug}` })),
  });

  return (
    <div className="pb-6">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd([{ name: "Home", url: "/" }, { name: "Deals", url: "/deals" }])) }} />
      {result.items.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(dealsList) }} />}
      {/* Photo hero: breadcrumb + live deals */}
      <section className="relative overflow-hidden bg-ink-950 text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src="/banners/deals-header.jpg"
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[78%_center]"
        />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(3,7,18,0.95)_0%,rgba(3,7,18,0.85)_34%,rgba(3,7,18,0.42)_56%,rgba(3,7,18,0.06)_74%,rgba(3,7,18,0)_100%)] max-md:bg-[linear-gradient(0deg,rgba(3,7,18,0.95)_0%,rgba(3,7,18,0.82)_58%,rgba(3,7,18,0.45)_100%)]" />
        <div className="absolute inset-x-0 top-0 flex h-1.5">
          <span className="flex-1 bg-brand-500" />
          <span className="w-24 bg-sun-500" />
        </div>
        <div className="container-chap relative py-10 sm:py-14">
          <nav className="mb-5 flex items-center gap-1.5 text-xs text-ink-200" aria-label="Breadcrumb">
            <Link href="/" className="inline-flex items-center gap-1 hover:text-white">
              <Home className="h-3.5 w-3.5" /> Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-white/45" />
            <span className="font-semibold text-white">Deals</span>
          </nav>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-white">
            <Flame className="h-3.5 w-3.5" /> Limited-time offers
          </span>
          <h1 className="mt-3 max-w-2xl text-3xl font-black tracking-tight text-white sm:text-5xl">
            CHAP <span className="text-sun-400">Super Deals</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-200 sm:text-base">
            Genuine products at prices that make sense. When the countdown hits zero, the deal is gone — grab yours before it ends.
          </p>
          {primary && (
            <div className="mt-6 flex flex-wrap items-end gap-5">
              <div>
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-300">Featured: {primary.name} ends in</p>
                <Countdown endsAt={primary.endsAt.getTime()} onDark />
              </div>
              <Link
                href={`/deals/${primary.slug}`}
                className="inline-flex h-11 items-center gap-2 rounded-xl bg-sun-500 px-5 text-sm font-extrabold text-white shadow-lg shadow-ink-950/30 transition hover:bg-sun-600"
              >
                Shop {primary.name} <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          )}
        </div>
      </section>

      {/* Campaign cards */}
      {liveCampaigns.length > 1 && (
        <section className="container-chap -mt-6 relative">
          <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
            {liveCampaigns.map((c) => (
              <Link
                key={c.id}
                href={`/deals/${c.slug}`}
                className="group rounded-2xl border border-ink-100 bg-white p-4 shadow-pop transition hover:-translate-y-0.5 hover:border-brand-200"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-brand-700">
                    <Tag className="h-3 w-3" /> {c._count.products} deal{c._count.products === 1 ? "" : "s"}
                  </span>
                  <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-ink-400">
                    <Timer className="h-3.5 w-3.5" /> Ends {formatDate(c.endsAt)}
                  </span>
                </div>
                <h2 className="mt-2 text-base font-extrabold text-ink-900 group-hover:text-brand-600">{c.name}</h2>
                <p className="mt-0.5 line-clamp-2 text-xs text-ink-500">{c.headline}</p>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Products */}
      <section className="container-chap py-8">
        <div className="mb-4 flex items-end justify-between gap-4">
          <div>
            <h2 className="text-xl font-extrabold tracking-tight text-ink-900 sm:text-2xl">All deals right now</h2>
            <p className="mt-0.5 text-sm text-ink-500">
              {result.items.length > 0 ? `${result.items.length} product${result.items.length === 1 ? "" : "s"} on offer` : "No live deals at the moment"}
            </p>
          </div>
          <Link href="/products" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">
            Browse all products <ArrowRight className="h-4 w-4" />
          </Link>
        </div>

        {result.items.length === 0 ? (
          <EmptyState
            icon={<Flame className="h-5 w-5" />}
            title="No live deals right now"
            description="New Super Deals drop every week. In the meantime, explore the full CHAP catalogue for great prices every day."
            action={
              <Link href="/products" className="inline-flex h-10 items-center rounded-xl bg-brand-600 px-4 text-sm font-bold text-white hover:bg-brand-700">
                Shop all products
              </Link>
            }
          />
        ) : (
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
            {result.items.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        )}
      </section>
    </div>
  );
}

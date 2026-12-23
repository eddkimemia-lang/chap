import "server-only";
import { cache } from "react";
import Link from "next/link";
import { ArrowRight, Flame, ShieldCheck, Truck, Zap } from "lucide-react";
import { getDealProducts, getRunningCampaigns, getTrendingProducts, type ProductCard as ProductCardData } from "@/modules/catalog/queries";
import { formatKES } from "@/lib/money";
import { cn } from "@/lib/utils";
import { ProductCard } from "./ProductCard";
import { Countdown } from "./Countdown";

type CampaignSummary = { name: string; slug: string; headline: string; endsAt: number };

type BlogDealsFeed = {
  items: ProductCardData[];
  campaign: CampaignSummary | null;
  live: boolean;
};

/**
 * One request-level feed shared by the blog deals showcase, ribbon and sidebar.
 * Uses the live Super Deals campaign; falls back to trending products if no
 * campaign is live so the conversion block never disappears.
 */
const getBlogDealsFeed = cache(async (): Promise<BlogDealsFeed> => {
  try {
    const live = await getDealProducts(6);
    if (live.items.length > 0 && live.campaign) {
      return { items: live.items, campaign: live.campaign, live: true };
    }
    const [campaigns, items] = await Promise.all([getRunningCampaigns(4), getTrendingProducts(6)]);
    if (items.length === 0) return { items: [], campaign: null, live: false };
    const now = Date.now();
    const upcoming = campaigns
      .filter((c) => c.startsAt.getTime() > now)
      .sort((a, b) => a.startsAt.getTime() - b.startsAt.getTime())[0];
    return {
      items,
      campaign: upcoming ? { name: upcoming.name, slug: upcoming.slug, headline: upcoming.headline, endsAt: upcoming.startsAt.getTime() } : null,
      live: false,
    };
  } catch {
    return { items: [], campaign: null, live: false };
  }
});

export async function getBlogDeals(limit = 4): Promise<BlogDealsFeed> {
  const feed = await getBlogDealsFeed();
  return { ...feed, items: feed.items.slice(0, Math.max(1, limit)) };
}

/** Prominent "hard marketing" deal showcase for the blog index and article pages. */
export async function BlogDealsShowcase({
  limit = 4,
  className,
  context = "blog",
}: {
  limit?: number;
  className?: string;
  context?: "blog" | "article";
}) {
  const { items, campaign, live } = await getBlogDeals(limit);
  const href = live && campaign ? `/deals/${campaign.slug}` : "/deals";
  const heading = live && campaign ? campaign.name : context === "article" ? "Deals on chap.co.ke" : "Super Deals at CHAP";
  const blurb =
    campaign?.headline ??
    (live
      ? "Genuine products at prices that make sense — pay with M-Pesa, Lipa Mdogo Mdogo or on delivery."
      : "Limited-time prices on phones, laptops, TVs, appliances and more — don't pay full price.");

  return (
    <section
      className={cn("overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-card", className)}
      aria-labelledby={`blog-deals-${context}-heading`}
    >
      <div className="relative overflow-hidden bg-ink-950 px-5 py-5 text-white sm:px-6 sm:py-6">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/banners/deals-header.jpg" alt="" className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-55" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(3,7,18,0.97)_0%,rgba(3,7,18,0.9)_52%,rgba(3,7,18,0.45)_100%)]" />
        <div className="relative flex flex-col gap-4 lg:flex-row lg:items-end lg:justify-between">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sun-500 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest text-white shadow">
              <Flame className="h-3.5 w-3.5" /> {live ? "Live Super Deals" : "Hot right now"}
            </span>
            <h2 id={`blog-deals-${context}-heading`} className="mt-2 text-xl font-black leading-tight tracking-tight text-white sm:text-2xl">
              {heading} — <span className="text-sun-400">save before it ends</span>
            </h2>
            <p className="mt-1 max-w-2xl text-xs leading-relaxed text-ink-200 sm:text-sm">{blurb}</p>
            <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-ink-300">
              <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> Genuine products with warranty</span>
              <span className="inline-flex items-center gap-1"><Zap className="h-3.5 w-3.5 text-sun-400" /> M-Pesa STK Push</span>
              <span className="inline-flex items-center gap-1"><Truck className="h-3.5 w-3.5 text-brand-300" /> 47 counties</span>
            </div>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            {campaign && (
              <div>
                <p className="mb-0.5 text-[10px] font-bold uppercase tracking-wider text-ink-300">{live ? "Deals end in" : "Next sale starts in"}</p>
                <Countdown endsAt={campaign.endsAt} compact onDark />
              </div>
            )}
            <Link
              href={href}
              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-sun-500 px-4 text-xs font-extrabold text-white shadow transition hover:bg-sun-600"
            >
              Shop all Super Deals <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </div>

      {items.length > 0 ? (
        <div className="grid grid-cols-2 gap-3 p-3 sm:grid-cols-4 sm:gap-4 sm:p-4">
          {items.map((product) => (
            <ProductCard key={product.id} product={product} />
          ))}
        </div>
      ) : (
        <div className="p-5 text-sm text-ink-600">
          New deals drop every week.{" "}
          <Link href="/deals" className="font-bold text-brand-600 hover:underline">
            Check today&apos;s Super Deals
          </Link>{" "}
          or{" "}
          <Link href="/products" className="font-bold text-brand-600 hover:underline">
            browse the full catalogue
          </Link>
          .
        </div>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-ink-100 bg-ink-50/60 px-4 py-3 text-[11px] text-ink-500">
        <p>Genuine products · Warranty included · M-Pesa in seconds · Pay on delivery in approved zones · 7-day returns on eligible items</p>
        <p className="flex flex-wrap items-center gap-x-3 gap-y-1 font-bold text-brand-700">
          <Link href="/lipa-mdogo-mdogo" className="hover:underline">Lipa Mdogo Mdogo →</Link>
          <Link href="/pay-on-delivery" className="hover:underline">Pay on delivery →</Link>
        </p>
      </div>
    </section>
  );
}

/** Urgent compact deal bar placed near the top of every article. */
export async function BlogDealsRibbon({ className }: { className?: string }) {
  const { items, campaign, live } = await getBlogDeals(1);
  if (items.length === 0 && !campaign) return null;
  const href = live && campaign ? `/deals/${campaign.slug}` : "/deals";

  return (
    <div
      className={cn(
        "mt-5 flex flex-wrap items-center justify-between gap-3 overflow-hidden rounded-2xl border border-sun-200 bg-gradient-to-r from-sun-50 via-white to-brand-50 px-4 py-3 shadow-sm",
        className,
      )}
    >
      <div className="flex min-w-0 items-center gap-2.5">
        <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-sun-500 text-white shadow">
          <Flame className="h-5 w-5" />
        </span>
        <div className="min-w-0">
          <p className="text-[10px] font-extrabold uppercase tracking-widest text-sun-700">
            {live ? "Live Super Deals on chap.co.ke" : "Super Deals on chap.co.ke"}
          </p>
          <p className="line-clamp-1 text-sm font-extrabold leading-snug text-ink-900">
            {campaign ? `${campaign.name}: ${campaign.headline}` : "Save on genuine electronics, appliances & more"}
          </p>
        </div>
      </div>
      <div className="flex shrink-0 items-center gap-3">
        {campaign && <Countdown endsAt={campaign.endsAt} compact />}
        <Link href={href} className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-brand-600 px-3.5 text-xs font-extrabold text-white transition hover:bg-brand-700">
          Shop deals <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </div>
  );
}

/** Compact deal list for the sticky sidebar on blog and content pages. */
export async function BlogDealsSidebar({ className }: { className?: string }) {
  const { items, campaign, live } = await getBlogDeals(3);
  if (items.length === 0) return null;
  const href = live && campaign ? `/deals/${campaign.slug}` : "/deals";

  return (
    <section className={cn("card overflow-hidden", className)} aria-labelledby="sidebar-blog-deals-heading">
      <div className="relative overflow-hidden bg-ink-950 px-4 py-3.5 text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/banners/deals-header.jpg" alt="" loading="lazy" className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-50" />
        <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(90deg,rgba(3,7,18,0.97)_0%,rgba(3,7,18,0.88)_60%,rgba(3,7,18,0.5)_100%)]" />
        <div className="relative flex items-center justify-between gap-2">
          <h2 id="sidebar-blog-deals-heading" className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-sun-300">
            <Flame className="h-3.5 w-3.5" /> {live ? "Super Deals · Live" : "Hot right now"}
          </h2>
          {campaign && live && <Countdown endsAt={campaign.endsAt} compact onDark />}
        </div>
        <p className="relative mt-1.5 text-sm font-extrabold leading-snug">{campaign?.name ?? "Today's best prices"}</p>
        <p className="relative mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-ink-300">
          {campaign?.headline ?? "Genuine products at prices that make sense — M-Pesa, Lipa Mdogo Mdogo or pay on delivery."}
        </p>
      </div>

      <div className="divide-y divide-ink-100">
        {items.map((product) => (
          <Link key={product.id} href={`/product/${product.slug}`} className="group flex gap-2.5 p-2.5 transition hover:bg-ink-50">
            <span className="h-14 w-14 shrink-0 overflow-hidden rounded-lg border border-ink-100 bg-ink-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src={product.image}
                alt={product.imageAlt}
                loading="lazy"
                className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
              />
            </span>
            <span className="min-w-0 flex-1">
              <span className="line-clamp-2 block text-xs font-bold leading-snug text-ink-800 group-hover:text-brand-600">{product.name}</span>
              <span className="mt-1 flex flex-wrap items-center gap-1.5">
                <strong className="text-xs font-black text-ink-900">{formatKES(product.priceCents)}</strong>
                {product.compareAtCents && product.compareAtCents > product.priceCents && (
                  <s className="text-[10px] text-ink-400">{formatKES(product.compareAtCents)}</s>
                )}
                {product.discountPct > 0 && (
                  <span className="rounded bg-sun-50 px-1.5 py-0.5 text-[9px] font-extrabold text-sun-700">-{product.discountPct}%</span>
                )}
              </span>
            </span>
          </Link>
        ))}
      </div>

      <div className="border-t border-ink-100 bg-ink-50/60 px-3 py-2.5">
        <Link href={href} className="inline-flex w-full items-center justify-between gap-1 text-xs font-extrabold text-brand-700 hover:text-brand-800">
          Shop all Super Deals <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>
    </section>
  );
}

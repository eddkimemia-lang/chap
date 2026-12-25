import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  Flame,
  Home as HomeIcon,
  Laptop,
  Shirt,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Truck,
  Wallet,
  Zap,
} from "lucide-react";
import { HeroCarousel, type HeroSlide } from "@/components/shop/HeroCarousel";
import { CategoryTiles } from "@/components/shop/CategoryTiles";
import { BrandMarquee } from "@/components/shop/BrandMarquee";
import { ProductCard } from "@/components/shop/ProductCard";
import { ProductRail, SectionHeader } from "@/components/shop/ProductRail";
import { Countdown } from "@/components/shop/Countdown";
import { RecentlyViewed } from "@/components/shop/RecentlyViewed";
import { NewsletterForm } from "@/components/shop/NewsletterForm";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { buttonClasses } from "@/components/ui/Button";
import { whatsappUrl } from "@/lib/whatsapp";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { getSettings } from "@/lib/settings";
import { cachedTtl } from "@/lib/ttl-cache";
import { clampDepositPct, clampInterestPct } from "@/modules/installments/plans";
import { SITE, defaultOgImage } from "@/lib/seo";
import {
  getBestSellers,
  getBrandLogos,
  getDealProducts,
  getNavCategories,
  getNewArrivals,
  getProductsByCategorySlugs,
  getRecommendedProducts,
  getRunningCampaigns,
  getTrendingProducts,
} from "@/modules/catalog/queries";

export const metadata: Metadata = {
  title: { absolute: "CHAP Kenya — Super Deals, M-Pesa, Lipa Mdogo Mdogo & Pay on Delivery | chap.co.ke" },
  description: SITE.description,
  keywords: SITE.keywords,
  alternates: { canonical: "/" },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  openGraph: {
    type: "website",
    locale: SITE.locale,
    siteName: "CHAP Super Deals",
    title: "CHAP Kenya — Super Deals, M-Pesa, Lipa Mdogo Mdogo & Pay on Delivery | chap.co.ke",
    description: SITE.description,
    url: "/",
    images: [{ url: defaultOgImage(), width: 1200, height: 630, alt: "CHAP Super Deals — Lipa Mdogo Mdogo, M-Pesa & pay on delivery" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "CHAP Kenya — Super Deals, M-Pesa, Lipa Mdogo Mdogo & Pay on Delivery | chap.co.ke",
    description: SITE.description,
    images: [defaultOgImage()],
  },
};

const CAMPAIGN_EYEBROW: Record<string, string> = {
  SUPER_DEALS: "CHAP Super Deals",
  FLASH_SALE: "Flash Sale",
  PAYDAY: "Payday Sale",
  SEASONAL: "Seasonal Offers",
  CLEARANCE: "Clearance",
};

const NEW_ARRIVALS_SLIDE: HeroSlide = {
  id: "new-arrivals",
  eyebrow: "New on CHAP",
  headline: "Fresh drops. Just landed.",
  subheading: "New phones, sneakers, home essentials and more — added this week across all categories.",
  ctaText: "Shop new arrivals",
  ctaUrl: "/products?sort=newest",
  secondaryText: "Browse categories",
  secondaryUrl: "/products",
  image: "/banners/hero-new-arrivals.jpg",
  theme: 3,
};

const FALLBACK_SLIDES: HeroSlide[] = [
  {
    id: "fallback-1",
    eyebrow: "CHAP Super Deals",
    headline: "Super Deals. Smart Shopping.",
    subheading: "Genuine electronics, home essentials and fashion at prices that make sense — delivered across all 47 counties.",
    ctaText: "Shop Super Deals",
    ctaUrl: "/deals",
    secondaryText: "Browse all products",
    secondaryUrl: "/products",
    image: "/banners/hero-super-deals.jpg",
    theme: 0,
  },
  {
    id: "fallback-2",
    eyebrow: "Weekend Flash Sale",
    headline: "48 hours. Serious savings.",
    subheading: "Flash prices on laptops, phones and home essentials. When the countdown ends, so do the deals.",
    ctaText: "See the flash deals",
    ctaUrl: "/deals",
    secondaryText: "See all deals",
    secondaryUrl: "/deals",
    image: "/banners/hero-weekend-flash.jpg",
    theme: 1,
  },
  NEW_ARRIVALS_SLIDE,
];

export default async function HomePage() {
  const user = await getSessionUser();
  const now = new Date();
  const [
    categories,
    brandLogos,
    dealResult,
    trending,
    bestSellers,
    newArrivals,
    electronics,
    homeKitchen,
    sneakers,
    recommended,
    campaigns,
    posts,
    settings,
    stripBanners,
  ] = await Promise.all([
    getNavCategories(),
    getBrandLogos(),
    getDealProducts(10),
    getTrendingProducts(10),
    getBestSellers(10),
    getNewArrivals(5),
    getProductsByCategorySlugs(["laptops-computers", "phones-tablets", "tv-audio", "electronics"], 10),
    getProductsByCategorySlugs(["home-appliances", "kitchen-dining"], 10),
    getProductsByCategorySlugs(["sneakers-footwear", "fashion-accessories", "mens-fashion", "womens-fashion"], 5),
    getRecommendedProducts(user?.id ?? null, [], 10),
    getRunningCampaigns(5),
    cachedTtl("content:home-blog", 30_000, () =>
      db.blogPost.findMany({
        where: { status: "published" },
        orderBy: { publishedAt: "desc" },
        take: 3,
        select: { id: true, title: true, slug: true, excerpt: true, coverUrl: true, publishedAt: true },
      }),
    ),
    getSettings(),
    cachedTtl("content:home-banners", 30_000, () =>
      db.banner.findMany({
        where: {
          active: true,
          placement: "STRIP",
          AND: [{ OR: [{ startsAt: null }, { startsAt: { lte: now } }] }, { OR: [{ endsAt: null }, { endsAt: { gte: now } }] }],
        },
        orderBy: { sortOrder: "asc" },
        take: 4,
        select: { id: true, title: true, subtitle: true, imageUrl: true, linkUrl: true, ctaText: true },
      }),
    ),
  ]);

  const campaignSlides: HeroSlide[] = campaigns.map((c, i) => ({
    id: c.id,
    eyebrow: CAMPAIGN_EYEBROW[c.type] ?? c.name.toUpperCase(),
    headline: c.headline,
    subheading: c.subheading ?? "Limited-time deals on genuine products. Grab them before the countdown hits zero.",
    ctaText: "Shop the deals",
    ctaUrl: `/deals/${c.slug}`,
    secondaryText: "See all deals",
    secondaryUrl: "/deals",
    endsAt: c.endsAt.getTime(),
    image: c.bannerUrl ?? `/banners/hero-${i % 2 === 0 ? "super-deals" : "weekend-flash"}.jpg`,
    theme: i,
  }));
  const slides: HeroSlide[] =
    campaignSlides.length > 0
      ? [...campaignSlides, ...(campaignSlides.length < 4 ? [NEW_ARRIVALS_SLIDE] : [])].slice(0, 5)
      : FALLBACK_SLIDES;

  const waHref = whatsappUrl(settings.whatsappNumber, "Hi CHAP! I'd like to place an order. Please help me choose the right deal.");
  const deals = dealResult.items;
  const dealCampaign = dealResult.campaign;
  const lipaDepositPct = clampDepositPct(settings.lipaMdogoDepositPct);
  const lipaInterestPct = clampInterestPct(settings.lipaMdogoInterestPct);

  return (
    <>
      {/* Hero */}
      <section className="container-chap pt-4 sm:pt-6">
        <div className="grid gap-3 lg:grid-cols-12">
          <div className="lg:col-span-8">
            <HeroCarousel slides={slides} autoplay={settings.heroAutoplay} />
          </div>
          <div className="grid gap-3 lg:col-span-4">
            <Link
              href="/resellers"
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl bg-ink-900 p-5 text-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-pop sm:px-6"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/banners/card-reseller.jpg"
                alt=""
                loading="lazy"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right transition duration-700 group-hover:scale-[1.04]"
              />
              <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(3,7,18,0.95)_0%,rgba(3,7,18,0.86)_38%,rgba(3,7,18,0.42)_58%,rgba(3,7,18,0.05)_76%,rgba(3,7,18,0)_100%)] max-md:bg-[linear-gradient(90deg,rgba(3,7,18,0.96)_0%,rgba(3,7,18,0.92)_50%,rgba(3,7,18,0.66)_82%,rgba(3,7,18,0.42)_100%)]" />
              <div className="relative max-w-[60%]">
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-brand-300">Sell with Chap</p>
                <h2 className="mt-1.5 text-lg font-black leading-tight sm:text-[21px]">
                  Earn commission sharing deals you love.
                </h2>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-200 sm:text-[13px]">
                  Free to join. Share links on WhatsApp, TikTok and X. Paid via M-Pesa after delivery.
                </p>
              </div>
              <span className="relative mt-3 inline-flex items-center gap-1.5 text-sm font-bold">
                Become a reseller <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
              </span>
            </Link>
            <Link
              href="/b2b"
              className="group relative flex flex-col justify-between overflow-hidden rounded-2xl bg-ink-950 p-5 text-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-pop sm:px-6"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/banners/card-business.jpg"
                alt=""
                loading="lazy"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right transition duration-700 group-hover:scale-[1.04]"
              />
              <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(3,7,18,0.95)_0%,rgba(3,7,18,0.86)_38%,rgba(3,7,18,0.42)_58%,rgba(3,7,18,0.05)_76%,rgba(3,7,18,0)_100%)] max-md:bg-[linear-gradient(90deg,rgba(3,7,18,0.96)_0%,rgba(3,7,18,0.92)_50%,rgba(3,7,18,0.66)_82%,rgba(3,7,18,0.42)_100%)]" />
              <div className="relative max-w-[60%]">
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-sun-400">CHAP Business</p>
                <h2 className="mt-1.5 text-lg font-black leading-tight sm:text-[21px]">
                  Bulk orders &amp; corporate quotes.
                </h2>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-200 sm:text-[13px]">
                  Laptops, phones and office essentials for teams, schools and institutions.
                </p>
              </div>
              <span className="relative mt-3 inline-flex items-center gap-1.5 text-sm font-bold">
                Request a quotation <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
              </span>
            </Link>
          </div>
        </div>

        {/* Trust strip */}
        <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          {[
            { icon: <Truck className="h-4 w-4" />, title: "47 counties", text: "Doorstep, courier & pickup" },
            { icon: <ShieldCheck className="h-4 w-4" />, title: "M-Pesa secured", text: "Verified STK Push payments" },
            { icon: <CalendarClock className="h-4 w-4" />, title: "Lipa Mdogo Mdogo", text: `${lipaDepositPct}% deposit · ${lipaInterestPct}% interest` },
            { icon: <Wallet className="h-4 w-4" />, title: "Pay on delivery", text: "Cash or M-Pesa on arrival" },
            { icon: <BadgeCheck className="h-4 w-4" />, title: "Genuine products", text: "Verified suppliers & warranty" },
          ].map((item) => (
            <div key={item.title} className="flex items-center gap-2.5 rounded-2xl border border-ink-100 bg-white px-3 py-2.5 shadow-card">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">{item.icon}</span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-bold text-ink-900">{item.title}</p>
                <p className="truncate text-[11px] text-ink-500">{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Hard-marketing hero strip: Lipa Mdogo Mdogo */}
      {settings.lipaMdogoEnabled && (
        <section className="container-chap mt-4">
          <div className="relative overflow-hidden rounded-2xl bg-[linear-gradient(110deg,#002B88_0%,#0044D0_45%,#057A55_100%)] p-5 text-white shadow-card sm:p-6">
            <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-sun-500/30 blur-3xl" />
            <div className="pointer-events-none absolute -bottom-24 right-24 h-56 w-56 rounded-full bg-emerald-400/25 blur-3xl" />
            <div className="relative flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
              <div className="max-w-2xl">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-white">
                  <CalendarClock className="h-3.5 w-3.5 text-sun-300" /> Lipa Mdogo Mdogo · {lipaInterestPct}% interest
                </span>
                <h2 className="mt-2 text-2xl font-black leading-tight tracking-tight sm:text-3xl">
                  Don&apos;t wait to upgrade. <span className="text-sun-300">Lipa Mdogo Mdogo.</span>
                </h2>
                <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-brand-100">
                  Own the latest phones, laptops and home appliances from just a <strong className="text-white">{lipaDepositPct}% deposit</strong> today.
                  Pay the rest in easy weekly M-Pesa installments over 4, 8, 12 or 24 weeks, with {lipaInterestPct}% interest on the financed balance.
                  No credit checks. No hidden fees.
                </p>
                <div className="mt-2.5 flex flex-wrap gap-x-4 gap-y-1 text-[11px] font-semibold text-brand-100">
                  <span>✓ {lipaDepositPct}% deposit today</span>
                  <span>✓ {lipaInterestPct}% interest on financed balance</span>
                  <span>✓ Weekly M-Pesa installments</span>
                  <span>✓ Reserved &amp; dispatched when fully paid</span>
                  <span>✓ Or pay on delivery in approved counties</span>
                </div>
              </div>
              <div className="flex shrink-0 flex-wrap gap-2">
                <Link href="/lipa-mdogo-mdogo" className={buttonClasses("sun", "lg")}>
                  See how it works <ArrowRight className="h-4 w-4" />
                </Link>
                <Link href="/products" className={buttonClasses("outline", "lg", "!border-white/40 !bg-white/10 !text-white hover:!bg-white/20")}>
                  Shop gadgets
                </Link>
              </div>
            </div>
          </div>
        </section>
      )}

      {/* Categories */}
      <section className="container-chap py-6 sm:py-8">
        <SectionHeader
          title="Shop by category"
          subtitle="Everything you need, in one smart place"
          href="/products"
          linkLabel="Browse all products"
          icon={<Sparkles className="h-4 w-4" />}
        />
        <CategoryTiles categories={categories.map((c) => ({ id: c.id, name: c.name, slug: c.slug, imageUrl: c.imageUrl }))} />
      </section>

      {/* Brands — slow left-to-right logo marquee */}
      {brandLogos.length > 0 && (
        <section className="container-chap pb-2 pt-1 sm:pb-3">
          <SectionHeader
            title="Shop by brand"
            subtitle="Original products from the brands you know and love"
            href="/products"
            linkLabel="Browse all products"
            icon={<BadgeCheck className="h-4 w-4" />}
          />
          <BrandMarquee brands={brandLogos} />
        </section>
      )}

      {/* CHAP Super Deals — photographic deal banner + product grid */}
      {deals.length > 0 && dealCampaign && (
        <section className="container-chap py-3 sm:py-5">
          <div className="relative overflow-hidden rounded-2xl bg-ink-950 text-white shadow-card">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/banners/deals-header.jpg"
              alt=""
              loading="lazy"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right"
            />
            <div className="absolute inset-0 bg-gradient-to-r from-ink-950/96 via-ink-950/78 to-ink-950/15" />
            <div className="absolute inset-x-0 top-0 flex h-1.5">
              <span className="flex-1 bg-brand-500" />
              <span className="w-24 bg-sun-500" />
            </div>
            <div className="relative z-10 p-5 sm:p-7 lg:p-8">
              <div className="max-w-xl">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-white">
                  <Flame className="h-3.5 w-3.5" /> {dealCampaign.name}
                </span>
                <h2 className="mt-3 text-2xl font-black tracking-tight text-white sm:text-3xl lg:text-4xl">
                  CHAP <span className="text-sun-400">Super Deals</span>
                </h2>
                <p className="mt-1.5 max-w-lg text-sm leading-relaxed text-ink-200">{dealCampaign.headline}</p>
                <div className="mt-5 flex flex-wrap items-end gap-4">
                  <div>
                    <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-300">Deals end in</p>
                    <Countdown endsAt={dealCampaign.endsAt} onDark />
                  </div>
                  <Link
                    href={`/deals/${dealCampaign.slug}`}
                    className="inline-flex h-11 items-center gap-2 rounded-xl bg-sun-500 px-5 text-sm font-extrabold text-white shadow-lg shadow-ink-950/30 transition hover:bg-sun-600"
                  >
                    See all deals <ArrowRight className="h-4 w-4" />
                  </Link>
                </div>
              </div>
            </div>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-5">
            {deals.map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </section>
      )}

      {/* Trending */}
      <ProductRail
        title="Trending now"
        subtitle="What Kenya is buying this week"
        href="/products?sort=best_selling"
        icon={<TrendingUp className="h-4 w-4" />}
        products={trending.slice(0, 10)}
      />

      {/* Best sellers */}
      {bestSellers.length > 0 && (
        <ProductRail
          title="Best sellers"
          subtitle="Customer favourites, loved again and again"
          href="/products?sort=best_selling"
          icon={<Zap className="h-4 w-4" />}
          products={bestSellers.slice(0, 10)}
        />
      )}

      {/* Electronics & computing */}
      {electronics.length > 0 && (
        <ProductRail
          title="Electronics & computing"
          subtitle="Laptops, smartphones, TVs, audio and accessories"
          href="/category/electronics"
          icon={<Laptop className="h-4 w-4" />}
          products={electronics.slice(0, 10)}
        />
      )}

      {/* Home & kitchen */}
      {homeKitchen.length > 0 && (
        <ProductRail
          title="Home & kitchen essentials"
          subtitle="Appliances and kitchenware that upgrade everyday living"
          href="/category/home-appliances"
          icon={<HomeIcon className="h-4 w-4" />}
          products={homeKitchen.slice(0, 10)}
        />
      )}

      {/* Sneakers & fashion */}
      {sneakers.length > 0 && (
        <ProductRail
          title="Sneakers & fashion"
          subtitle="Fresh drops for the culture"
          href="/category/sneakers-footwear"
          icon={<Shirt className="h-4 w-4" />}
          products={sneakers}
        />
      )}

      {/* Recommended */}
      {recommended.length > 0 && (
        <ProductRail
          title={user ? `Recommended for you` : "Hand-picked for smart shoppers"}
          subtitle="Based on popular products and your recent activity"
          href="/products?sort=recommended"
          icon={<Sparkles className="h-4 w-4" />}
          products={recommended.slice(0, 10)}
        />
      )}

      {/* New arrivals */}
      {newArrivals.length > 0 && (
        <ProductRail
          title="New arrivals"
          subtitle="Just landed on CHAP"
          href="/products?sort=newest"
          icon={<Flame className="h-4 w-4" />}
          products={newArrivals}
          cols={5}
        />
      )}

      {/* Recently viewed (client) */}
      <RecentlyViewed />

      {/* Promo strips (managed in Admin → Banners): photographic backgrounds with live text */}
      {stripBanners.length > 0 && (
        <section className="container-chap pt-4 sm:pt-6">
          <div className="grid gap-3 sm:grid-cols-2">
            {stripBanners.map((b) => (
              <Link
                key={b.id}
                href={b.linkUrl ?? "/deals"}
                aria-label={b.title}
                className="group relative flex min-h-[132px] items-center overflow-hidden rounded-2xl bg-ink-950 text-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-pop"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={b.imageUrl}
                  alt=""
                  loading="lazy"
                  className="pointer-events-none absolute inset-0 h-full w-full object-cover object-left transition duration-700 group-hover:scale-[1.04]"
                />
                <div className="absolute inset-0 bg-gradient-to-r from-ink-950/94 via-ink-950/72 to-ink-950/10" />
                <div className="relative z-10 max-w-[68%] p-5">
                  <p className="text-[10px] font-extrabold uppercase tracking-widest text-sun-400">{b.title}</p>
                  <h3 className="mt-1 text-lg font-black leading-tight sm:text-xl">{b.subtitle ?? b.title}</h3>
                  <span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-white/90">
                    {b.ctaText ?? "Learn more"} <ArrowRight className="h-3.5 w-3.5 transition group-hover:translate-x-1" />
                  </span>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      {/* Newsletter + partner CTAs (photographic backgrounds) */}
      <section className="container-chap py-8">
        <div className="grid gap-4 lg:grid-cols-12">
          <div className="relative overflow-hidden rounded-2xl bg-brand-900 p-6 text-white shadow-card sm:p-8 lg:col-span-7">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src="/banners/cta-newsletter.jpg"
              alt=""
              loading="lazy"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover object-left md:object-right"
            />
            <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(0,19,63,0.96)_0%,rgba(0,19,63,0.9)_38%,rgba(0,19,63,0.5)_58%,rgba(0,19,63,0.08)_74%,rgba(0,19,63,0)_100%)]" />
            <div className="relative max-w-[400px]">
              <h2 className="text-2xl font-black tracking-tight text-white sm:text-3xl">
                Get Super Deals before everyone else.
              </h2>
              <p className="mt-2 max-w-md text-sm leading-relaxed text-white/85">
                Join smart shoppers getting flash sales, payday deals and new arrivals straight to their inbox and phone.
              </p>
              <div className="mt-5 max-w-[370px]">
                <NewsletterForm source="homepage" />
              </div>
            </div>
          </div>
          <div className="grid gap-4 lg:col-span-5">
            <Link
              href="/suppliers"
              className="group relative flex flex-col justify-center overflow-hidden rounded-2xl bg-ink-950 p-6 text-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:shadow-pop"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img
                src="/banners/card-supplier.jpg"
                alt=""
                loading="lazy"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right transition duration-700 group-hover:scale-[1.04]"
              />
              <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(3,7,18,0.95)_0%,rgba(3,7,18,0.86)_38%,rgba(3,7,18,0.42)_58%,rgba(3,7,18,0.05)_76%,rgba(3,7,18,0)_100%)] max-md:bg-[linear-gradient(90deg,rgba(3,7,18,0.96)_0%,rgba(3,7,18,0.92)_50%,rgba(3,7,18,0.66)_82%,rgba(3,7,18,0.42)_100%)]" />
              <div className="relative max-w-[58%]">
                <p className="text-[11px] font-extrabold uppercase tracking-widest text-brand-300">For suppliers</p>
                <h3 className="mt-1 text-xl font-extrabold leading-tight">Sell your products to thousands of CHAP customers</h3>
                <p className="mt-1.5 line-clamp-2 text-xs leading-relaxed text-ink-200 sm:text-[13px]">
                  We handle payments, marketing and customer service. You focus on fulfilling orders.
                </p>
                <span className="mt-2.5 inline-flex items-center gap-1 text-sm font-bold text-white">
                  Become a supplier <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
                </span>
              </div>
            </Link>
            <a
              href={waHref}
              target="_blank"
              rel="noopener noreferrer"
              className="group relative flex items-center gap-4 overflow-hidden rounded-2xl bg-gradient-to-r from-[#25D366] to-[#128C7E] p-6 text-white shadow-card transition hover:brightness-105"
            >
              <span className="pointer-events-none absolute -right-10 -top-12 h-40 w-40 rounded-full bg-white/10" />
              <span className="pointer-events-none absolute -bottom-16 right-14 h-40 w-40 rounded-full bg-white/10" />
              <span className="relative grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/20">
                <WhatsAppIcon className="h-7 w-7" />
              </span>
              <div className="relative">
                <h3 className="text-lg font-extrabold">Order on WhatsApp</h3>
                <p className="text-sm text-white/90">Need help choosing? Message our team on WhatsApp — we reply within minutes, 7 days a week.</p>
              </div>
            </a>
          </div>
        </div>
      </section>

      {/* Blog teaser */}
      {posts.length > 0 && (
        <section className="container-chap pb-10">
          <SectionHeader title="Smart shopping guides" subtitle="Tips, comparisons and buying advice for Kenya" href="/blog" linkLabel="All articles" />
          <div className="grid gap-4 sm:grid-cols-3">
            {posts.map((post) => (
              <Link
                key={post.id}
                href={`/blog/${post.slug}`}
                className="group overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-pop"
              >
                <div className="aspect-[16/9] overflow-hidden bg-ink-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={post.coverUrl ?? "/banners/blog-default.svg"}
                    alt={post.title}
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                  />
                </div>
                <div className="p-4">
                  <p className="text-[11px] font-bold uppercase tracking-wider text-brand-600">
                    CHAP Guide · {formatDate(post.publishedAt)}
                  </p>
                  <h3 className="mt-1.5 line-clamp-2 text-base font-extrabold leading-snug text-ink-900 group-hover:text-brand-600">
                    {post.title}
                  </h3>
                  <p className="mt-1.5 line-clamp-2 text-sm text-ink-500">{post.excerpt}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </>
  );
}

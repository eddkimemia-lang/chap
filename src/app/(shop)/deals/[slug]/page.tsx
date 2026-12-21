import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, Clock, Flame, Home, ChevronRight } from "lucide-react";
import { getCampaignBySlug } from "@/modules/catalog/queries";
import { ProductCard } from "@/components/shop/ProductCard";
import { Countdown } from "@/components/shop/Countdown";
import { EmptyState, Notice } from "@/components/ui/Misc";
import { breadcrumbJsonLd, defaultOgImage, itemListJsonLd } from "@/lib/seo";
import { formatDate } from "@/lib/utils";

type Props = { params: Promise<{ slug: string }> };

const TYPE_LABEL: Record<string, string> = {
  SUPER_DEALS: "CHAP Super Deals",
  FLASH_SALE: "Flash Sale",
  PAYDAY: "Payday Sale",
  SEASONAL: "Seasonal Offers",
  CLEARANCE: "Clearance",
  GENERAL: "Special Offer",
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const data = await getCampaignBySlug(slug).catch(() => null);
  if (!data) return { title: "Deal not found" };
  const { campaign } = data;
  const description = (
    campaign.subheading ??
    `${campaign.headline}. Shop limited-time deals at CHAP Super Deals — pay with M-Pesa, Lipa Mdogo Mdogo weekly installments or on delivery, with delivery across Kenya.`
  ).slice(0, 160);
  const image = campaign.bannerUrl ?? defaultOgImage();
  return {
    title: `${campaign.name} — ${campaign.headline}`.slice(0, 70),
    description,
    keywords: [campaign.name, "CHAP Super Deals", "Kenya deals", "flash sale Kenya", "Lipa Mdogo Mdogo", "pay on delivery"],
    alternates: { canonical: `/deals/${campaign.slug}` },
    openGraph: {
      type: "website",
      locale: "en_KE",
      siteName: "CHAP Super Deals",
      title: `${campaign.name} | CHAP Super Deals`,
      description,
      url: `/deals/${campaign.slug}`,
      images: [{ url: image, alt: campaign.name }],
    },
    twitter: { card: "summary_large_image", title: `${campaign.name} | CHAP Super Deals`, description, images: [image] },
  };
}

export default async function CampaignPage({ params }: Props) {
  const { slug } = await params;
  const data = await getCampaignBySlug(slug);
  if (!data) notFound();
  const { campaign, items, isLive } = data;
  const now = Date.now();
  const notStarted = campaign.startsAt.getTime() > now;
  const ended = campaign.endsAt.getTime() < now;

  const crumbs = [
    { name: "Home", url: "/" },
    { name: "Deals", url: "/deals" },
    { name: campaign.name, url: `/deals/${campaign.slug}` },
  ];

  const itemList = itemListJsonLd({
    name: `${campaign.name} — CHAP Super Deals`,
    url: `/deals/${campaign.slug}`,
    description: campaign.headline,
    items: items.slice(0, 20).map((p) => ({ name: p.name, url: `/product/${p.slug}` })),
  });

  return (
    <div className="pb-8">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd(crumbs)) }} />
      {items.length > 0 && <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList) }} />}

      {/* Photo hero: breadcrumb + campaign on the campaign's ad background */}
      <section className="relative overflow-hidden bg-ink-950 text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={campaign.bannerUrl ?? "/banners/hero-super-deals.jpg"}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[76%_center]"
        />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(3,7,18,0.95)_0%,rgba(3,7,18,0.85)_34%,rgba(3,7,18,0.42)_56%,rgba(3,7,18,0.06)_74%,rgba(3,7,18,0)_100%)] max-md:bg-[linear-gradient(0deg,rgba(3,7,18,0.95)_0%,rgba(3,7,18,0.82)_58%,rgba(3,7,18,0.45)_100%)]" />
        <div className="absolute inset-x-0 top-0 flex h-1.5">
          <span className="flex-1 bg-brand-500" />
          <span className="w-24 bg-sun-500" />
        </div>
        <div className="container-chap relative py-8 sm:py-12">
          <nav className="mb-6 flex flex-wrap items-center gap-1.5 text-xs text-ink-200" aria-label="Breadcrumb">
            <Link href="/" className="inline-flex items-center gap-1 hover:text-white">
              <Home className="h-3.5 w-3.5" /> Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-white/45" />
            <Link href="/deals" className="hover:text-white">
              Deals
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-white/45" />
            <span className="font-semibold text-white">{campaign.name}</span>
          </nav>

          <div className="flex flex-col gap-6 lg:flex-row lg:items-end lg:justify-between">
            <div className="max-w-2xl">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-600 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-white">
                <Flame className="h-3.5 w-3.5" /> {TYPE_LABEL[campaign.type] ?? campaign.name}
              </span>
              <h1 className="mt-3 text-3xl font-black leading-tight tracking-tight text-white sm:text-4xl lg:text-5xl">{campaign.name}</h1>
              <p className="mt-2 text-base font-semibold text-sun-300 sm:text-lg">{campaign.headline}</p>
              {campaign.subheading && <p className="mt-2 max-w-xl text-sm leading-relaxed text-ink-200 sm:text-base">{campaign.subheading}</p>}
              <p className="mt-3 inline-flex items-center gap-1.5 text-xs text-ink-300">
                <Clock className="h-3.5 w-3.5" />
                {isLive ? "Ends" : ended ? "Ended" : "Starts"} {formatDate(ended ? campaign.endsAt : notStarted ? campaign.startsAt : campaign.endsAt)}
                {" · "}
                {items.length} product{items.length === 1 ? "" : "s"}
              </p>
            </div>
            {isLive && campaign.showCountdown && (
              <div className="shrink-0">
                <p className="mb-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-300">Deals end in</p>
                <Countdown endsAt={campaign.endsAt.getTime()} onDark />
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="container-chap py-6 sm:py-8">
        {notStarted && (
          <Notice tone="info" title="This sale hasn't started yet" className="mb-5">
            Prices shown are the regular prices. The deal prices go live on {formatDate(campaign.startsAt)} — check back then or{" "}
            <Link href="/deals" className="font-bold underline">
              see what&apos;s live now
            </Link>
            .
          </Notice>
        )}
        {ended && (
          <Notice tone="warning" title="This campaign has ended" className="mb-5">
            The deal prices below are no longer active.{" "}
            <Link href="/deals" className="font-bold underline">
              See current Super Deals
            </Link>{" "}
            or{" "}
            <Link href="/products" className="font-bold underline">
              browse all products
            </Link>
            .
          </Notice>
        )}

        {items.length === 0 ? (
          <EmptyState
            icon={<Flame className="h-5 w-5" />}
            title="No products in this campaign yet"
            description="Products will appear here as soon as they are added. Check out other live deals in the meantime."
            action={
              <Link href="/deals" className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-brand-600 px-4 text-sm font-bold text-white hover:bg-brand-700">
                <ArrowLeft className="h-4 w-4" /> Back to all deals
              </Link>
            }
          />
        ) : (
          <>
            <div className="mb-4 flex items-end justify-between gap-4">
              <div>
                <h2 className="text-xl font-extrabold tracking-tight text-ink-900 sm:text-2xl">
                  {isLive ? "Deals in this sale" : "Products in this campaign"}
                </h2>
                <p className="mt-0.5 text-sm text-ink-500">{isLive ? "Prices are live now — while stocks last." : "Regular prices apply while the campaign is not live."}</p>
              </div>
              <Link href="/deals" className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">
                All deals <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4 xl:grid-cols-5">
              {items.map((p) => (
                <ProductCard key={p.id} product={p} />
              ))}
            </div>
          </>
        )}
      </section>
    </div>
  );
}

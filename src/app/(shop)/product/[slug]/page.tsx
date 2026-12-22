import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cookies, headers } from "next/headers";
import { after } from "next/server";
import {
  BadgeCheck,
  Check,
  ChevronRight,
  Home,
  PackageCheck,
  ShieldCheck,
  Tag,
  Truck,
  Undo2,
  Layers,
} from "lucide-react";
import { db } from "@/lib/db";
import { getClientIp, getSessionUser } from "@/lib/auth";
import { formatKES } from "@/lib/money";
import { conditionLabel } from "@/lib/status";
import { absoluteUrl, breadcrumbJsonLd, defaultOgImage, productJsonLd } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import { LIPA_MIN_ORDER_CENTS } from "@/modules/installments/plans";
import { isLipaEligibleCategory } from "@/modules/installments/eligibility";
import { getProductDetail, recordProductView } from "@/modules/catalog/queries";
import { recordReferralClick } from "@/modules/resellers/service";
import { firstParam, type RawSearchParams } from "@/modules/catalog/params";
import { ProductGallery } from "@/components/shop/ProductGallery";
import { ProductPurchasePanel } from "@/components/shop/ProductPurchasePanel";
import { ProductReviews } from "@/components/shop/ProductReviews";
import { FrequentlyBoughtTogether } from "@/components/shop/FrequentlyBoughtTogether";
import { ProductCard } from "@/components/shop/ProductCard";
import { AddBundleToCartButton } from "@/components/shop/AddBundleToCartButton";
import { RecentlyViewed, RecentlyViewedTracker } from "@/components/shop/RecentlyViewed";
import { Stars } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { PhotoBackdrop } from "@/components/shop/PhotoBackdrop";

type Props = {
  params: Promise<{ slug: string }>;
  searchParams: Promise<RawSearchParams>;
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const detail = await getProductDetail(slug).catch(() => null);
  if (!detail) return { title: "Product not found" };
  const { product, card } = detail;
  const cleanDesc = product.description.replace(/\s+/g, " ").trim();
  const lipaEligible = isLipaEligibleCategory(product.category);
  const description =
    `${product.name} at ${formatKES(card.priceCents)} in Kenya. Pay with M-Pesa${lipaEligible ? ", Lipa Mdogo Mdogo (30% deposit + weekly installments)" : ""} or on delivery. ${cleanDesc}`.slice(0, 158);
  const images = product.images.slice(0, 3).map((i) => ({ url: absoluteUrl(i.url), alt: i.alt ?? product.name }));
  if (images.length === 0) images.push({ url: defaultOgImage(), alt: product.name });
  const title = `${product.name} — ${formatKES(card.priceCents)}`;
  const ogTitle = `${product.name} — ${formatKES(card.priceCents)} | CHAP Super Deals`;
  const brandKeywords = [product.brand?.name, product.category.name].filter(Boolean) as string[];
  return {
    title,
    description,
    keywords: [
      ...brandKeywords,
      product.name,
      "buy online Kenya",
      "M-Pesa",
      ...(lipaEligible ? ["Lipa Mdogo Mdogo"] : []),
      "pay on delivery",
      "CHAP Super Deals",
    ],
    alternates: { canonical: `/product/${product.slug}` },
    openGraph: {
      type: "website",
      locale: "en_KE",
      siteName: "CHAP Super Deals",
      title: ogTitle,
      description,
      url: `/product/${product.slug}`,
      images,
    },
    twitter: { card: "summary_large_image", title: ogTitle, description, images: images.map((i) => i.url) },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 },
    },
  };
}

export default async function ProductPage({ params, searchParams }: Props) {
  const [{ slug }, sp] = await Promise.all([params, searchParams]);
  const [detail, user] = await Promise.all([getProductDetail(slug), getSessionUser()]);
  if (!detail) notFound();

  const { product, card, deal, reviews, ratingBreakdown, bundles, fbt, related } = detail;
  const lipaEligible = isLipaEligibleCategory(product.category);

  const [wishlisted, h, settings, cookieStore] = await Promise.all([
    user
      ? db.wishlistItem
          .findUnique({ where: { userId_productId: { userId: user.id, productId: product.id } }, select: { id: true } })
          .then((r) => !!r)
      : Promise.resolve(false),
    headers(),
    getSettings(),
    cookies(),
  ]);

  // Best-effort view tracking + referral click tracking run after the response is sent,
  // so these writes never delay product page TTFB.
  const visitorId = cookieStore.get("chap_vid")?.value;
  after(() => recordProductView(product.id, user?.id ?? null, visitorId));
  const ref = firstParam(sp.ref);
  if (ref) {
    const ip = getClientIp(h);
    const userAgent = h.get("user-agent");
    after(() =>
      recordReferralClick(ref, {
        productId: product.id,
        path: `/product/${slug}`,
        ip,
        userAgent,
      }).catch(() => false),
    );
  }

  const crumbs = [
    { name: "Home", url: "/" },
    ...(product.category.parent ? [{ name: product.category.parent.name, url: `/category/${product.category.parent.slug}` }] : []),
    { name: product.category.name, url: `/category/${product.category.slug}` },
    { name: product.name, url: `/product/${product.slug}` },
  ];

  const jsonLd = productJsonLd({
    name: product.name,
    description: product.description.slice(0, 400),
    image: product.images.length > 0 ? product.images.map((i) => absoluteUrl(i.url)) : [absoluteUrl("/products/placeholder.svg")],
    sku: product.sku,
    brand: product.brand?.name ?? null,
    priceCents: card.priceCents,
    inStock: product.stock > 0 || product.variants.some((v) => v.stock > 0),
    ratingAvg: product.ratingAvg,
    ratingCount: product.reviewCount,
    url: absoluteUrl(`/product/${product.slug}`),
    condition: product.condition,
    category: product.category.name,
    returnDays: settings.returnWindowDays,
  });

  const descriptionParagraphs = product.description
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="container-chap py-5 pb-52 sm:py-7 lg:pb-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd(crumbs)) }} />
      <RecentlyViewedTracker productId={product.id} />

      {/* Breadcrumb ribbon — photo background from the product's category banner */}
      <div className="relative mb-4 overflow-hidden rounded-xl bg-ink-950 text-white">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={`/categories/real/banners/${product.category.slug}.jpg`}
          alt=""
          className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[82%_center]"
        />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(3,7,18,0.94)_0%,rgba(3,7,18,0.8)_42%,rgba(3,7,18,0.4)_70%,rgba(3,7,18,0.12)_100%)]" />
        <nav className="relative z-10 flex flex-wrap items-center gap-1.5 px-3.5 py-3 text-xs text-ink-200 sm:px-4" aria-label="Breadcrumb">
          <Link href="/" className="inline-flex items-center gap-1 hover:text-white">
            <Home className="h-3.5 w-3.5" /> Home
          </Link>
          {product.category.parent && (
            <>
              <ChevronRight className="h-3.5 w-3.5 text-white/45" />
              <Link href={`/category/${product.category.parent.slug}`} className="hover:text-white">
                {product.category.parent.name}
              </Link>
            </>
          )}
          <ChevronRight className="h-3.5 w-3.5 text-white/45" />
          <Link href={`/category/${product.category.slug}`} className="hover:text-white">
            {product.category.name}
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-white/45" />
          <span className="line-clamp-1 max-w-[220px] font-semibold text-white sm:max-w-none">{product.name}</span>
        </nav>
      </div>

      <div className="grid gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Gallery */}
        <div className="lg:col-span-5">
          <div className="top-below-header lg:sticky">
            <ProductGallery images={product.images} name={product.name} />
          </div>
        </div>

        {/* Info + purchase */}
        <div className="lg:col-span-7">
          <div className="flex flex-wrap items-center gap-2">
            {product.brand && (
              <Link
                href={`/products?brand=${encodeURIComponent(product.brand.slug)}`}
                className="text-xs font-extrabold uppercase tracking-wider text-brand-600 hover:underline"
              >
                {product.brand.name}
              </Link>
            )}
            {product.condition !== "NEW" && <Badge tone="warning">{conditionLabel[product.condition] ?? product.condition}</Badge>}
            {deal && (
              <Badge tone="brand">
                <Tag className="h-3 w-3" /> {deal.campaignName ?? "Super Deal"}
              </Badge>
            )}
            {product.supplierVerified && (
              <Badge tone="success">
                <BadgeCheck className="h-3 w-3" /> Verified supplier
              </Badge>
            )}
          </div>

          <h1 className="mt-2 text-2xl font-black leading-tight tracking-tight text-ink-900 sm:text-3xl">{product.name}</h1>

          <div className="mt-2.5 flex flex-wrap items-center gap-x-4 gap-y-1.5 text-sm">
            <a href="#reviews" className="inline-flex items-center gap-1.5 hover:underline">
              <Stars rating={product.ratingAvg} size={15} />
              <span className="font-bold text-ink-800">{product.reviewCount > 0 ? product.ratingAvg.toFixed(1) : "New"}</span>
              <span className="text-ink-500">({product.reviewCount} review{product.reviewCount === 1 ? "" : "s"})</span>
            </a>
            <span className="text-xs text-ink-400">SKU: {product.sku}</span>
            {product.supplierName ? (
              <span className="inline-flex items-center gap-1 text-xs text-ink-500">
                <PackageCheck className="h-3.5 w-3.5 text-emerald-600" /> Fulfilled by {product.supplierName}
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 text-xs text-ink-500">
                <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Sold &amp; shipped by CHAP
              </span>
            )}
          </div>

          {product.highlights.length > 0 && (
            <ul className="mt-4 grid gap-1.5 rounded-2xl bg-ink-50/70 p-4 text-sm text-ink-700 sm:grid-cols-2">
              {product.highlights.slice(0, 6).map((hl, i) => (
                <li key={i} className="flex items-start gap-2">
                  <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>{hl}</span>
                </li>
              ))}
            </ul>
          )}

          <div className="mt-5">
            <ProductPurchasePanel
              productId={product.id}
              slug={product.slug}
              name={product.name}
              productUrl={absoluteUrl(`/product/${product.slug}`)}
              whatsappNumber={settings.whatsappNumber}
              basePriceCents={card.basePriceCents}
              baseCompareAtCents={card.compareAtCents}
              dealPriceCents={deal ? deal.priceCents : null}
              dealEndsAt={deal ? deal.endsAt : null}
              stock={product.stock}
              variants={product.variants}
              isWishlisted={wishlisted}
              lipa={{
                enabled: settings.lipaMdogoEnabled,
                eligible: lipaEligible,
                depositPct: settings.lipaMdogoDepositPct,
                interestPct: settings.lipaMdogoInterestPct,
                maxCents: settings.lipaMdogoMaxCents,
                minCents: LIPA_MIN_ORDER_CENTS,
              }}
            />
          </div>
        </div>
      </div>

      {/* Details */}
      <div className="mt-10 grid gap-8 border-t border-ink-100 pt-8 lg:grid-cols-12">
        <section className="lg:col-span-7">
          <h2 className="text-xl font-extrabold tracking-tight text-ink-900 sm:text-2xl">Product details</h2>
          <div className="mt-3 space-y-3 text-sm leading-relaxed text-ink-600">
            {descriptionParagraphs.length > 0 ? (
              descriptionParagraphs.map((p, i) => <p key={i} className="whitespace-pre-line">{p}</p>)
            ) : (
              <p>No description available.</p>
            )}
          </div>

          {product.specs.length > 0 && (
            <div className="mt-6 overflow-hidden rounded-2xl border border-ink-100">
              <table className="w-full text-sm">
                <tbody>
                  {product.specs.map((s, i) => (
                    <tr key={i} className={i % 2 === 0 ? "bg-white" : "bg-ink-50/60"}>
                      <th className="w-2/5 border-b border-ink-100 px-4 py-2.5 text-left font-semibold text-ink-500">{s.label}</th>
                      <td className="border-b border-ink-100 px-4 py-2.5 text-ink-800">{s.value}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside className="space-y-4 lg:col-span-5">
          <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
            <h3 className="flex items-center gap-2 text-sm font-extrabold text-ink-900">
              <Truck className="h-4 w-4 text-brand-600" /> Delivery &amp; returns
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-ink-600">
              <li className="flex gap-2">
                <Truck className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
                <span>{product.deliveryEstimateText ?? "Delivery in 1–3 business days in Nairobi & major towns; 2–5 days upcountry. Fees calculated by county at checkout."}</span>
              </li>
              <li className="flex gap-2">
                <Undo2 className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
                <span>
                  Easy returns within the return window.{" "}
                  <Link href="/returns" className="font-semibold text-brand-600 hover:underline">
                    Read return policy
                  </Link>
                </span>
              </li>
              <li className="flex gap-2">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
                <span>
                  {product.warrantyMonths > 0
                    ? `${product.warrantyMonths}-month warranty${product.warrantyInfo ? ` — ${product.warrantyInfo}` : ""}`
                    : "Genuine product. Manufacturer warranty applies where stated."}
                </span>
              </li>
              <li className="flex gap-2">
                <PackageCheck className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
                <span>Pay securely with M-Pesa STK Push, or cash on delivery in approved zones.</span>
              </li>
            </ul>
          </div>
          <div className="relative overflow-hidden rounded-2xl bg-ink-950 p-5 text-white">
            <PhotoBackdrop image="/banners/card-reseller.jpg" variant="vertical" position="object-right" />
            <div className="relative">
            <p className="text-xs font-extrabold uppercase tracking-widest text-sun-400">Earn with CHAP</p>
            <p className="mt-1 text-sm font-bold">Share this product and earn commission on every sale.</p>
            <p className="mt-1 text-xs text-ink-300">Join the reseller programme free — commissions are paid via M-Pesa after delivery.</p>
            <Link href="/resellers" className="mt-3 inline-flex text-sm font-bold text-white underline underline-offset-4 hover:text-sun-400">
              Become a reseller →
            </Link>
            </div>
          </div>
        </aside>
      </div>

      {/* Frequently bought together */}
      {fbt.length > 0 && (
        <div className="mt-10">
          <FrequentlyBoughtTogether
            main={{
              id: product.id,
              name: product.name,
              slug: product.slug,
              image: card.image,
              priceCents: card.priceCents,
              compareAtCents: card.compareAtCents,
              hasVariants: card.hasVariants,
              stock: product.stock,
            }}
            addons={fbt.slice(0, 4).map((p) => ({
              id: p.id,
              name: p.name,
              slug: p.slug,
              image: p.image,
              priceCents: p.priceCents,
              compareAtCents: p.compareAtCents,
              hasVariants: p.hasVariants,
              stock: p.stock,
            }))}
          />
        </div>
      )}

      {/* Bundles */}
      {bundles.length > 0 && (
        <section className="mt-10 border-t border-ink-100 pt-8">
          <h2 className="flex items-center gap-2 text-xl font-extrabold tracking-tight text-ink-900 sm:text-2xl">
            <Layers className="h-5 w-5 text-brand-600" /> Bundle &amp; save
          </h2>
          <p className="mt-1 text-sm text-ink-500">Buy these products together as a bundle and save more.</p>
          <div className="mt-4 grid gap-4 lg:grid-cols-3">
            {bundles.map((b) => {
              const regularTotal = b.items.reduce((s, i) => s + i.card.priceCents * i.quantity, 0);
              const bundlePrice = b.fixedPriceCents ?? Math.round(regularTotal * (1 - b.discountPct / 100));
              const saving = Math.max(0, regularTotal - bundlePrice);
              return (
                <div key={b.id} className="flex flex-col rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-sm font-extrabold text-ink-900">{b.name}</h3>
                    {saving > 0 && <Badge tone="brand">Save {formatKES(saving)}</Badge>}
                  </div>
                  <ul className="mt-3 flex-1 space-y-2.5">
                    {b.items.map((it) => (
                      <li key={it.card.id} className="flex items-center gap-3">
                        <Link href={`/product/${it.card.slug}`} className="h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-ink-100 bg-ink-50">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={it.card.image} alt={it.card.name} loading="lazy" className="h-full w-full object-cover" />
                        </Link>
                        <div className="min-w-0 flex-1">
                          <Link href={`/product/${it.card.slug}`} className="line-clamp-1 text-xs font-semibold text-ink-800 hover:text-brand-600">
                            {it.card.name}
                          </Link>
                          <p className="text-[11px] text-ink-400">
                            {it.quantity} × {formatKES(it.card.priceCents)}
                          </p>
                        </div>
                      </li>
                    ))}
                  </ul>
                  <div className="mt-3 flex items-baseline gap-2 border-t border-ink-100 pt-3">
                    <span className="text-lg font-black text-ink-900">{formatKES(bundlePrice)}</span>
                    {saving > 0 && <span className="text-xs text-ink-400 line-through">{formatKES(regularTotal)}</span>}
                  </div>
                  <AddBundleToCartButton
                    className="mt-3"
                    items={b.items.map((it) => ({
                      productId: it.card.id,
                      quantity: it.quantity,
                      name: it.card.name,
                      hasVariants: it.card.hasVariants,
                    }))}
                  />
                </div>
              );
            })}
          </div>
        </section>
      )}

      {/* Reviews */}
      <div className="mt-10">
        <ProductReviews
          productId={product.id}
          slug={product.slug}
          reviews={reviews}
          breakdown={ratingBreakdown}
          ratingAvg={product.ratingAvg}
          reviewCount={product.reviewCount}
          isLoggedIn={!!user}
        />
      </div>

      {/* Related */}
      {related.length > 0 && (
        <div className="mt-10 border-t border-ink-100 pt-8">
          <h2 className="text-xl font-extrabold tracking-tight text-ink-900 sm:text-2xl">You may also like</h2>
          <div className="mt-4 grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 lg:grid-cols-4">
            {related.slice(0, 8).map((p) => (
              <ProductCard key={p.id} product={p} />
            ))}
          </div>
        </div>
      )}

      <RecentlyViewed excludeId={product.id} title="Recently viewed" />
    </div>
  );
}

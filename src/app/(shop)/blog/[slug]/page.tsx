import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ArrowLeft, ArrowRight, Clock, Flame, ShieldCheck, Tag, Truck, Zap } from "lucide-react";
import { db } from "@/lib/db";
import { countWords, readingMinutes } from "@/lib/rich-text";
import { formatDate } from "@/lib/utils";
import { absoluteUrl, breadcrumbJsonLd, defaultOgImage, siteUrl } from "@/lib/seo";
import { RichContent } from "@/components/shop/RichContent";
import { PhotoBackdrop } from "@/components/shop/PhotoBackdrop";
import { ShareButtons } from "@/components/shop/ShareButtons";
import { ContentSidebar } from "@/components/shop/ContentSidebar";
import { BlogDealsRibbon, BlogDealsShowcase } from "@/components/shop/BlogDeals";
import { NewsletterForm } from "@/components/shop/NewsletterForm";

type Props = { params: Promise<{ slug: string }> };

/** Cached per request so generateMetadata() and the page share one article query. */
const getPost = cache(async (slug: string) => {
  try {
    return await db.blogPost.findFirst({
      where: { slug, status: "published" },
      include: { author: { select: { name: true } } },
    });
  } catch {
    return null;
  }
});

function keywordList(seoKeywords: string | null, title: string): string[] {
  const parsed = (seoKeywords ?? "")
    .split(",")
    .map((k) => k.trim())
    .filter(Boolean)
    .slice(0, 12);
  return parsed.length ? parsed : [title, "CHAP Kenya", "Kenya shopping guide", "buying guide Kenya", "M-Pesa"];
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) return { title: "Article not found" };
  const title = post.seoTitle?.trim() || post.title;
  const description = (post.seoDescription?.trim() || post.excerpt).slice(0, 160);
  const image = post.coverUrl ? absoluteUrl(post.coverUrl) : defaultOgImage();
  const keywords = keywordList(post.seoKeywords, post.title);
  const url = `/blog/${post.slug}`;
  return {
    title,
    description,
    keywords,
    alternates: { canonical: url },
    robots: {
      index: true,
      follow: true,
      googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
    },
    authors: [{ name: post.author?.name ?? "CHAP Editorial", url: `${siteUrl()}/blog` }],
    openGraph: {
      type: "article",
      locale: "en_KE",
      siteName: "CHAP Super Deals",
      title,
      description,
      url,
      images: [{ url: image, alt: post.title }],
      publishedTime: (post.publishedAt ?? post.createdAt).toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      authors: [post.author?.name ?? "CHAP Editorial"],
      section: "Buying Guides",
      tags: keywords,
    },
    twitter: {
      card: "summary_large_image",
      title,
      description,
      images: [image],
    },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) notFound();

  const publishedAt = post.publishedAt ?? post.createdAt;
  const words = countWords(post.body);
  const minutes = readingMinutes(post.body);
  const keywords = keywordList(post.seoKeywords, post.title);
  const articleUrl = absoluteUrl(`/blog/${post.slug}`);
  const shareTitle = encodeURIComponent(`${post.title} — ${articleUrl}`);
  const base = siteUrl();
  const blogUrl = `${base}/blog`;
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "BlogPosting",
    "@id": `${articleUrl}#article`,
    headline: post.title,
    description: post.seoDescription?.trim() || post.excerpt,
    image: [post.coverUrl ? absoluteUrl(post.coverUrl) : absoluteUrl("/banners/blog-default.svg")],
    url: articleUrl,
    mainEntityOfPage: { "@type": "WebPage", "@id": articleUrl },
    datePublished: publishedAt.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    author: {
      "@type": "Person",
      name: post.author?.name ?? "CHAP Editorial",
      url: blogUrl,
      worksFor: { "@type": "Organization", "@id": `${base}/#organization`, name: "CHAP Kenya", url: base },
    },
    publisher: {
      "@type": "Organization",
      "@id": `${base}/#organization`,
      name: "CHAP Kenya",
      url: base,
      logo: { "@type": "ImageObject", url: absoluteUrl("/logo/fav.png"), width: 608, height: 608 },
    },
    isPartOf: { "@type": "Blog", "@id": `${blogUrl}#blog`, name: "CHAP Buying Guides & Super Deals", url: blogUrl },
    articleSection: "Buying Guides",
    keywords: keywords.join(", "),
    wordCount: words,
    timeRequired: `PT${minutes}M`,
    inLanguage: "en-KE",
    isAccessibleForFree: true,
    audience: { "@type": "PeopleAudience", geographicArea: { "@type": "Country", name: "Kenya" } },
    about: keywords.slice(0, 5).map((name) => ({ "@type": "Thing", name })),
    mentions: [
      { "@type": "Thing", name: "CHAP Super Deals", url: `${base}/deals` },
      { "@type": "Thing", name: "Lipa Mdogo Mdogo", url: `${base}/lipa-mdogo-mdogo` },
      { "@type": "Thing", name: "Pay on delivery", url: `${base}/pay-on-delivery` },
    ],
  };
  const crumbs = [
    { name: "Home", url: "/" },
    { name: "Blog", url: "/blog" },
    { name: post.title, url: `/blog/${post.slug}` },
  ];

  const ctaTitle = post.ctaTitle?.trim() || "Don't pay full price — grab today's deal";
  const ctaText =
    post.ctaText?.trim() ||
    "Shop genuine products at Super Deal prices on chap.co.ke. Pay with M-Pesa in seconds, spread it with Lipa Mdogo Mdogo on eligible electronics, or pay on delivery — delivered to all 47 counties.";
  const ctaLabel = post.ctaButtonLabel?.trim() || "Shop Super Deals";
  const ctaUrl = post.ctaUrl?.trim() || "/deals";
  const ctaIsInternal = ctaUrl.startsWith("/") || ctaUrl.startsWith("#");
  const ctaClass =
    "inline-flex h-11 items-center gap-2 rounded-xl bg-sun-500 px-5 text-sm font-extrabold text-white transition hover:bg-sun-600";

  return (
    <div className="pb-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd(crumbs)) }} />

      <div className="container-chap pt-6">
        {/* Breadcrumb ribbon — photo background from the article cover */}
        <div className="relative overflow-hidden rounded-xl bg-ink-950 text-white">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={post.coverUrl ?? "/banners/blog-default.svg"}
            alt=""
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[80%_center]"
          />
          <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(3,7,18,0.92)_0%,rgba(3,7,18,0.72)_45%,rgba(3,7,18,0.3)_75%,rgba(3,7,18,0.1)_100%)]" />
          <nav className="relative z-10 flex items-center gap-1.5 px-3.5 py-3 text-xs text-ink-200 sm:px-4" aria-label="Breadcrumb">
            <Link href="/" className="hover:text-white">
              Home
            </Link>
            <span className="text-white/45">/</span>
            <Link href="/blog" className="hover:text-white">
              Guides
            </Link>
            <span className="text-white/45">/</span>
            <span className="line-clamp-1 font-semibold text-white">{post.title}</span>
          </nav>
        </div>
      </div>

      <div className="container-chap mt-4 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8">
        <article className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-brand-600">CHAP Guide</p>
            {post.featured && (
              <span className="rounded-full bg-sun-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wider text-sun-700">
                Featured
              </span>
            )}
          </div>
          <h1 className="mt-2 text-3xl font-black leading-tight tracking-tight text-ink-900 sm:text-4xl">{post.title}</h1>
          <p className="mt-3 text-base leading-relaxed text-ink-500">{post.excerpt}</p>

          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-y border-ink-100 py-3 text-xs text-ink-500">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
              <span className="font-bold text-ink-800">{post.author?.name ?? "CHAP Editorial"}</span>
              <span>{formatDate(publishedAt)}</span>
              <span className="inline-flex items-center gap-1">
                <Clock className="h-3.5 w-3.5" /> {minutes} min read · {words} words
              </span>
            </div>
            <ShareButtons url={articleUrl} title={post.title} />
          </div>

          <BlogDealsRibbon />

          <div className="mt-6 overflow-hidden rounded-3xl border border-ink-100 bg-ink-50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={post.coverUrl ?? "/banners/blog-default.svg"} alt={post.title} className="aspect-[16/9] w-full object-cover" />
          </div>

          <div className="mt-8">
            <RichContent content={post.body} />
          </div>

          {keywords.length > 0 && (
            <div className="mt-8 flex flex-wrap items-center gap-1.5 border-t border-ink-100 pt-4">
              <span className="inline-flex items-center gap-1 text-[11px] font-extrabold uppercase tracking-wider text-ink-400">
                <Tag className="h-3.5 w-3.5" /> Topics
              </span>
              {keywords.slice(0, 8).map((keyword) => (
                <span key={keyword} className="rounded-full bg-ink-50 px-2.5 py-1 text-[11px] font-semibold text-ink-600">
                  {keyword}
                </span>
              ))}
            </div>
          )}

          <BlogDealsShowcase className="mt-8" limit={4} context="article" />

          {/* Marketing CTA — editable per article from the admin marketing fields */}
          <div className="relative mt-8 overflow-hidden rounded-3xl bg-ink-950 p-6 text-white sm:p-8">
            <PhotoBackdrop image="/banners/deals-header.jpg" variant="card" position="object-right" />
            <div className="relative">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-sun-400">Limited-time offer · chap.co.ke</p>
              <h2 className="mt-1.5 text-xl font-black tracking-tight sm:text-2xl">{ctaTitle}</h2>
              <p className="mt-1.5 max-w-xl text-sm leading-relaxed text-ink-200">{ctaText}</p>
              <div className="mt-4 flex flex-wrap gap-2">
                {ctaIsInternal ? (
                  <Link href={ctaUrl} className={ctaClass}>
                    {ctaLabel} <ArrowRight className="h-4 w-4" />
                  </Link>
                ) : (
                  <a href={ctaUrl} target="_blank" rel="noopener noreferrer" className={ctaClass}>
                    {ctaLabel} <ArrowRight className="h-4 w-4" />
                  </a>
                )}
                <Link
                  href="/products"
                  className="inline-flex h-11 items-center rounded-xl border border-white/20 px-5 text-sm font-bold text-white transition hover:bg-white/10"
                >
                  Browse all products
                </Link>
              </div>
              <p className="mt-3 flex flex-wrap items-center gap-x-4 gap-y-1 text-[11px] font-semibold text-ink-300">
                <span className="inline-flex items-center gap-1"><Zap className="h-3.5 w-3.5 text-sun-400" /> M-Pesa in seconds</span>
                <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> Genuine &amp; warranty-backed</span>
                <span className="inline-flex items-center gap-1"><Truck className="h-3.5 w-3.5 text-brand-300" /> Delivery to 47 counties</span>
              </p>
            </div>
          </div>

          {/* Lead capture for readers who finish the guide */}
          <div className="mt-6 grid gap-5 rounded-3xl border border-ink-100 bg-ink-50/70 p-5 sm:grid-cols-[minmax(0,1fr)_280px] sm:p-6">
            <div>
              <p className="inline-flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-brand-600">
                <Flame className="h-3.5 w-3.5 text-sun-500" /> Never pay full price again
              </p>
              <h2 className="mt-1 text-lg font-extrabold tracking-tight text-ink-900">Get new guides and Super Deals first</h2>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-500">
                Join smart Kenyan shoppers who get price drops, limited-time offers and honest buying tips before everyone else.
              </p>
            </div>
            <div>
              <NewsletterForm source={`blog-${post.slug}`} />
            </div>
          </div>

          <div className="mt-6 flex flex-wrap items-center justify-between gap-3">
            <Link href="/blog" className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 hover:text-brand-700">
              <ArrowLeft className="h-4 w-4" /> Back to all guides
            </Link>
            <a
              href={`https://wa.me/?text=${shareTitle}`}
              target="_blank"
              rel="noopener noreferrer"
              className="text-xs font-bold text-ink-500 underline underline-offset-2 hover:text-brand-600"
            >
              Share this guide on WhatsApp
            </a>
          </div>
        </article>

        <ContentSidebar currentPath={`/blog/${post.slug}`} currentSlug={post.slug} />
      </div>
    </div>
  );
}

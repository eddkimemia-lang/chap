import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Clock, Flame, Search, ShieldCheck, Truck, Zap } from "lucide-react";
import { db } from "@/lib/db";
import { absoluteUrl, breadcrumbJsonLd, siteUrl } from "@/lib/seo";
import { countWords, readingMinutes } from "@/lib/rich-text";
import { formatDate } from "@/lib/utils";
import { EmptyState } from "@/components/ui/Misc";
import { PhotoBackdrop } from "@/components/shop/PhotoBackdrop";
import { ContentSidebar } from "@/components/shop/ContentSidebar";
import { BlogDealsShowcase } from "@/components/shop/BlogDeals";

export const metadata: Metadata = {
  title: "Buying Guides, Product Reviews & Live Super Deals in Kenya | chap.co.ke",
  description:
    "Expert CHAP buying guides, product comparisons and money-saving tips for Kenyan shoppers — plus live Super Deals on phones, laptops, TVs, fridges and audio. Pay with M-Pesa, Lipa Mdogo Mdogo or on delivery via chap.co.ke.",
  keywords: [
    "CHAP buying guides",
    "buying guides Kenya",
    "best laptops Kenya",
    "best phones under 30000 Kenya",
    "smart TV buying guide Kenya",
    "Lipa Mdogo Mdogo guide",
    "Lipa Mdogo Mdogo electronics",
    "M-Pesa shopping Kenya",
    "CHAP Super Deals",
    "Kenya deals today",
    "chap.co.ke",
  ],
  alternates: { canonical: "/blog" },
  robots: {
    index: true,
    follow: true,
    googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 },
  },
  openGraph: {
    type: "website",
    locale: "en_KE",
    siteName: "CHAP Super Deals",
    title: "CHAP Buying Guides, Reviews & Live Super Deals in Kenya",
    description: "Expert buying guides, comparisons and money-saving tips — plus live Super Deals on chap.co.ke.",
    url: "/blog",
    images: [{ url: "/banners/page-blog.jpg", alt: "CHAP Kenya buying guides and Super Deals" }],
  },
  twitter: {
    card: "summary_large_image",
    title: "CHAP Buying Guides & Live Super Deals in Kenya | chap.co.ke",
    description: "Smart buying guides, honest comparisons and live Super Deals for Kenyan shoppers.",
    images: ["/banners/page-blog.jpg"],
  },
};

type Props = { searchParams: Promise<{ q?: string }> };

export default async function BlogPage({ searchParams }: Props) {
  const sp = await searchParams;
  const query = String(sp.q ?? "").trim().slice(0, 80);

  let posts: Awaited<ReturnType<typeof fetchPosts>> = [];
  try {
    posts = await fetchPosts(query);
  } catch {
    posts = [];
  }

  const [featured, ...rest] = posts;
  const blogUrl = absoluteUrl("/blog");
  const base = siteUrl();
  const blogJsonLd = {
    "@context": "https://schema.org",
    "@type": "Blog",
    "@id": `${blogUrl}#blog`,
    name: "CHAP Buying Guides & Super Deals",
    url: blogUrl,
    description:
      "Expert buying guides, product comparisons, money-saving tips and live Super Deals for Kenyan shoppers covering laptops, phones, TVs, fridges, audio, M-Pesa and Lipa Mdogo Mdogo.",
    inLanguage: "en-KE",
    publisher: {
      "@type": "Organization",
      "@id": `${base}/#organization`,
      name: "CHAP Kenya",
      url: base,
      logo: { "@type": "ImageObject", url: absoluteUrl("/logo/fav.png"), width: 608, height: 608 },
    },
    isPartOf: { "@type": "WebSite", "@id": `${base}/#website`, name: "CHAP Super Deals", url: base },
    audience: { "@type": "PeopleAudience", geographicArea: { "@type": "Country", name: "Kenya" } },
    about: ["Buying guides Kenya", "CHAP Super Deals", "Lipa Mdogo Mdogo", "M-Pesa shopping", "Smart shopping Kenya"],
    blogPost: posts.slice(0, 10).map((post) => {
      const url = absoluteUrl(`/blog/${post.slug}`);
      return {
        "@type": "BlogPosting",
        "@id": `${url}#article`,
        headline: post.title,
        description: post.seoDescription?.trim() || post.excerpt,
        url,
        mainEntityOfPage: url,
        datePublished: (post.publishedAt ?? post.createdAt).toISOString(),
        dateModified: post.updatedAt.toISOString(),
        image: post.coverUrl ? absoluteUrl(post.coverUrl) : absoluteUrl("/banners/blog-default.svg"),
        author: { "@type": "Person", name: post.author?.name ?? "CHAP Editorial", worksFor: { "@type": "Organization", name: "CHAP Kenya", url: base } },
        publisher: { "@type": "Organization", "@id": `${base}/#organization`, name: "CHAP Kenya", logo: { "@type": "ImageObject", url: absoluteUrl("/logo/fav.png") } },
        isPartOf: { "@id": `${blogUrl}#blog` },
        articleSection: "Buying Guides",
        keywords: post.seoKeywords ?? undefined,
        wordCount: countWords(post.body),
        timeRequired: `PT${readingMinutes(post.body)}M`,
        inLanguage: "en-KE",
        isAccessibleForFree: true,
      };
    }),
  };
  const blogCrumbs = [
    { name: "Home", url: "/" },
    { name: "Blog & Buying Guides", url: "/blog" },
  ];

  return (
    <div className="pb-10">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(blogJsonLd) }} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbJsonLd(blogCrumbs)) }} />
      <section className="relative overflow-hidden bg-ink-950">
        <PhotoBackdrop image="/banners/page-blog.jpg" variant="hero" />
        <div className="container-chap relative py-10 sm:py-14">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-sun-300">
            <BookOpen className="h-3.5 w-3.5" /> CHAP Guides · chap.co.ke
          </span>
          <h1 className="mt-3 max-w-2xl text-3xl font-black tracking-tight text-white sm:text-4xl">
            Smart shopping guides, honest reviews &amp; <span className="text-sun-400">live Super Deals</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-200">
            Expert advice on laptops, phones, TVs, appliances and payments — then shop the best live deals on chap.co.ke. Save big, pay small small.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2.5">
            <Link
              href="/deals"
              className="inline-flex h-11 items-center gap-2 rounded-xl bg-sun-500 px-5 text-sm font-extrabold text-white shadow-lg shadow-ink-950/30 transition hover:bg-sun-600"
            >
              <Flame className="h-4 w-4" /> Shop Super Deals
            </Link>
            <Link
              href="/products"
              className="inline-flex h-11 items-center gap-2 rounded-xl border border-white/20 px-5 text-sm font-bold text-white transition hover:bg-white/10"
            >
              Browse all products <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
          <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-[11px] font-semibold text-ink-300">
            <span className="inline-flex items-center gap-1"><Zap className="h-3.5 w-3.5 text-sun-400" /> M-Pesa in seconds</span>
            <span className="inline-flex items-center gap-1"><ShieldCheck className="h-3.5 w-3.5 text-emerald-400" /> Genuine products with warranty</span>
            <span className="inline-flex items-center gap-1"><Truck className="h-3.5 w-3.5 text-brand-300" /> Delivered to all 47 counties</span>
          </div>
        </div>
      </section>

      <section className="container-chap py-8">
        <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px] lg:gap-8">
          <div className="min-w-0">
            {query && (
              <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-brand-100 bg-brand-50 px-4 py-3 text-sm text-brand-900">
                <p className="min-w-0">
                  Search results for <strong className="break-words">“{query}”</strong>{" "}
                  <span className="text-xs font-semibold text-brand-700">
                    · {posts.length} guide{posts.length === 1 ? "" : "s"}
                  </span>
                </p>
                <Link href="/blog" className="text-xs font-extrabold text-brand-700 hover:underline">
                  Clear search
                </Link>
              </div>
            )}

            {!query && <BlogDealsShowcase className="mb-6" limit={4} context="blog" />}

            {posts.length === 0 ? (
              query ? (
                <EmptyState
                  icon={<Search className="h-5 w-5" />}
                  title={`No guides match “${query}”`}
                  description="Try a broader keyword like laptops, phones, TVs, M-Pesa, Lipa Mdogo Mdogo or delivery."
                  action={
                    <Link href="/blog" className="inline-flex h-10 items-center rounded-xl bg-brand-600 px-4 text-sm font-bold text-white hover:bg-brand-700">
                      View all guides
                    </Link>
                  }
                />
              ) : (
                <EmptyState
                  icon={<BookOpen className="h-5 w-5" />}
                  title="No articles published yet"
                  description="Our team is working on fresh buying guides. Check back soon — in the meantime, explore the latest Super Deals."
                  action={
                    <Link href="/deals" className="inline-flex h-10 items-center rounded-xl bg-brand-600 px-4 text-sm font-bold text-white hover:bg-brand-700">
                      Shop Super Deals
                    </Link>
                  }
                />
              )
            ) : (
              <>
                {featured && (
                  <Link
                    href={`/blog/${featured.slug}`}
                    className="group grid overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-pop lg:grid-cols-2"
                  >
                    <div className="relative aspect-[16/10] overflow-hidden bg-ink-50 lg:aspect-auto lg:min-h-[320px]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        src={featured.coverUrl ?? "/banners/blog-default.svg"}
                        alt={featured.title}
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                      <span className="absolute left-4 top-4 rounded-full bg-sun-500 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-wider text-white">
                        {query ? "Top result" : "Featured guide"}
                      </span>
                    </div>
                    <div className="flex flex-col justify-center p-6 sm:p-8">
                      <p className="text-[11px] font-extrabold uppercase tracking-widest text-brand-600">CHAP Guide</p>
                      <h2 className="mt-2 text-2xl font-black leading-tight tracking-tight text-ink-900 group-hover:text-brand-600 sm:text-3xl">
                        {featured.title}
                      </h2>
                      <p className="mt-3 line-clamp-3 text-sm leading-relaxed text-ink-500">{featured.excerpt}</p>
                      <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-ink-400">
                        <span>{featured.publishedAt ? formatDate(featured.publishedAt) : formatDate(featured.createdAt)}</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" /> {readingMinutes(featured.body)} min read
                        </span>
                        {featured.author && <span>By {featured.author.name}</span>}
                      </div>
                      <span className="mt-5 inline-flex items-center gap-1.5 text-sm font-extrabold text-brand-600">
                        Read the guide <ArrowRight className="h-4 w-4 transition group-hover:translate-x-0.5" />
                      </span>
                    </div>
                  </Link>
                )}

                {rest.length > 0 && (
                  <div className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
                    {rest.map((post) => (
                      <Link
                        key={post.id}
                        href={`/blog/${post.slug}`}
                        className="group flex flex-col overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-pop"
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
                        <div className="flex flex-1 flex-col p-5">
                          <p className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-widest text-brand-600">
                            CHAP Guide
                            {post.featured && (
                              <span className="rounded-full bg-sun-50 px-1.5 py-0.5 text-[9px] font-extrabold text-sun-700">Featured</span>
                            )}
                          </p>
                          <h3 className="mt-1.5 line-clamp-2 text-base font-extrabold leading-snug text-ink-900 group-hover:text-brand-600">
                            {post.title}
                          </h3>
                          <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-ink-500">{post.excerpt}</p>
                          <div className="mt-4 flex items-center justify-between gap-2 text-xs text-ink-400">
                            <span>{post.publishedAt ? formatDate(post.publishedAt) : formatDate(post.createdAt)}</span>
                            <span className="inline-flex shrink-0 items-center gap-1">
                              <Clock className="h-3.5 w-3.5" /> {readingMinutes(post.body)} min read
                            </span>
                          </div>
                        </div>
                      </Link>
                    ))}
                  </div>
                )}
              </>
            )}
          </div>

          <ContentSidebar currentPath="/blog" showSearch searchQuery={query} />
        </div>
      </section>
    </div>
  );
}

function fetchPosts(query: string) {
  return db.blogPost.findMany({
    where: {
      status: "published",
      ...(query
        ? {
            OR: [
              { title: { contains: query, mode: "insensitive" as const } },
              { excerpt: { contains: query, mode: "insensitive" as const } },
              { body: { contains: query, mode: "insensitive" as const } },
              { seoKeywords: { contains: query, mode: "insensitive" as const } },
            ],
          }
        : {}),
    },
    orderBy: [{ featured: "desc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
    take: 30,
    include: { author: { select: { name: true } } },
  });
}

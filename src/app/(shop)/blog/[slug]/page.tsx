import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import { ArrowLeft, ArrowRight, Clock, Share2 } from "lucide-react";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { absoluteUrl, breadcrumbJsonLd, defaultOgImage, siteUrl } from "@/lib/seo";
import { SimpleMarkdown } from "@/components/shop/SimpleMarkdown";
import { PhotoBackdrop } from "@/components/shop/PhotoBackdrop";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";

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

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) return { title: "Article not found" };
  const description = (post.seoDescription ?? post.excerpt).slice(0, 160);
  const image = post.coverUrl ? absoluteUrl(post.coverUrl) : defaultOgImage();
  return {
    title: post.seoTitle ?? post.title,
    description,
    keywords: [post.title, "CHAP Kenya", "Kenya shopping guide", "buying guide Kenya", "M-Pesa", "Lipa Mdogo Mdogo"],
    alternates: { canonical: `/blog/${post.slug}` },
    openGraph: {
      type: "article",
      locale: "en_KE",
      siteName: "CHAP Super Deals",
      title: post.seoTitle ?? post.title,
      description,
      url: `/blog/${post.slug}`,
      images: [{ url: image, alt: post.title }],
      publishedTime: (post.publishedAt ?? post.createdAt).toISOString(),
      modifiedTime: post.updatedAt.toISOString(),
      authors: [post.author?.name ?? "CHAP Editorial"],
    },
    twitter: { card: "summary_large_image", title: post.seoTitle ?? post.title, description, images: [image] },
  };
}

export default async function BlogPostPage({ params }: Props) {
  const { slug } = await params;
  const post = await getPost(slug);
  if (!post) notFound();

  let related: Awaited<ReturnType<typeof getRelated>> = [];
  try {
    related = await getRelated(post.slug);
  } catch {
    related = [];
  }

  const publishedAt = post.publishedAt ?? post.createdAt;
  const words = post.body.trim().split(/\s+/).length;
  const minutes = Math.max(1, Math.round(words / 200));
  const shareText = encodeURIComponent(`${post.title} — ${absoluteUrl(`/blog/${post.slug}`)}`);
  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: post.title,
    description: post.excerpt,
    image: [post.coverUrl ? absoluteUrl(post.coverUrl) : absoluteUrl("/banners/blog-default.svg")],
    datePublished: publishedAt.toISOString(),
    dateModified: post.updatedAt.toISOString(),
    author: { "@type": "Person", name: post.author?.name ?? "CHAP Editorial" },
    publisher: { "@type": "Organization", name: "CHAP Kenya", logo: { "@type": "ImageObject", url: absoluteUrl("/logo/fav.png") } },
    mainEntityOfPage: absoluteUrl(`/blog/${post.slug}`),
    isPartOf: { "@type": "Blog", name: "CHAP Buying Guides", url: `${siteUrl()}/blog` },
  };
  const crumbs = [
    { name: "Home", url: "/" },
    { name: "Blog", url: "/blog" },
    { name: post.title, url: `/blog/${post.slug}` },
  ];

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

      <article className="container-chap mt-4 max-w-3xl">
        <p className="text-[11px] font-extrabold uppercase tracking-widest text-brand-600">CHAP Guide</p>
        <h1 className="mt-2 text-3xl font-black leading-tight tracking-tight text-ink-900 sm:text-4xl">{post.title}</h1>
        <p className="mt-3 text-base leading-relaxed text-ink-500">{post.excerpt}</p>
        <div className="mt-4 flex flex-wrap items-center justify-between gap-3 border-y border-ink-100 py-3 text-xs text-ink-500">
          <div className="flex flex-wrap items-center gap-x-4 gap-y-1">
            <span className="font-bold text-ink-800">{post.author?.name ?? "CHAP Editorial"}</span>
            <span>{formatDate(publishedAt)}</span>
            <span className="inline-flex items-center gap-1">
              <Clock className="h-3.5 w-3.5" /> {minutes} min read
            </span>
          </div>
          <div className="flex items-center gap-2">
            <Share2 className="h-3.5 w-3.5 text-ink-400" />
            <a
              href={`https://wa.me/?text=${shareText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-bold text-emerald-700 hover:bg-emerald-100"
            >
              <WhatsAppIcon className="h-3.5 w-3.5" /> WhatsApp
            </a>
            <a
              href={`https://twitter.com/intent/tweet?text=${shareText}`}
              target="_blank"
              rel="noopener noreferrer"
              className="rounded-lg bg-ink-50 px-2.5 py-1 font-bold text-ink-700 hover:bg-ink-100"
            >
              X
            </a>
          </div>
        </div>

        <div className="mt-6 overflow-hidden rounded-3xl border border-ink-100 bg-ink-50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={post.coverUrl ?? "/banners/blog-default.svg"} alt={post.title} className="aspect-[16/9] w-full object-cover" />
        </div>

        <div className="mt-8">
          <SimpleMarkdown content={post.body} />
        </div>

        <div className="relative mt-10 overflow-hidden rounded-3xl bg-ink-950 p-6 text-white sm:p-8">
          <PhotoBackdrop image="/banners/deals-header.jpg" variant="card" position="object-right" />
          <div className="relative">
          <h2 className="text-xl font-black tracking-tight">Ready to shop smart?</h2>
          <p className="mt-1.5 text-sm text-ink-200">Explore live Super Deals and genuine products delivered across all 47 counties.</p>
          <div className="mt-4 flex flex-wrap gap-2">
            <Link href="/deals" className="inline-flex h-11 items-center gap-2 rounded-xl bg-sun-500 px-5 text-sm font-extrabold text-white hover:bg-sun-600">
              Shop Super Deals <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/products" className="inline-flex h-11 items-center rounded-xl border border-white/20 px-5 text-sm font-bold text-white hover:bg-white/10">
              Browse all products
            </Link>
          </div>
          </div>
        </div>

        <div className="mt-6">
          <Link href="/blog" className="inline-flex items-center gap-1.5 text-sm font-bold text-brand-600 hover:text-brand-700">
            <ArrowLeft className="h-4 w-4" /> Back to all guides
          </Link>
        </div>
      </article>

      {related.length > 0 && (
        <section className="container-chap mt-12">
          <h2 className="text-xl font-extrabold tracking-tight text-ink-900">More guides</h2>
          <div className="mt-4 grid gap-4 sm:grid-cols-3">
            {related.map((r) => (
              <Link
                key={r.id}
                href={`/blog/${r.slug}`}
                className="group overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card transition hover:-translate-y-0.5 hover:shadow-pop"
              >
                <div className="aspect-[16/9] overflow-hidden bg-ink-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={r.coverUrl ?? "/banners/blog-default.svg"} alt={r.title} className="h-full w-full object-cover transition duration-500 group-hover:scale-105" />
                </div>
                <div className="p-4">
                  <h3 className="line-clamp-2 text-sm font-extrabold leading-snug text-ink-900 group-hover:text-brand-600">{r.title}</h3>
                  <p className="mt-1.5 line-clamp-2 text-xs text-ink-500">{r.excerpt}</p>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}

function getRelated(slug: string) {
  return db.blogPost.findMany({
    where: { status: "published", slug: { not: slug } },
    orderBy: [{ publishedAt: "desc" }],
    take: 3,
    select: { id: true, slug: true, title: true, excerpt: true, coverUrl: true },
  });
}

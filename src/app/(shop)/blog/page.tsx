import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BookOpen, Clock } from "lucide-react";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { EmptyState } from "@/components/ui/Misc";
import { PhotoBackdrop } from "@/components/shop/PhotoBackdrop";

export const metadata: Metadata = {
  title: "Buying Guides & Smart Shopping Tips in Kenya",
  description:
    "Expert buying guides, product comparisons and money-saving tips from CHAP — laptops, smartphones, appliances, fashion and more for Kenyan shoppers.",
  alternates: { canonical: "/blog" },
};

function readingTime(body: string): number {
  const words = body.trim().split(/\s+/).length;
  return Math.max(1, Math.round(words / 200));
}

export default async function BlogPage() {
  let posts: Awaited<ReturnType<typeof fetchPosts>> = [];
  try {
    posts = await fetchPosts();
  } catch {
    posts = [];
  }

  const [featured, ...rest] = posts;

  return (
    <div className="pb-10">
      <section className="relative overflow-hidden bg-ink-950">
        <PhotoBackdrop image="/banners/page-blog.jpg" variant="hero" />
        <div className="container-chap relative py-10 sm:py-14">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-sun-300">
            <BookOpen className="h-3.5 w-3.5" /> CHAP Guides
          </span>
          <h1 className="mt-3 max-w-2xl text-3xl font-black tracking-tight text-white sm:text-4xl">
            Smart shopping guides &amp; <span className="text-sun-400">buying tips</span>
          </h1>
          <p className="mt-3 max-w-xl text-sm leading-relaxed text-ink-200">
            Honest advice, product comparisons and money-saving tips to help you shop smart in Kenya.
          </p>
        </div>
      </section>

      <section className="container-chap py-8">
        {posts.length === 0 ? (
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
                    Featured guide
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
                      <Clock className="h-3.5 w-3.5" /> {readingTime(featured.body)} min read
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
              <div className="mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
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
                        className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
                      />
                    </div>
                    <div className="flex flex-1 flex-col p-5">
                      <p className="text-[10px] font-extrabold uppercase tracking-widest text-brand-600">CHAP Guide</p>
                      <h3 className="mt-1.5 line-clamp-2 text-base font-extrabold leading-snug text-ink-900 group-hover:text-brand-600">{post.title}</h3>
                      <p className="mt-2 line-clamp-2 flex-1 text-sm leading-relaxed text-ink-500">{post.excerpt}</p>
                      <div className="mt-4 flex items-center justify-between text-xs text-ink-400">
                        <span>{post.publishedAt ? formatDate(post.publishedAt) : formatDate(post.createdAt)}</span>
                        <span className="inline-flex items-center gap-1">
                          <Clock className="h-3.5 w-3.5" /> {readingTime(post.body)} min
                        </span>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </>
        )}
      </section>
    </div>
  );
}

function fetchPosts() {
  return db.blogPost.findMany({
    where: { status: "published" },
    orderBy: [{ publishedAt: "desc" }, { createdAt: "desc" }],
    take: 30,
    include: { author: { select: { name: true } } },
  });
}

import type { MetadataRoute } from "next";
import { db } from "@/lib/db";
import { siteUrl } from "@/lib/seo";

export const dynamic = "force-dynamic";

const STATIC_PATHS: { path: string; priority: number; changeFrequency: "daily" | "weekly" | "monthly" }[] = [
  { path: "/", priority: 1, changeFrequency: "daily" },
  { path: "/products", priority: 0.9, changeFrequency: "daily" },
  { path: "/deals", priority: 0.95, changeFrequency: "daily" },
  { path: "/lipa-mdogo-mdogo", priority: 0.9, changeFrequency: "weekly" },
  { path: "/pay-on-delivery", priority: 0.8, changeFrequency: "monthly" },
  { path: "/category/electronics", priority: 0.8, changeFrequency: "daily" },
  { path: "/category/laptops-computers", priority: 0.8, changeFrequency: "daily" },
  { path: "/category/phones-tablets", priority: 0.8, changeFrequency: "daily" },
  { path: "/category/home-appliances", priority: 0.8, changeFrequency: "daily" },
  { path: "/category/sneakers-footwear", priority: 0.8, changeFrequency: "daily" },
  { path: "/suppliers", priority: 0.6, changeFrequency: "monthly" },
  { path: "/resellers", priority: 0.6, changeFrequency: "monthly" },
  { path: "/b2b", priority: 0.6, changeFrequency: "monthly" },
  { path: "/blog", priority: 0.8, changeFrequency: "weekly" },
  { path: "/faq", priority: 0.5, changeFrequency: "monthly" },
  { path: "/shipping", priority: 0.5, changeFrequency: "monthly" },
  { path: "/returns", priority: 0.5, changeFrequency: "monthly" },
  { path: "/privacy", priority: 0.4, changeFrequency: "monthly" },
  { path: "/terms", priority: 0.4, changeFrequency: "monthly" },
  { path: "/about", priority: 0.5, changeFrequency: "monthly" },
];

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  const base = siteUrl();
  const entries: MetadataRoute.Sitemap = STATIC_PATHS.map((s) => ({
    url: `${base}${s.path === "/" ? "" : s.path}`,
    lastModified: new Date(),
    changeFrequency: s.changeFrequency,
    priority: s.priority,
  }));

  try {
    const [products, categories, campaigns, posts, pages] = await Promise.all([
      db.product.findMany({ where: { status: "ACTIVE" }, select: { slug: true, updatedAt: true }, orderBy: { updatedAt: "desc" }, take: 5000 }),
      db.category.findMany({ where: { active: true }, select: { slug: true } }),
      db.campaign.findMany({ where: { active: true, endsAt: { gte: new Date() } }, select: { slug: true, createdAt: true } }),
      db.blogPost.findMany({ where: { status: "published" }, select: { slug: true, updatedAt: true }, orderBy: { publishedAt: "desc" }, take: 500 }),
      db.contentPage.findMany({ select: { slug: true, updatedAt: true } }),
    ]);

    const seen = new Set(entries.map((e) => e.url));
    const add = (path: string, lastModified: Date, changeFrequency: "daily" | "weekly" | "monthly", priority: number) => {
      const url = `${base}${path}`;
      if (seen.has(url)) return;
      seen.add(url);
      entries.push({ url, lastModified, changeFrequency, priority });
    };

    for (const p of products) add(`/product/${p.slug}`, p.updatedAt, "daily", 0.8);
    for (const c of categories) add(`/category/${c.slug}`, new Date(), "daily", 0.7);
    for (const c of campaigns) add(`/deals/${c.slug}`, c.createdAt, "daily", 0.7);
    for (const p of posts) add(`/blog/${p.slug}`, p.updatedAt, "weekly", 0.7);
    for (const p of pages) add(`/l/${p.slug}`, p.updatedAt, "monthly", 0.5);
  } catch (err) {
    // Never fail sitemap generation because the database is unavailable — static routes are still published.
    console.error("[sitemap] dynamic entries skipped:", err instanceof Error ? err.message : err);
  }

  return entries;
}

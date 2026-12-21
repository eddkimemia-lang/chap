import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { ContentPageShell } from "@/components/shop/ContentPageShell";
import { defaultOgImage } from "@/lib/seo";

type Props = { params: Promise<{ slug: string }> };

function humanize(slug: string): string {
  return slug.replace(/-/g, " ").replace(/\b\w/g, (c) => c.toUpperCase());
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  if (!/^[a-z0-9-]+$/.test(slug)) return { title: "Page not found" };
  const page = await db.contentPage
    .findUnique({ where: { slug }, select: { title: true, seoTitle: true, seoDescription: true, body: true } })
    .catch(() => null);
  const title = page?.seoTitle?.trim() || page?.title || humanize(slug);
  const description =
    page?.seoDescription?.trim() ||
    (page?.body ? page.body.replace(/[#*_>`\-]+/g, " ").replace(/\s+/g, " ").trim().slice(0, 158) : `Shop ${title} at CHAP Super Deals Kenya — pay with M-Pesa, Lipa Mdogo Mdogo weekly installments or on delivery.`);
  return {
    title,
    description,
    keywords: [title, "CHAP Kenya", "buy online Kenya", "Lipa Mdogo Mdogo", "M-Pesa", "pay on delivery"],
    alternates: { canonical: `/l/${slug}` },
    openGraph: {
      type: "article",
      locale: "en_KE",
      siteName: "CHAP Super Deals",
      title: `${title} | CHAP Super Deals Kenya`,
      description,
      url: `/l/${slug}`,
      images: [{ url: defaultOgImage(), alt: title }],
    },
    twitter: { card: "summary_large_image", title, description, images: [defaultOgImage()] },
  };
}

export default async function LandingPage({ params }: Props) {
  const { slug } = await params;
  if (!/^[a-z0-9-]+$/.test(slug)) notFound();
  return <ContentPageShell slug={slug} allowFallback={false} />;
}

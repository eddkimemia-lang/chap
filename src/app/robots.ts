import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/seo";

const DISALLOW = [
  "/admin",
  "/admin/",
  "/supplier",
  "/supplier/",
  "/reseller",
  "/reseller/",
  "/account",
  "/account/",
  "/checkout",
  "/cart",
  "/track",
  "/login",
  "/register",
  "/forgot-password",
  "/reset-password",
  "/api/",
];

/** AI answer engines & LLM crawlers we explicitly welcome (same public rules as everyone else). */
const AI_CRAWLERS = [
  "GPTBot",
  "OAI-SearchBot",
  "ChatGPT-User",
  "ClaudeBot",
  "Claude-SearchBot",
  "Claude-User",
  "PerplexityBot",
  "Perplexity-User",
  "Google-Extended",
  "Applebot-Extended",
  "meta-externalagent",
  "cohere-ai",
  "CCBot",
];

export default function robots(): MetadataRoute.Robots {
  const base = siteUrl();
  return {
    rules: [
      { userAgent: "*", allow: "/", disallow: DISALLOW },
      ...AI_CRAWLERS.map((userAgent) => ({ userAgent, allow: "/", disallow: DISALLOW })),
    ],
    sitemap: `${base}/sitemap.xml`,
    host: base,
  };
}

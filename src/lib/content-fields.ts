import type { SchemaField } from "@/components/ui/SchemaForm";

export type BlogPostValues = {
  id?: string;
  title?: string;
  slug?: string;
  excerpt?: string;
  body?: string;
  coverUrl?: string | null;
  status?: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
  seoKeywords?: string | null;
  featured?: boolean;
  ctaTitle?: string | null;
  ctaText?: string | null;
  ctaButtonLabel?: string | null;
  ctaUrl?: string | null;
};

export function blogPostFields(post?: BlogPostValues): SchemaField[] {
  const p = post ?? {};
  const fields: SchemaField[] = [];
  if (p.id) fields.push({ name: "id", type: "hidden", defaultValue: p.id });
  fields.push(
    {
      name: "title",
      label: "Article title",
      type: "text",
      required: true,
      defaultValue: p.title ?? "",
      placeholder: "e.g. Best Laptops Under KES 70,000 in Kenya (2026 Buyer's Guide)",
      full: true,
    },
    {
      name: "slug",
      label: "URL slug",
      type: "text",
      defaultValue: p.slug ?? "",
      placeholder: "auto-generated from the title",
      hint: "Public URL is /blog/{slug}",
    },
    {
      name: "status",
      label: "Status",
      type: "select",
      defaultValue: p.status ?? "draft",
      options: [
        { value: "draft", label: "Draft (not public)" },
        { value: "published", label: "Published" },
      ],
    },
    {
      name: "coverUrl",
      label: "Featured image",
      type: "images",
      single: true,
      full: true,
      defaultValue: p.coverUrl ?? "",
      hint: "Upload a landscape (16:9) image or paste an image URL. Used on /blog, the article hero, share previews and sidebars.",
    },
    {
      name: "excerpt",
      label: "Excerpt / summary",
      type: "textarea",
      required: true,
      rows: 2,
      defaultValue: p.excerpt ?? "",
      placeholder: "1–2 sentences shown on the blog index, search results and social cards",
      hint: "At least 10 characters. Aim for 120–160 characters for the best search snippet.",
    },
    {
      name: "body",
      label: "Article body",
      type: "richtext",
      required: true,
      defaultValue: p.body ?? "",
      placeholder: "Start writing your buying guide…",
      hint: "Use the toolbar to format headings, bold/italic, lists, quotes and links. Published articles must be over 500 words. Paste text as plain text; links starting with / point to pages on CHAP.",
    },
    {
      name: "seoTitle",
      label: "SEO title",
      type: "text",
      defaultValue: p.seoTitle ?? "",
      placeholder: "Optional — defaults to the article title",
      hint: "Recommended 50–60 characters. Shown in Google results and browser tabs.",
    },
    {
      name: "seoDescription",
      label: "SEO meta description",
      type: "textarea",
      rows: 2,
      defaultValue: p.seoDescription ?? "",
      placeholder: "Optional — defaults to the excerpt",
      hint: "Recommended 120–160 characters. Appears below the title in search results.",
    },
    {
      name: "seoKeywords",
      label: "Focus keywords / tags",
      type: "text",
      full: true,
      defaultValue: p.seoKeywords ?? "",
      placeholder: "e.g. best laptops Kenya, buy laptop M-Pesa, Lipa Mdogo Mdogo",
      hint: "Comma-separated (up to 12). Used for meta keywords, article tags and structured data.",
    },
    {
      name: "featured",
      label: "Feature this guide",
      type: "checkbox",
      defaultValue: p.featured ?? false,
      hint: "Pin as the featured guide at the top of /blog. Featuring a guide un-features the previous one.",
    },
    {
      name: "ctaTitle",
      label: "Marketing CTA heading",
      type: "text",
      defaultValue: p.ctaTitle ?? "",
      placeholder: "e.g. Ready for a faster laptop?",
      hint: "Leave blank for the default Super Deals callout.",
    },
    {
      name: "ctaButtonLabel",
      label: "CTA button label",
      type: "text",
      defaultValue: p.ctaButtonLabel ?? "",
      placeholder: "Shop laptops",
    },
    {
      name: "ctaText",
      label: "Marketing CTA text",
      type: "textarea",
      rows: 2,
      full: true,
      defaultValue: p.ctaText ?? "",
      placeholder: "1–2 sentences inviting readers to shop",
    },
    {
      name: "ctaUrl",
      label: "CTA button URL",
      type: "text",
      full: true,
      defaultValue: p.ctaUrl ?? "",
      placeholder: "/category/laptops-computers",
      hint: "Internal path such as /deals or a full https:// link. When set, the article shows this marketing callout.",
    },
  );
  return fields;
}

export type FaqValues = {
  id?: string;
  question?: string;
  answer?: string;
  category?: string | null;
  sortOrder?: number;
  active?: boolean;
};

export function faqFields(faq?: FaqValues): SchemaField[] {
  const f = faq ?? {};
  const fields: SchemaField[] = [];
  if (f.id) fields.push({ name: "id", type: "hidden", defaultValue: f.id });
  fields.push(
    { name: "question", label: "Question", type: "text", required: true, defaultValue: f.question ?? "", placeholder: "e.g. How long does delivery take to Mombasa?", full: true },
    { name: "answer", label: "Answer", type: "textarea", required: true, rows: 4, defaultValue: f.answer ?? "", placeholder: "Clear, helpful answer the customer can act on" },
    { name: "category", label: "Category", type: "text", defaultValue: f.category ?? "", placeholder: "e.g. Delivery, Payments, Returns" },
    { name: "sortOrder", label: "Sort order", type: "number", step: 1, defaultValue: f.sortOrder ?? 0, hint: "Lower numbers show first" },
    { name: "active", label: "Visible on the FAQ page", type: "checkbox", defaultValue: f.active ?? true },
  );
  return fields;
}

export type ContentPageValues = {
  id?: string;
  title?: string;
  slug?: string;
  body?: string;
  seoTitle?: string | null;
  seoDescription?: string | null;
};

export function contentPageFields(page?: ContentPageValues): SchemaField[] {
  const p = page ?? {};
  const fields: SchemaField[] = [];
  if (p.id) fields.push({ name: "id", type: "hidden", defaultValue: p.id });
  fields.push(
    { name: "title", label: "Page title", type: "text", required: true, defaultValue: p.title ?? "", placeholder: "e.g. Delivery Information" },
    { name: "slug", label: "URL slug", type: "text", required: true, defaultValue: p.slug ?? "", placeholder: "e.g. shipping", hint: "Built-in routes: shipping, returns, privacy, terms, about" },
    {
      name: "body",
      label: "Page content",
      type: "richtext",
      required: true,
      defaultValue: p.body ?? "",
      placeholder: "Write the page content…",
      hint: "Use the toolbar for headings, lists, quotes, links and emphasis. Restored to a built-in fallback if deleted (for built-in slugs).",
    },
    { name: "seoTitle", label: "SEO title", type: "text", defaultValue: p.seoTitle ?? "" },
    { name: "seoDescription", label: "SEO description", type: "textarea", rows: 2, defaultValue: p.seoDescription ?? "" },
  );
  return fields;
}

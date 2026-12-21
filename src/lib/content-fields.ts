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
};

export function blogPostFields(post?: BlogPostValues): SchemaField[] {
  const p = post ?? {};
  const fields: SchemaField[] = [];
  if (p.id) fields.push({ name: "id", type: "hidden", defaultValue: p.id });
  fields.push(
    { name: "title", label: "Article title", type: "text", required: true, defaultValue: p.title ?? "", placeholder: "e.g. Best Laptops Under KES 60,000 in Kenya (2026 Buyer's Guide)", full: true },
    { name: "slug", label: "URL slug", type: "text", defaultValue: p.slug ?? "", placeholder: "auto-generated from the title", hint: "Public URL is /blog/{slug}" },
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
    { name: "coverUrl", label: "Cover image URL", type: "text", defaultValue: p.coverUrl ?? "", placeholder: "/blog/… or https://…" },
    { name: "excerpt", label: "Excerpt / summary", type: "textarea", required: true, rows: 2, defaultValue: p.excerpt ?? "", placeholder: "1–2 sentences shown on the blog index and search results", hint: "At least 10 characters" },
    {
      name: "body",
      label: "Article body",
      type: "textarea",
      required: true,
      rows: 14,
      defaultValue: p.body ?? "",
      hint: "Formatting: “## Heading” for section headings, “- item” or “1. item” for lists, “> quote” for callouts, **bold** and *italic*. Leave a blank line between paragraphs.",
    },
    { name: "seoTitle", label: "SEO title", type: "text", defaultValue: p.seoTitle ?? "", placeholder: "Optional — defaults to the article title" },
    { name: "seoDescription", label: "SEO description", type: "textarea", rows: 2, defaultValue: p.seoDescription ?? "", placeholder: "Optional — ~150 characters for Google results" },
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
      type: "textarea",
      required: true,
      rows: 14,
      defaultValue: p.body ?? "",
      hint: "Same formatting as blog posts: ## headings, - lists, > callouts, **bold**, blank line between paragraphs.",
    },
    { name: "seoTitle", label: "SEO title", type: "text", defaultValue: p.seoTitle ?? "" },
    { name: "seoDescription", label: "SEO description", type: "textarea", rows: 2, defaultValue: p.seoDescription ?? "" },
  );
  return fields;
}

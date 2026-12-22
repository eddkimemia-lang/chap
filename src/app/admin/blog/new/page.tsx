import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { saveBlogPostAction } from "@/app/actions/admin-marketing";
import { blogPostFields } from "@/lib/content-fields";
import { PageHeader, Notice } from "@/components/ui/Misc";
import { SchemaForm } from "@/components/ui/SchemaForm";

export const metadata = { title: "New article" };

export default async function AdminBlogNewPage() {
  await requireRole(STAFF_ROLES, "/admin/blog");
  return (
    <div className="space-y-5">
      <Link href="/admin/blog" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> All articles
      </Link>
      <PageHeader title="New article" description="Write a buying guide or deal announcement. Save as draft while you work, then switch to Published to make it live on /blog." />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_320px]">
        <section className="card p-5 sm:p-6">
          <SchemaForm action={saveBlogPostAction} fields={blogPostFields()} submitLabel="Save article" pendingText="Saving…" refreshOnSuccess={false} />
        </section>
        <aside className="space-y-4">
          <Notice tone="info" title="Writing for search & conversion">
            <ul className="mt-1 list-disc space-y-1 pl-4">
              <li>Target one clear search intent per article (e.g. “best phones under 20,000 in Kenya”).</li>
              <li>Use the exact phrase in the title, first paragraph and at least one “##” heading.</li>
              <li>Mention products by name and link to them with the full URL path, e.g. /product/… or /category/…</li>
              <li>Finish with a clear call to action: shop the category or browse today&apos;s deals.</li>
            </ul>
          </Notice>
          <Notice tone="info" title="Formatting">
            Simple Markdown-style: “## Heading”, “- list item”, “1. numbered item”, “&gt; callout”, **bold**, *italic*, and blank lines between paragraphs. It renders to clean
            styled HTML on the public blog.
          </Notice>
        </aside>
      </div>
    </div>
  );
}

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
      <PageHeader
        title="New article"
        description="Write an SEO-rich buying guide or deal announcement. Publishing requires a featured image and over 500 words — save as draft while you work."
      />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_320px]">
        <section className="card p-5 sm:p-6">
          <SchemaForm action={saveBlogPostAction} fields={blogPostFields()} submitLabel="Save article" pendingText="Saving…" refreshOnSuccess={false} />
        </section>
        <aside className="space-y-4">
          <Notice tone="info" title="Publish-ready checklist">
            <ul className="mt-1 list-disc space-y-1 pl-4">
              <li><strong>500+ words</strong> of genuinely helpful, original advice (1,000+ words performs even better).</li>
              <li><strong>Featured image</strong> uploaded (landscape 16:9 works best on cards and social previews).</li>
              <li><strong>Rich formatting:</strong> descriptive headings, short paragraphs, lists, quotes and links.</li>
              <li><strong>SEO:</strong> focus keywords, 50–60 character SEO title and 120–160 character meta description.</li>
              <li><strong>Marketing:</strong> set a CTA heading, text, button label and URL (e.g. a category or deal page).</li>
            </ul>
          </Notice>
          <Notice tone="info" title="Rich-text editor">
            Use the toolbar for headings, bold, italic, underline, lists, quotes, links and undo/redo. Paste is inserted as plain text so external styling and tracking code never
            enter the article. Link to CHAP pages with paths like <code className="rounded bg-white/60 px-1 text-[11px]">/deals</code> or{" "}
            <code className="rounded bg-white/60 px-1 text-[11px]">/category/laptops-computers</code>.
          </Notice>
          <Notice tone="info" title="Search & conversion">
            <ul className="mt-1 list-disc space-y-1 pl-4">
              <li>Target one clear search intent per article (e.g. “best phones under 30,000 in Kenya”).</li>
              <li>Use the phrase in the title, first paragraph and at least one H2 heading.</li>
              <li>Link to relevant categories or product pages so readers can buy next.</li>
              <li>Finish with a clear call to action: shop the category or browse today&apos;s deals.</li>
            </ul>
          </Notice>
        </aside>
      </div>
    </div>
  );
}

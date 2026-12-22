import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { countWords, readingMinutes } from "@/lib/rich-text";
import { saveBlogPostAction, deleteBlogPostAction } from "@/app/actions/admin-marketing";
import { blogPostFields } from "@/lib/content-fields";
import { PageHeader, Notice } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { SchemaForm } from "@/components/ui/SchemaForm";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Edit article" };

type Props = { params: Promise<{ id: string }> };

export default async function AdminBlogEditPage({ params }: Props) {
  await requireRole(STAFF_ROLES, "/admin/blog");
  const { id } = await params;
  const post = await db.blogPost.findUnique({ where: { id }, include: { author: { select: { name: true } } } });
  if (!post) notFound();
  const words = countWords(post.body);
  const wordsOk = words > 500;

  return (
    <div className="space-y-5">
      <Link href="/admin/blog" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> All articles
      </Link>
      <PageHeader
        title={post.title}
        description={`By ${post.author?.name ?? "—"} · created ${formatDate(post.createdAt)} · last updated ${formatDate(post.updatedAt, true)}`}
        actions={
          <>
            <Badge tone={post.status === "published" ? "success" : "warning"}>{post.status === "published" ? "Published" : "Draft"}</Badge>
            {post.status === "published" && (
              <Link href={`/blog/${post.slug}`} target="_blank" className={buttonClasses("outline", "sm")}>
                <ExternalLink className="h-3.5 w-3.5" /> View live article
              </Link>
            )}
          </>
        }
      />
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_320px]">
        <section className="card p-5 sm:p-6">
          <SchemaForm action={saveBlogPostAction} fields={blogPostFields(post)} submitLabel="Save article" pendingText="Saving…" refreshOnSuccess={false} />
        </section>
        <aside className="space-y-4">
          {post.publishedAt && <Notice tone="success" title="Published">First published {formatDate(post.publishedAt, true)}. Editing keeps this date.</Notice>}
          <Notice
            tone={wordsOk ? "success" : post.status === "published" ? "danger" : "warning"}
            title={`${words} words · ${readingMinutes(post.body)} min read`}
          >
            {wordsOk
              ? "This article meets the 500+ word standard for long-form guides."
              : post.status === "published"
                ? "Published articles must be edited to more than 500 words (and saved) right away."
                : "Published articles must be over 500 words. Keep saving as a draft while you expand the article."}
          </Notice>
          <Notice tone="info" title="Rich-text formatting">
            Toolbar: headings H2/H3, bold, italic, underline, strikethrough, bullet/numbered lists, quotes, links, clear formatting and undo/redo. Pasting inserts plain text. Use
            internal link paths like <code className="rounded bg-white/60 px-1 text-[11px]">/deals</code>.
          </Notice>
          <Notice tone="info" title="SEO & marketing">
            Add a focus-keyword list, SEO title, meta description and a custom CTA (heading, text, button label, URL) so the article ranks in search and converts readers into
            shoppers. Tick <strong>Feature this guide</strong> to pin it at the top of /blog.
          </Notice>
          <section className="card border-red-100 p-5">
            <h2 className="text-sm font-extrabold text-ink-900">Danger zone</h2>
            <p className="mt-1 text-[11px] text-ink-500">Deleting removes the article from the blog and search engines immediately.</p>
            <div className="mt-3">
              <ActionButton action={deleteBlogPostAction} payload={{ postId: post.id }} label="Delete article" variant="outline" size="sm" confirm={`Permanently delete "${post.title}"?`} />
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

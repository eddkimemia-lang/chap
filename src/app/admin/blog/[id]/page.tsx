import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils";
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
          <Notice tone="info" title="Formatting reminder">
            “## Heading”, “- list item”, “1. numbered item”, “&gt; callout”, **bold**, *italic*, blank lines between paragraphs.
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

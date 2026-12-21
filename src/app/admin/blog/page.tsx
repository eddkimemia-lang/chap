import Link from "next/link";
import { ExternalLink, FileText, PlusCircle } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, cn } from "@/lib/utils";
import { deleteBlogPostAction } from "@/app/actions/admin-marketing";
import { PageHeader, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Blog posts" };

type Props = { searchParams: Promise<{ status?: string }> };

export default async function AdminBlogPage({ searchParams }: Props) {
  await requireRole(STAFF_ROLES, "/admin/blog");
  const sp = await searchParams;
  const status = sp.status === "published" || sp.status === "draft" ? sp.status : "";

  const [posts, counts] = await Promise.all([
    db.blogPost.findMany({
      where: status ? { status } : {},
      orderBy: [{ updatedAt: "desc" }],
      take: 100,
      include: { author: { select: { name: true } } },
    }),
    db.blogPost.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const total = counts.reduce((s, c) => s + c._count._all, 0);
  const countFor = (s: string) => (s ? (counts.find((c) => c.status === s)?._count._all ?? 0) : total);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Blog & buying guides"
        description="SEO content that brings organic shoppers to CHAP: buying guides, comparisons, deal announcements and advice. Published posts appear on /blog."
        actions={
          <Link href="/admin/blog/new" className={buttonClasses("primary", "sm")}>
            <PlusCircle className="h-4 w-4" /> New article
          </Link>
        }
      />

      <div className="flex flex-wrap gap-1.5">
        {[
          { value: "", label: "All" },
          { value: "published", label: "Published" },
          { value: "draft", label: "Drafts" },
        ].map((t) => (
          <Link
            key={t.value || "all"}
            href={t.value ? `/admin/blog?status=${t.value}` : "/admin/blog"}
            className={cn("rounded-full px-3 py-1.5 text-xs font-bold transition", status === t.value ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}
          >
            {t.label} <span className={status === t.value ? "text-white/70" : "text-ink-400"}>{countFor(t.value)}</span>
          </Link>
        ))}
      </div>

      {posts.length === 0 ? (
        <EmptyState
          icon={<FileText className="h-5 w-5" />}
          title="No articles yet"
          description="Write buying guides like “Best laptops under KES 50,000 in Kenya” to attract organic search traffic and link them to products."
          action={
            <Link href="/admin/blog/new" className={buttonClasses("primary", "sm")}>
              <PlusCircle className="h-4 w-4" /> Write your first article
            </Link>
          }
        />
      ) : (
        <section className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[880px] text-sm">
              <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3">Article</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Author</th>
                  <th className="px-3 py-3">Published</th>
                  <th className="px-3 py-3">Updated</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {posts.map((p) => (
                  <tr key={p.id} className="hover:bg-ink-50/40">
                    <td className="px-5 py-3">
                      <Link href={`/admin/blog/${p.id}`} className="font-bold text-ink-900 hover:text-brand-600">
                        {p.title}
                      </Link>
                      <p className="line-clamp-1 text-xs text-ink-500">{p.excerpt}</p>
                      <p className="font-mono text-[10px] text-ink-400">/blog/{p.slug}</p>
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={p.status === "published" ? "success" : "warning"}>{p.status === "published" ? "Published" : "Draft"}</Badge>
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-600">{p.author?.name ?? "—"}</td>
                    <td className="px-3 py-3 text-xs text-ink-600">{p.publishedAt ? formatDate(p.publishedAt) : "—"}</td>
                    <td className="px-3 py-3 text-xs text-ink-600">{formatDate(p.updatedAt)}</td>
                    <td className="px-5 py-3">
                      <div className="flex flex-wrap justify-end gap-1.5">
                        <Link href={`/admin/blog/${p.id}`} className={buttonClasses("outline", "xs")}>
                          Edit
                        </Link>
                        {p.status === "published" && (
                          <Link href={`/blog/${p.slug}`} target="_blank" className={buttonClasses("ghost", "xs")}>
                            <ExternalLink className="h-3 w-3" /> View
                          </Link>
                        )}
                        <ActionButton action={deleteBlogPostAction} payload={{ postId: p.id }} label="Delete" variant="ghost" size="xs" confirm={`Delete "${p.title}" permanently?`} />
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

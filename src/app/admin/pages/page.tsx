import Link from "next/link";
import { Globe, Pencil, PlusCircle, X } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, cn } from "@/lib/utils";
import { deleteContentPageAction, saveContentPageAction } from "@/app/actions/admin-marketing";
import { contentPageFields } from "@/lib/content-fields";
import { PageHeader, Notice, EmptyState } from "@/components/ui/Misc";
import { buttonClasses } from "@/components/ui/Button";
import { SchemaForm } from "@/components/ui/SchemaForm";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Content pages" };

const BUILT_IN = ["shipping", "returns", "privacy", "terms", "about"];

type Props = { searchParams: Promise<{ edit?: string }> };

export default async function AdminPagesPage({ searchParams }: Props) {
  await requireRole(STAFF_ROLES, "/admin/pages");
  const sp = await searchParams;
  const editId = typeof sp.edit === "string" ? sp.edit : "";
  const pages = await db.contentPage.findMany({ orderBy: { slug: "asc" } });
  const editing = editId ? pages.find((p) => p.id === editId) : undefined;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Policy & content pages"
        description="Override the built-in shipping, returns, privacy, terms and about pages, or create additional SEO landing pages without developer help."
      />

      <Notice tone="info" title="How overrides work">
        The storefront looks up a page by slug in this table first. If none exists for a built-in page ({BUILT_IN.join(", ")}), the default policy copy is shown. Deleting an
        override restores the built-in fallback. Formatting supports “## Heading”, “- lists”, “&gt; callouts”, **bold** and *italic*.
      </Notice>

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <section className="card overflow-hidden">
          <div className="border-b border-ink-100 px-5 py-4">
            <h2 className="text-base font-extrabold text-ink-900">Custom pages ({pages.length})</h2>
            <p className="text-xs text-ink-500">Stored overrides and additional landing pages</p>
          </div>
          {pages.length === 0 ? (
            <div className="p-5">
              <EmptyState icon={<Globe className="h-5 w-5" />} title="No custom pages yet" description="Create an override for a built-in policy page or a brand-new landing page on the right." />
            </div>
          ) : (
            <ul className="divide-y divide-ink-100">
              {pages.map((p) => (
                <li key={p.id} className={cn("flex items-start justify-between gap-4 px-5 py-3.5", editing?.id === p.id && "bg-brand-50/50")}>
                  <div className="min-w-0">
                    <p className="text-sm font-bold text-ink-900">{p.title}</p>
                    <p className="text-xs text-ink-500">
                      <span className="font-mono">/{BUILT_IN.includes(p.slug) ? p.slug : `l/${p.slug}`}</span> · updated {formatDate(p.updatedAt, true)}
                    </p>
                    <p className="mt-1 line-clamp-2 text-xs text-ink-500">{p.body}</p>
                  </div>
                  <div className="flex shrink-0 flex-wrap justify-end gap-1.5">
                    <Link href={`/admin/pages?edit=${p.id}`} className={buttonClasses("outline", "xs")}>
                      <Pencil className="h-3 w-3" /> Edit
                    </Link>
                    <Link href={BUILT_IN.includes(p.slug) ? `/${p.slug}` : `/l/${p.slug}`} target="_blank" className={buttonClasses("ghost", "xs")}>
                      View
                    </Link>
                    <ActionButton action={deleteContentPageAction} payload={{ pageId: p.id }} label="Delete" variant="ghost" size="xs" confirm={`Delete "${p.title}"? Built-in pages fall back to default copy.`} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <aside className="card h-fit p-5">
          <div className="flex items-start justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              {editing ? <Pencil className="h-4 w-4 text-brand-600" /> : <PlusCircle className="h-4 w-4 text-brand-600" />}
              {editing ? `Edit: ${editing.title}` : "New / override page"}
            </h2>
            {editing && (
              <Link href="/admin/pages" className="inline-flex items-center gap-1 text-xs font-bold text-ink-500 hover:text-ink-800">
                <X className="h-3.5 w-3.5" /> Cancel
              </Link>
            )}
          </div>
          <p className="mb-4 mt-0.5 text-xs text-ink-500">
            Use a built-in slug (shipping, returns, privacy, terms, about) to override that page, or any new slug to create a landing page at /l/&#123;slug&#125;. Saving with an existing
            slug updates that page.
          </p>
          <SchemaForm key={editing?.id ?? "new"} action={saveContentPageAction} fields={contentPageFields(editing)} submitLabel={editing ? "Save page" : "Save page"} pendingText="Saving…" variant="primary" />
        </aside>
      </div>
    </div>
  );
}

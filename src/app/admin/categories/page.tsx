import Link from "next/link";
import { FolderTree, Package, Pencil, PlusCircle, X } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatNumber } from "@/lib/money";
import { cn } from "@/lib/utils";
import { deleteCategoryAction, saveCategoryAction } from "@/app/actions/admin-catalog";
import { PageHeader, StatCard, EmptyState, Notice } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { SchemaForm, type SchemaField } from "@/components/ui/SchemaForm";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Categories" };

type Props = { searchParams: Promise<{ edit?: string }> };

export default async function AdminCategoriesPage({ searchParams }: Props) {
  await requireRole(STAFF_ROLES, "/admin/categories");
  const sp = await searchParams;
  const editId = typeof sp.edit === "string" ? sp.edit : "";

  const [categories, editing] = await Promise.all([
    db.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: {
        parent: { select: { id: true, name: true } },
        _count: { select: { products: true, children: true } },
      },
    }),
    editId
      ? db.category.findUnique({
          where: { id: editId },
          include: { _count: { select: { products: true, children: true } } },
        })
      : Promise.resolve(null),
  ]);

  // Display top-level categories followed by their children, exactly as shoppers see the catalogue tree.
  const roots = categories.filter((c) => !c.parentId);
  const childIds = new Set<string>();
  const ordered: ((typeof categories)[number] & { depth: number })[] = [];
  for (const root of roots) {
    ordered.push({ ...root, depth: 0 });
    for (const child of categories.filter((c) => c.parentId === root.id)) {
      childIds.add(child.id);
      ordered.push({ ...child, depth: 1 });
    }
  }
  for (const orphan of categories.filter((c) => c.parentId && !childIds.has(c.id))) {
    ordered.push({ ...orphan, depth: 1 });
  }

  const topLevelCount = categories.filter((c) => !c.parentId).length;
  const activeCount = categories.filter((c) => c.active).length;
  const productLinks = categories.reduce((sum, c) => sum + c._count.products, 0);

  const parentOptions = roots
    .filter((c) => c.id !== editing?.id)
    .map((c) => ({ value: c.id, label: `${c.name}${c.active ? "" : " (inactive)"}` }));

  const parentLocked = !!editing && editing._count.children > 0;

  const fields: SchemaField[] = [
    ...(editing ? [{ name: "id", type: "hidden" as const, defaultValue: editing.id }] : []),
    { name: "name", label: "Category name", type: "text", required: true, defaultValue: editing?.name ?? "", placeholder: "e.g. Laptops & Computers", full: true },
    { name: "slug", label: "URL slug", type: "text", defaultValue: editing?.slug ?? "", placeholder: "auto-generated from the name", hint: "Public URL is /category/{slug}" },
    {
      name: "parentId",
      label: "Parent category",
      type: "select",
      defaultValue: editing?.parentId ?? "",
      disabled: parentLocked,
      options: [{ value: "", label: "Top-level category (no parent)" }, ...parentOptions],
      hint: parentLocked ? "This category has subcategories, so it must stay top-level." : "Categories support two levels: top-level and subcategories.",
    },
    {
      name: "minMarginPct",
      label: "Minimum contribution margin (%)",
      type: "number",
      required: true,
      min: 0,
      max: 80,
      step: "0.1",
      defaultValue: editing?.minMarginPct ?? 8,
      hint: "Profitability floor for products in this category unless a product sets its own override.",
    },
    { name: "sortOrder", label: "Sort order", type: "number", step: 1, defaultValue: editing?.sortOrder ?? 0, hint: "Lower numbers appear first in navigation." },
    {
      name: "active",
      label: "Visible on the storefront",
      type: "checkbox",
      defaultValue: editing?.active ?? true,
      hint: "Inactive categories are hidden from navigation and category pages; their products remain manageable in admin.",
      full: true,
    },
    { name: "imageUrl", label: "Tile / banner image URL", type: "text", defaultValue: editing?.imageUrl ?? "", placeholder: "/categories/real/laptops.jpg or https://…", full: true, hint: "Local paths like /categories/real/… or full https:// URLs are both accepted." },
    { name: "icon", label: "Icon name (optional)", type: "text", defaultValue: editing?.icon ?? "", placeholder: "e.g. Laptop, Shirt", hint: "Optional merchandising label used by custom themes." },
    { name: "description", label: "Description", type: "textarea", rows: 3, defaultValue: editing?.description ?? "", placeholder: "Short introduction shown on the category page and used for SEO." },
    { name: "seoTitle", label: "SEO title", type: "text", defaultValue: editing?.seoTitle ?? "", placeholder: "Optional — defaults to the category name" },
    { name: "seoDescription", label: "SEO description", type: "textarea", rows: 2, defaultValue: editing?.seoDescription ?? "", placeholder: "Optional — shown in search engine results" },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Categories"
        description="Shape the storefront catalogue tree, set category-level profit floors and control what shoppers see. Categories with products or subcategories can be deactivated, not deleted."
        actions={
          editing ? (
            <Link href="/admin/categories" className={buttonClasses("outline", "sm")}>
              <X className="h-3.5 w-3.5" /> Cancel edit
            </Link>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="All categories" value={categories.length} hint={`${topLevelCount} top-level · ${categories.length - topLevelCount} subcategories`} icon={<FolderTree className="h-5 w-5" />} tone="brand" />
        <StatCard label="Visible on storefront" value={activeCount} hint={`${categories.length - activeCount} hidden / inactive`} tone={activeCount === categories.length ? "success" : "warning"} icon={<FolderTree className="h-5 w-5" />} />
        <StatCard label="Product links" value={formatNumber(productLinks)} hint="Assignments across all categories" icon={<Package className="h-5 w-5" />} tone="info" />
        <StatCard
          label="Highest margin floor"
          value={categories.length > 0 ? `${Math.max(...categories.map((c) => c.minMarginPct)).toFixed(1)}%` : "—"}
          hint="Most restrictive category minimum margin"
          icon={<FolderTree className="h-5 w-5" />}
          tone="default"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_380px]">
        <section className="card overflow-hidden">
          <div className="border-b border-ink-100 px-5 py-4">
            <h2 className="text-base font-extrabold text-ink-900">Catalogue tree ({categories.length})</h2>
            <p className="text-xs text-ink-500">Subcategories are indented beneath their parent. Edit a category to change its pricing guardrail, imagery or visibility.</p>
          </div>
          {ordered.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<FolderTree className="h-5 w-5" />}
                title="No categories yet"
                description="Create your first top-level category on the right — you'll then be able to nest subcategories beneath it."
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[820px] text-sm">
                <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                  <tr>
                    <th className="px-5 py-3">Category</th>
                    <th className="px-3 py-3 text-right">Min margin</th>
                    <th className="px-3 py-3 text-center">Products</th>
                    <th className="px-3 py-3 text-center">Subcategories</th>
                    <th className="px-3 py-3 text-center">Order</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {ordered.map((c) => (
                    <tr key={c.id} className={cn("hover:bg-ink-50/40", editing?.id === c.id && "bg-brand-50/50")}>
                      <td className="px-5 py-3">
                        <div className={cn("flex items-start gap-2.5", c.depth === 1 && "pl-5")}>
                          {c.depth === 1 && <span className="mt-2 h-3 w-3 shrink-0 rounded-bl border-b border-l border-ink-300" aria-hidden />}
                          {c.imageUrl ? (
                            <span className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-ink-100 bg-ink-50">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={c.imageUrl} alt="" className="h-full w-full object-cover" />
                            </span>
                          ) : null}
                          <div className="min-w-0">
                            <Link href={`/admin/categories?edit=${c.id}#category-form`} className="font-bold text-ink-900 hover:text-brand-600">
                              {c.name}
                            </Link>
                            <p className="font-mono text-[11px] text-ink-400">/category/{c.slug}</p>
                            {c.description && <p className="mt-0.5 line-clamp-1 max-w-[340px] text-[11px] text-ink-500">{c.description}</p>}
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right font-bold text-ink-900">{c.minMarginPct}%</td>
                      <td className="px-3 py-3 text-center">
                        {c._count.products > 0 ? (
                          <Link href={`/admin/products?category=${c.id}`} className="font-bold text-brand-600 hover:underline">
                            {c._count.products}
                          </Link>
                        ) : (
                          <span className="text-ink-400">0</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center text-ink-600">{c._count.children}</td>
                      <td className="px-3 py-3 text-center text-ink-500">{c.sortOrder}</td>
                      <td className="px-3 py-3">
                        <Badge tone={c.active ? "success" : "warning"}>{c.active ? "Active" : "Inactive"}</Badge>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Link href={`/admin/categories?edit=${c.id}#category-form`} className={buttonClasses("outline", "xs")}>
                            <Pencil className="h-3 w-3" /> Edit
                          </Link>
                          <ActionButton
                            action={deleteCategoryAction}
                            payload={{ categoryId: c.id }}
                            label="Delete"
                            variant="ghost"
                            size="xs"
                            confirm={`Delete category "${c.name}"? This only succeeds when it has no products or subcategories.`}
                          />
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <aside id="category-form" className="card h-fit scroll-mt-24 p-5">
          <div className="flex items-start justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              {editing ? <Pencil className="h-4 w-4 text-brand-600" /> : <PlusCircle className="h-4 w-4 text-brand-600" />}
              {editing ? `Edit ${editing.name}` : "New category"}
            </h2>
            {editing && (
              <Link href="/admin/categories" className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-ink-500 hover:text-ink-800">
                <X className="h-3.5 w-3.5" /> Cancel
              </Link>
            )}
          </div>
          <p className="mb-4 mt-0.5 text-xs text-ink-500">
            {editing
              ? "Changes apply across navigation, product forms, pricing floors and SEO metadata immediately."
              : "Add a top-level department or a subcategory. The slug is generated automatically from the name unless you enter one."}
          </p>
          {editing && editing._count.products > 0 && (
            <Notice tone="info" className="mb-4">
              This category currently has {editing._count.products} product{editing._count.products === 1 ? "" : "s"} attached. Untick “Visible on the storefront” to retire it without losing history.
            </Notice>
          )}
          <SchemaForm
            key={editing?.id ?? "new-category"}
            action={saveCategoryAction}
            fields={fields}
            columns={1}
            size="sm"
            submitLabel={editing ? "Save category" : "Create category"}
            pendingText="Saving…"
            variant="primary"
            resetOnSuccess={!editing}
          />
        </aside>
      </div>
    </div>
  );
}

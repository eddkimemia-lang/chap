import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Pencil, PlusCircle, Search, Tags, X } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { cn } from "@/lib/utils";
import { deleteBrandAction, saveBrandAction } from "@/app/actions/admin-catalog";
import { PageHeader, StatCard, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { SchemaForm, type SchemaField } from "@/components/ui/SchemaForm";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Brands" };

type Props = { searchParams: Promise<{ edit?: string; q?: string }> };

export default async function AdminBrandsPage({ searchParams }: Props) {
  await requireRole(STAFF_ROLES, "/admin/brands");
  const sp = await searchParams;
  const editId = typeof sp.edit === "string" ? sp.edit : "";
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 80);

  const where: Prisma.BrandWhereInput = q
    ? {
        OR: [
          { name: { contains: q, mode: "insensitive" } },
          { slug: { contains: q, mode: "insensitive" } },
          { description: { contains: q, mode: "insensitive" } },
        ],
      }
    : {};

  const [brands, totalBrands, linkedProducts, unassignedProducts, categories, editing] = await Promise.all([
    db.brand.findMany({
      where,
      orderBy: { name: "asc" },
      take: 300,
      include: { _count: { select: { products: true } }, category: { select: { id: true, name: true } } },
    }),
    db.brand.count(),
    db.product.count({ where: { brandId: { not: null } } }),
    db.product.count({ where: { brandId: null } }),
    db.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: { id: true, name: true, active: true, parent: { select: { name: true } } },
    }),
    editId ? db.brand.findUnique({ where: { id: editId }, include: { _count: { select: { products: true } } } }) : Promise.resolve(null),
  ]);

  const brandsWithProducts = brands.filter((b) => b._count.products > 0).length;
  const topBrand = [...brands].sort((a, b) => b._count.products - a._count.products)[0];

  const fields: SchemaField[] = [
    ...(editing ? [{ name: "id", type: "hidden" as const, defaultValue: editing.id }] : []),
    { name: "name", label: "Brand name", type: "text", required: true, defaultValue: editing?.name ?? "", placeholder: "e.g. HP, Samsung, Nike", full: true },
    { name: "slug", label: "URL slug", type: "text", defaultValue: editing?.slug ?? "", placeholder: "auto-generated from the name", hint: "Used in brand filters and links." },
    {
      name: "categoryId",
      label: "Primary category (optional)",
      type: "select",
      defaultValue: editing?.categoryId ?? "",
      options: [
        { value: "", label: "No primary category" },
        ...categories.map((c) => ({ value: c.id, label: `${c.parent ? `${c.parent.name} / ` : ""}${c.name}${c.active ? "" : " (inactive)"}` })),
      ],
      hint: "Helps merchandisers find the brand. Products can still use it in any category.",
    },
    { name: "logoUrl", label: "Logo image URL", type: "text", defaultValue: editing?.logoUrl ?? "", placeholder: "/brands/… or https://…", full: true, hint: "Local path or full https:// URL." },
    { name: "description", label: "Description", type: "textarea", rows: 3, defaultValue: editing?.description ?? "", placeholder: "Short brand story or positioning shown on brand landing pages." },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Brands"
        description="Maintain the brand directory used across product forms, filters and landing pages. Renaming a brand updates every linked product automatically."
        actions={
          editing ? (
            <Link href="/admin/brands" className={buttonClasses("outline", "sm")}>
              <X className="h-3.5 w-3.5" /> Cancel edit
            </Link>
          ) : undefined
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Brands" value={totalBrands} hint={`${brandsWithProducts} linked to products`} icon={<Tags className="h-5 w-5" />} tone="brand" />
        <StatCard label="Products with a brand" value={linkedProducts} hint={`${unassignedProducts} product${unassignedProducts === 1 ? "" : "s"} have no brand yet`} icon={<Tags className="h-5 w-5" />} tone={unassignedProducts > 0 ? "warning" : "success"} />
        <StatCard label="Largest brand" value={topBrand && topBrand._count.products > 0 ? topBrand.name : "—"} hint={topBrand && topBrand._count.products > 0 ? `${topBrand._count.products} product${topBrand._count.products === 1 ? "" : "s"}` : "No products linked yet"} tone="info" icon={<Tags className="h-5 w-5" />} />
        <StatCard label="Showing" value={brands.length} hint={q ? `Search results for “${q}”` : "All brands in the directory"} tone="default" icon={<Tags className="h-5 w-5" />} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_360px]">
        <div className="min-w-0 space-y-4">
          <div className="card p-4">
            <form method="get" className="flex flex-col gap-2 sm:flex-row">
              {editId && <input type="hidden" name="edit" value={editId} />}
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                <input name="q" defaultValue={q} placeholder="Search brand name, slug or description" className="input pl-9" aria-label="Search brands" />
              </div>
              <button type="submit" className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-ink-900 px-4 text-sm font-bold text-white hover:bg-ink-800">
                <Search className="h-4 w-4" /> Search
              </button>
              {(q || editId) && (
                <Link href="/admin/brands" className="inline-flex h-11 items-center justify-center rounded-xl border border-ink-200 px-4 text-sm font-bold text-ink-700 hover:bg-ink-50">
                  Reset
                </Link>
              )}
            </form>
          </div>

          <section className="card overflow-hidden">
            <div className="border-b border-ink-100 px-5 py-4">
              <h2 className="text-base font-extrabold text-ink-900">Brand directory {q ? `· ${brands.length} match${brands.length === 1 ? "" : "es"}` : `(${brands.length})`}</h2>
              <p className="text-xs text-ink-500">Brands are created automatically when you type a new brand on a product, or explicitly here.</p>
            </div>
            {brands.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<Tags className="h-5 w-5" />}
                  title={q ? `No brands match “${q}”` : "No brands yet"}
                  description={q ? "Try a shorter search term or reset the filter." : "Add your first brand on the right, or type a brand name when creating a product."}
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                  <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                    <tr>
                      <th className="px-5 py-3">Brand</th>
                      <th className="px-3 py-3">Primary category</th>
                      <th className="px-3 py-3 text-center">Products</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {brands.map((b) => (
                      <tr key={b.id} className={cn("hover:bg-ink-50/40", editing?.id === b.id && "bg-brand-50/50")}>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-3">
                            {b.logoUrl ? (
                              <span className="grid h-10 w-10 shrink-0 place-items-center overflow-hidden rounded-lg border border-ink-100 bg-white p-1">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={b.logoUrl} alt="" className="h-full w-full object-contain" />
                              </span>
                            ) : (
                              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-lg border border-ink-100 bg-ink-50 text-xs font-black uppercase text-ink-500">
                                {b.name.slice(0, 2)}
                              </span>
                            )}
                            <div className="min-w-0">
                              <Link href={`/admin/brands?edit=${b.id}#brand-form`} className="font-bold text-ink-900 hover:text-brand-600">
                                {b.name}
                              </Link>
                              <p className="font-mono text-[11px] text-ink-400">{b.slug}</p>
                              {b.description && <p className="mt-0.5 line-clamp-1 max-w-[340px] text-[11px] text-ink-500">{b.description}</p>}
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-xs text-ink-600">{b.category?.name ?? <span className="text-ink-400">—</span>}</td>
                        <td className="px-3 py-3 text-center">
                          <Badge tone={b._count.products > 0 ? "brand" : "neutral"}>{b._count.products}</Badge>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <Link href={`/admin/brands?edit=${b.id}#brand-form`} className={buttonClasses("outline", "xs")}>
                              <Pencil className="h-3 w-3" /> Edit
                            </Link>
                            <ActionButton
                              action={deleteBrandAction}
                              payload={{ brandId: b.id }}
                              label="Delete"
                              variant="ghost"
                              size="xs"
                              confirm={`Delete brand "${b.name}"? Brands linked to products cannot be deleted.`}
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
        </div>

        <aside id="brand-form" className="card h-fit scroll-mt-24 p-5">
          <div className="flex items-start justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              {editing ? <Pencil className="h-4 w-4 text-brand-600" /> : <PlusCircle className="h-4 w-4 text-brand-600" />}
              {editing ? `Edit ${editing.name}` : "New brand"}
            </h2>
            {editing && (
              <Link href="/admin/brands" className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-ink-500 hover:text-ink-800">
                <X className="h-3.5 w-3.5" /> Cancel
              </Link>
            )}
          </div>
          <p className="mb-4 mt-0.5 text-xs text-ink-500">
            {editing
              ? "Renaming updates the brand on every linked product. Deleting is only allowed once no products use it."
              : "Create a brand so staff pick a consistent name on products instead of retyping it."}
          </p>
          {editing && editing._count.products > 0 && (
            <p className="mb-4 rounded-xl bg-ink-50 px-3 py-2 text-[11px] leading-relaxed text-ink-500">
              {editing._count.products} product{editing._count.products === 1 ? "" : "s"} currently use this brand — it can be renamed but not deleted while in use.
            </p>
          )}
          <SchemaForm
            key={editing?.id ?? "new-brand"}
            action={saveBrandAction}
            fields={fields}
            columns={1}
            size="sm"
            submitLabel={editing ? "Save brand" : "Create brand"}
            pendingText="Saving…"
            variant="primary"
            resetOnSuccess={!editing}
          />
        </aside>
      </div>
    </div>
  );
}

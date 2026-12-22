import Link from "next/link";
import type { Prisma, ProductStatus } from "@prisma/client";
import { Download, Package, PlusCircle, Search } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES, grossMarginPct } from "@/lib/money";
import { formatDate, cn } from "@/lib/utils";
import { productStatusLabel, productStatusTone } from "@/lib/status";
import { setProductStatusAction, deleteProductAction } from "@/app/actions/admin";
import { PageHeader, EmptyState, Pagination } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Products" };

const PER_PAGE = 20;
const STATUSES: ProductStatus[] = ["DRAFT", "PENDING_REVIEW", "ACTIVE", "DISABLED"];
type Props = { searchParams: Promise<{ q?: string; status?: string; category?: string; page?: string }> };

export default async function AdminProductsPage({ searchParams }: Props) {
  await requireRole(STAFF_ROLES, "/admin/products");
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 80);
  const status = typeof sp.status === "string" && STATUSES.includes(sp.status as ProductStatus) ? (sp.status as ProductStatus) : "";
  const categoryId = typeof sp.category === "string" ? sp.category : "";
  const pageParam = Number(sp.page ?? "1");
  const page = Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;

  const where: Prisma.ProductWhereInput = {
    ...(status ? { status } : {}),
    ...(categoryId ? { categoryId } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { sku: { contains: q, mode: "insensitive" } },
            { slug: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [total, products, categoriesRaw, statusCounts] = await Promise.all([
    db.product.count({ where }),
    db.product.findMany({
      where,
      orderBy: { updatedAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: {
        category: { select: { name: true } },
        supplier: { select: { businessName: true } },
        images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
      },
    }),
    db.category.findMany({
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      include: { parent: { select: { name: true, active: true } } },
    }),
    db.product.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  // Show top-level categories first, each followed by its subcategories, so filtering works at both levels.
  const categories = [
    ...categoriesRaw.filter((c) => !c.parentId),
    ...categoriesRaw.filter((c) => c.parentId),
  ];
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const countFor = (s: string) => (s ? (statusCounts.find((c) => c.status === s)?._count._all ?? 0) : statusCounts.reduce((sum, c) => sum + c._count._all, 0));

  const chipHref = (s: string) => {
    const p = new URLSearchParams();
    if (s) p.set("status", s);
    if (categoryId) p.set("category", categoryId);
    if (q) p.set("q", q);
    const qs = p.toString();
    return `/admin/products${qs ? `?${qs}` : ""}`;
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Products"
        description="Create, price, discount and publish products. Use the image uploader on each product to build its gallery."
        actions={
          <>
            <a href="/api/admin/export?type=products" className={buttonClasses("outline", "sm")}>
              <Download className="h-3.5 w-3.5" /> Export CSV
            </a>
            <Link href="/admin/products/new" className={buttonClasses("primary", "sm")}>
              <PlusCircle className="h-4 w-4" /> New product
            </Link>
          </>
        }
      />

      <div className="card p-4">
        <div className="flex flex-wrap gap-1.5">
          {(["", ...STATUSES] as const).map((s) => (
            <Link
              key={s || "ALL"}
              href={chipHref(s)}
              className={cn("rounded-full px-3 py-1.5 text-xs font-bold transition", status === s ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}
            >
              {s ? productStatusLabel[s] : "All"} <span className={status === s ? "text-white/70" : "text-ink-400"}>{countFor(s)}</span>
            </Link>
          ))}
        </div>
        <form method="get" className="mt-3 grid gap-2 sm:grid-cols-[1fr_200px_auto_auto]">
          {status && <input type="hidden" name="status" value={status} />}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input name="q" defaultValue={q} placeholder="Search name, SKU or slug" className="input pl-9" aria-label="Search products" />
          </div>
          <select name="category" defaultValue={categoryId} className="input" aria-label="Category">
            <option value="">All categories</option>
            {categories.map((c) => (
              <option key={c.id} value={c.id}>
                {c.parent ? `${c.parent.name} / ${c.name}` : c.name}
                {c.active ? "" : " (inactive)"}
              </option>
            ))}
          </select>
          <button type="submit" className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-ink-900 px-4 text-sm font-bold text-white hover:bg-ink-800">
            <Search className="h-4 w-4" /> Filter
          </button>
          {(q || categoryId) && (
            <Link href={status ? `/admin/products?status=${status}` : "/admin/products"} className="inline-flex h-11 items-center justify-center rounded-xl border border-ink-200 px-4 text-sm font-bold text-ink-700 hover:bg-ink-50">
              Reset
            </Link>
          )}
        </form>
      </div>

      <section className="card overflow-hidden">
        {products.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={<Package className="h-5 w-5" />}
              title="No products found"
              description={q || status || categoryId ? "Try adjusting your filters." : "Create your first product to start selling on CHAP."}
              action={
                <Link href="/admin/products/new" className={buttonClasses("primary", "sm")}>
                  <PlusCircle className="h-4 w-4" /> New product
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm lg:min-w-[1040px]">
              <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3">Product</th>
                  <th className="hidden px-3 py-3 lg:table-cell">Category / source</th>
                  <th className="px-3 py-3 text-right">Price</th>
                  <th className="hidden px-3 py-3 text-right lg:table-cell">Unit cost</th>
                  <th className="hidden px-3 py-3 text-right lg:table-cell">Gross margin</th>
                  <th className="px-3 py-3 text-center">Stock</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {products.map((p) => {
                  const margin = p.costCents != null ? grossMarginPct(p.priceCents, p.costCents) : null;
                  const low = p.stock <= p.lowStockAt;
                  return (
                    <tr key={p.id} className="align-top hover:bg-ink-50/40">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-ink-100 bg-ink-50">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={p.images[0]?.url ?? "/products/placeholder.svg"} alt="" className="h-full w-full object-cover" />
                          </span>
                          <div className="min-w-0">
                            <Link href={`/admin/products/${p.id}`} className="line-clamp-1 font-bold text-ink-900 hover:text-brand-600">
                              {p.name}
                            </Link>
                            <p className="text-[11px] text-ink-500">
                              {p.sku} · updated {formatDate(p.updatedAt)}
                            </p>
                            {p.featured && (
                              <Badge tone="brand" className="mt-1">
                                Featured
                              </Badge>
                            )}
                          </div>
                        </div>
                      </td>
                      <td className="hidden px-3 py-3 text-xs text-ink-600 lg:table-cell">
                        {p.category.name}
                        <span className="mt-1 block">
                          {p.source === "SUPPLIER" ? (
                            <Badge tone="accent">{p.supplier?.businessName ?? "Supplier"}</Badge>
                          ) : (
                            <Badge tone="neutral">CHAP stock</Badge>
                          )}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <p className="font-extrabold text-ink-900">{formatKES(p.priceCents)}</p>
                        {p.compareAtCents && p.compareAtCents > p.priceCents && <p className="text-[11px] text-ink-400 line-through">{formatKES(p.compareAtCents)}</p>}
                      </td>
                      <td className="hidden px-3 py-3 text-right text-ink-600 lg:table-cell">{p.costCents != null ? formatKES(p.costCents) : "—"}</td>
                      <td className="hidden px-3 py-3 text-right lg:table-cell">
                        {margin === null ? (
                          <span className="text-xs text-ink-400">Not set</span>
                        ) : (
                          <span className={cn("font-bold", margin < 0 ? "text-red-600" : margin < 10 ? "text-amber-600" : "text-emerald-700")}>{margin.toFixed(1)}%</span>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span className={cn("inline-flex min-w-8 justify-center rounded-lg px-2 py-0.5 text-xs font-extrabold", p.stock === 0 ? "bg-red-50 text-red-700" : low ? "bg-amber-50 text-amber-800" : "bg-ink-50 text-ink-700")}>{p.stock}</span>
                      </td>
                      <td className="px-3 py-3">
                        <Badge tone={productStatusTone[p.status]}>{productStatusLabel[p.status]}</Badge>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Link href={`/admin/products/${p.id}`} className={buttonClasses("outline", "xs")}>
                            Edit
                          </Link>
                          {p.status === "ACTIVE" ? (
                            <ActionButton action={setProductStatusAction} payload={{ productId: p.id, status: "DISABLED" }} label="Disable" size="xs" variant="ghost" />
                          ) : (
                            <ActionButton action={setProductStatusAction} payload={{ productId: p.id, status: "ACTIVE" }} label="Activate" size="xs" variant="ghost" />
                          )}
                          <ActionButton action={deleteProductAction} payload={{ productId: p.id }} label="Delete" size="xs" variant="ghost" confirm={`Delete "${p.name}"? Products with order history are disabled instead.`} />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
        {pages > 1 && (
          <div className="border-t border-ink-100 px-5 py-2">
            <Pagination page={page} pages={pages} basePath="/admin/products" query={{ q: q || undefined, status: status || undefined, category: categoryId || undefined }} />
          </div>
        )}
      </section>
      <p className="text-xs text-ink-400">
        Showing {products.length} of {total} product{total === 1 ? "" : "s"}.
      </p>
    </div>
  );
}

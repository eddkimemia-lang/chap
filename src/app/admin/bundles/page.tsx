import Link from "next/link";
import { Layers, Pencil, PlusCircle, X } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { deleteBundleAction, saveBundleAction } from "@/app/actions/admin-marketing";
import { PageHeader, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { ActionButton } from "@/components/ui/ActionButton";
import { BundleForm, type BundleFormProduct } from "@/components/admin/BundleForm";

export const metadata = { title: "Bundles" };

type Props = { searchParams: Promise<{ edit?: string }> };

export default async function AdminBundlesPage({ searchParams }: Props) {
  await requireRole(STAFF_ROLES, "/admin/bundles");
  const sp = await searchParams;
  const editId = typeof sp.edit === "string" ? sp.edit : "";

  const [bundles, activeProducts, settings] = await Promise.all([
    db.bundle.findMany({
      orderBy: { createdAt: "desc" },
      take: 60,
      include: {
        items: {
          orderBy: { sortOrder: "asc" },
          include: {
            product: {
              select: { id: true, name: true, slug: true, priceCents: true, costCents: true, status: true, images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } } },
            },
          },
        },
      },
    }),
    db.product.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ salesCount: "desc" }, { name: "asc" }],
      take: 250,
      select: { id: true, name: true, priceCents: true, images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } } },
    }),
    getSettings(),
  ]);

  const editing = editId ? bundles.find((b) => b.id === editId) : undefined;
  const formProducts: BundleFormProduct[] = activeProducts.map((p) => ({ id: p.id, name: p.name, priceCents: p.priceCents, imageUrl: p.images[0]?.url ?? null }));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Product bundles"
        description="Bundle complementary products together (e.g. laptop + bag + mouse) at a discount to lift average order value. Customers see them as Bundle & Save offers on product pages."
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_400px]">
        <section className="min-w-0 space-y-4">
          {bundles.length === 0 ? (
            <div className="card p-5">
              <EmptyState icon={<Layers className="h-5 w-5" />} title="No bundles yet" description="Build your first bundle on the right: pick two or more complementary products and choose a discount or fixed bundle price." />
            </div>
          ) : (
            bundles.map((bundle) => {
              const regularTotal = bundle.items.reduce((s, it) => s + it.product.priceCents * it.quantity, 0);
              const bundlePrice = bundle.fixedPriceCents ?? Math.round(regularTotal * (1 - bundle.discountPct / 100));
              const totalCost = bundle.items.reduce((s, it) => s + (it.product.costCents ?? 0) * it.quantity, 0);
              const profit = bundlePrice - totalCost;
              const marginPct = bundlePrice > 0 ? (profit / bundlePrice) * 100 : 0;
              const hasCost = bundle.items.some((it) => it.product.costCents != null);
              const weak = hasCost && (profit < 0 || marginPct < settings.lowMarginPct);
              return (
                <article key={bundle.id} className={cn("card overflow-hidden", editing?.id === bundle.id && "ring-2 ring-brand-500/40")}>
                  <div className="flex flex-wrap items-start justify-between gap-3 border-b border-ink-100 px-5 py-4">
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="text-base font-extrabold text-ink-900">{bundle.name}</h2>
                        <Badge tone={bundle.active ? "success" : "neutral"}>{bundle.active ? "Active" : "Inactive"}</Badge>
                        <Badge tone="neutral">{bundle.type === "AUTO" ? "Auto bundle" : "Manual bundle"}</Badge>
                        {hasCost && <Badge tone={profit < 0 ? "danger" : weak ? "warning" : "success"}>{profit < 0 ? "Loss-making" : weak ? "Thin margin" : "Healthy margin"}</Badge>}
                      </div>
                      <p className="mt-0.5 text-[11px] text-ink-400">
                        /{bundle.slug} · {bundle.items.length} product{bundle.items.length === 1 ? "" : "s"}
                      </p>
                    </div>
                    <div className="flex flex-wrap gap-1.5">
                      <Link href={`/admin/bundles?edit=${bundle.id}`} className={buttonClasses("outline", "xs")}>
                        <Pencil className="h-3 w-3" /> Edit
                      </Link>
                      <ActionButton action={deleteBundleAction} payload={{ bundleId: bundle.id }} label="Delete" variant="ghost" size="xs" confirm={`Delete bundle "${bundle.name}"?`} />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-0 lg:grid-cols-[1fr_220px]">
                    <ul className="divide-y divide-ink-100">
                      {bundle.items.map((it) => (
                        <li key={it.id} className="flex items-center gap-3 px-5 py-2.5">
                          <span className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-ink-100 bg-ink-50">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={it.product.images[0]?.url ?? "/products/placeholder.svg"} alt="" className="h-full w-full object-cover" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <Link href={`/admin/products/${it.product.id}`} className="line-clamp-1 text-sm font-semibold text-ink-800 hover:text-brand-600">
                              {it.product.name}
                            </Link>
                            <p className="text-[11px] text-ink-400">
                              Qty {it.quantity} · {it.product.status.toLowerCase()}
                            </p>
                          </div>
                          <span className="text-sm font-bold text-ink-900">{formatKES(it.product.priceCents * it.quantity)}</span>
                        </li>
                      ))}
                    </ul>

                    <div className="border-t border-ink-100 bg-ink-50/50 p-4 text-xs lg:border-l lg:border-t-0">
                      <div className="flex justify-between text-ink-500">
                        <span>Regular total</span>
                        <span className="text-ink-700 line-through">{formatKES(regularTotal)}</span>
                      </div>
                      <div className="mt-1 flex justify-between">
                        <span className="font-bold text-ink-800">Bundle price</span>
                        <span className="text-base font-black text-brand-600">{formatKES(bundlePrice)}</span>
                      </div>
                      <div className="mt-0.5 flex justify-between text-[11px] text-emerald-700">
                        <span>Customer saves</span>
                        <span className="font-bold">{formatKES(Math.max(0, regularTotal - bundlePrice))}</span>
                      </div>
                      <div className="mt-2 border-t border-ink-200/70 pt-2">
                        {hasCost ? (
                          <>
                            <div className="flex justify-between text-[11px] text-ink-500">
                              <span>Cost of goods</span>
                              <span>{formatKES(totalCost)}</span>
                            </div>
                            <div className="mt-0.5 flex justify-between text-[11px]">
                              <span className="text-ink-500">Contribution before fees</span>
                              <span className={cn("font-bold", profit >= 0 ? "text-emerald-700" : "text-red-600")}>
                                {formatKES(profit)} ({marginPct.toFixed(1)}%)
                              </span>
                            </div>
                          </>
                        ) : (
                          <p className="text-[11px] text-ink-400">Add product costs to see bundle profitability.</p>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>

        <aside className="card h-fit p-5">
          <div className="mb-3 flex items-start justify-between gap-2">
            <div>
              <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
                {editing ? <Pencil className="h-4 w-4 text-brand-600" /> : <PlusCircle className="h-4 w-4 text-brand-600" />}
                {editing ? `Edit ${editing.name}` : "New bundle"}
              </h2>
              <p className="mt-0.5 text-xs text-ink-500">Tick the products to include, then set the bundle discount or a fixed price.</p>
            </div>
            {editing && (
              <Link href="/admin/bundles" className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-ink-500 hover:text-ink-800">
                <X className="h-3.5 w-3.5" /> Cancel
              </Link>
            )}
          </div>
          <BundleForm
            key={editing?.id ?? "new"}
            action={saveBundleAction}
            products={formProducts}
            submitLabel={editing ? "Save bundle" : "Create bundle"}
            bundle={
              editing
                ? {
                    id: editing.id,
                    name: editing.name,
                    type: editing.type,
                    discountPct: editing.discountPct,
                    fixedPriceCents: editing.fixedPriceCents,
                    imageUrl: editing.imageUrl,
                    active: editing.active,
                    productIds: editing.items.map((it) => it.productId),
                  }
                : undefined
            }
          />
        </aside>
      </div>
    </div>
  );
}

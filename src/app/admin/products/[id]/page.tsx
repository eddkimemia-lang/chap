import Link from "next/link";
import { notFound } from "next/navigation";
import { AlertTriangle, ArrowLeft, ArrowRight, BarChart3, CheckCircle2, ExternalLink, Package, TrendingUp } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { formatDate, cn } from "@/lib/utils";
import { conditionLabel, orderStatusLabel, productStatusLabel, productStatusTone } from "@/lib/status";
import { computePricing } from "@/modules/pricing/engine";
import { getProductAnalytics } from "@/modules/analytics/service";
import { adjustStockAction, saveProductAction, setProductPriceAction, setProductStatusAction } from "@/app/actions/admin";
import { deleteVariantAction, saveVariantAction } from "@/app/actions/admin-catalog";
import { productFormFields } from "@/lib/admin-forms";
import { PageHeader, Notice, StatCard } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { SchemaForm, type SchemaField } from "@/components/ui/SchemaForm";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Edit product" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> };

type EditableVariant = {
  id: string;
  name: string;
  sku: string;
  options: unknown;
  priceCents: number | null;
  compareAtCents: number | null;
  costCents: number | null;
  stock: number;
  active: boolean;
  sortOrder: number;
};

function optionLines(v: unknown): string {
  if (!Array.isArray(v)) return "";
  return v
    .filter((x): x is { name: string; value: string } => !!x && typeof x === "object" && "name" in x && "value" in x)
    .map((x) => `${x.name}: ${x.value}`)
    .join("\n");
}

/** Form schema for creating or editing one product option (variant). Matches saveVariantAction. */
function variantFields(productId: string, variant: EditableVariant | undefined, canOverrideFloor: boolean): SchemaField[] {
  return [
    ...(variant ? [{ name: "id", type: "hidden" as const, defaultValue: variant.id }] : []),
    { name: "productId", type: "hidden", defaultValue: productId },
    { name: "name", label: "Option name", type: "text", required: true, defaultValue: variant?.name ?? "", placeholder: "e.g. 16GB / 512GB" },
    { name: "sku", label: "Option SKU", type: "text", defaultValue: variant?.sku ?? "", placeholder: "auto-generated if blank" },
    { name: "priceKes", label: "Option price (KES)", type: "number", step: "0.01", min: 0.01, defaultValue: variant?.priceCents != null ? variant.priceCents / 100 : "", placeholder: "Blank = product base price", hint: "Leave blank to charge the product's base price for this option." },
    { name: "compareAtKes", label: "Compare-at price (KES)", type: "number", step: "0.01", min: 0.01, defaultValue: variant?.compareAtCents != null ? variant.compareAtCents / 100 : "", hint: "Only applies when an option price is set." },
    { name: "costKes", label: "Cost price (KES)", type: "number", step: "0.01", min: 0, defaultValue: variant?.costCents != null ? variant.costCents / 100 : "", hint: "Optional. Overrides the product cost on this option." },
    { name: "stock", label: "Stock quantity", type: "number", required: true, min: 0, step: 1, defaultValue: variant?.stock ?? 0 },
    { name: "sortOrder", label: "Sort order", type: "number", step: 1, defaultValue: variant?.sortOrder ?? 0 },
    { name: "optionsText", label: "Option attributes (optional)", type: "textarea", rows: 2, defaultValue: optionLines(variant?.options), placeholder: "RAM: 16GB\nStorage: 512GB", hint: "One “Name: Value” pair per line." },
    { name: "active", label: "Available to customers", type: "checkbox", defaultValue: variant?.active ?? true },
    ...(canOverrideFloor
      ? [
          {
            name: "approveBelowFloor",
            label: "Approve option price below the profitability floor (Super Admin only)",
            type: "checkbox" as const,
            defaultValue: false,
            hint: "Recorded in the audit log. Leave unticked unless the below-floor price is explicitly authorised.",
          },
        ]
      : []),
  ];
}

export default async function AdminProductEditPage({ params, searchParams }: Props) {
  const user = await requireRole(STAFF_ROLES, "/admin/products");
  const { id } = await params;
  const sp = await searchParams;

  const [product, categories, suppliers, settings] = await Promise.all([
    db.product.findUnique({
      where: { id },
      include: {
        images: { orderBy: { sortOrder: "asc" } },
        variants: { orderBy: { sortOrder: "asc" } },
        offers: { include: { supplier: { select: { id: true, businessName: true } } }, orderBy: { isPrimary: "desc" } },
        brand: { select: { name: true } },
        category: { select: { id: true, name: true, minMarginPct: true, parent: { select: { name: true } } } },
        _count: { select: { orderItems: true, reviews: true } },
      },
    }),
    db.category.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { parent: { select: { name: true } } } }),
    db.supplier.findMany({ where: { status: "APPROVED" }, orderBy: { businessName: "asc" }, select: { id: true, businessName: true } }),
    getSettings(),
  ]);
  if (!product) notFound();
  const analytics = await getProductAnalytics(product.id, 30);

  const costForPricing = product.costCents ?? product.offers[0]?.wholesaleCents ?? 0;
  const r = computePricing({
    costCents: costForPricing,
    sellingPriceCents: product.priceCents,
    paymentFeePct: settings.paymentFeePct,
    resellerCommissionPct: product.resellerCommissionPct ?? settings.defaultResellerCommissionPct,
    deliverySubsidyCents: settings.deliverySubsidyCents,
    minMarginPct: product.minMarginPct ?? product.category.minMarginPct,
  });
  const fields = productFormFields({
    categories: categories.map((c) => ({ id: c.id, name: c.parent ? `${c.parent.name} / ${c.name}` : c.name })),
    suppliers,
    editing: true,
    product: {
      id: product.id,
      name: product.name,
      slug: product.slug,
      sku: product.sku,
      categoryId: product.categoryId,
      brandName: product.brand?.name ?? "",
      description: product.description,
      highlights: product.highlights,
      specs: product.specs,
      condition: product.condition,
      warrantyMonths: product.warrantyMonths,
      warrantyInfo: product.warrantyInfo,
      status: product.status,
      featured: product.featured,
      source: product.source,
      supplierId: product.supplierId,
      shippingClass: product.shippingClass,
      weightGrams: product.weightGrams,
      deliveryEstimateText: product.deliveryEstimateText,
      priceCents: product.priceCents,
      compareAtCents: product.compareAtCents,
      costCents: product.costCents,
      resellerCommissionPct: product.resellerCommissionPct,
      minMarginPct: product.minMarginPct,
      stock: product.stock,
      lowStockAt: product.lowStockAt,
      seoTitle: product.seoTitle,
      seoDescription: product.seoDescription,
      keywords: product.keywords,
      images: product.images,
    },
  });

  const categoryName = product.category.parent ? `${product.category.parent.name} / ${product.category.name}` : product.category.name;

  return (
    <div className="space-y-5">
      <Link href="/admin/products" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> All products
      </Link>

      <PageHeader
        title={product.name}
        description={`${categoryName} · ${product.sku} · ${conditionLabel[product.condition] ?? product.condition} · last updated ${formatDate(product.updatedAt, true)}`}
        actions={
          <>
            <Badge tone={productStatusTone[product.status]}>{productStatusLabel[product.status]}</Badge>
            {product.status === "ACTIVE" && (
              <Link href={`/product/${product.slug}`} target="_blank" className={buttonClasses("outline", "sm")}>
                <ExternalLink className="h-3.5 w-3.5" /> View on store
              </Link>
            )}
            <Link href={`/admin/products/${product.id}/analytics`} className={buttonClasses("outline", "sm")}>
              <BarChart3 className="h-3.5 w-3.5" /> Analytics
            </Link>
            {product.status === "ACTIVE" ? (
              <ActionButton action={setProductStatusAction} payload={{ productId: product.id, status: "DISABLED" }} label="Disable" size="sm" variant="outline" />
            ) : (
              <ActionButton action={setProductStatusAction} payload={{ productId: product.id, status: "ACTIVE" }} label="Activate" size="sm" variant="primary" />
            )}
          </>
        }
      />

      {sp.created === "1" && (
        <Notice tone="success" title="Product created">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4" /> {product.name} has been saved{product.status === "ACTIVE" ? " and is live on the store." : ". Set its status to Active when you're ready to sell it."}
          </span>
        </Notice>
      )}

      {(r.flags.lossMaking || r.flags.belowMinMargin) && (
        <Notice tone="danger" title={r.flags.lossMaking ? "This product is currently loss-making" : "This product is below its minimum margin floor"}>
          At {formatKES(product.priceCents)} the contribution profit is <strong>{formatKES(r.contributionProfitCents)}</strong> per unit ({r.contributionMarginPct.toFixed(1)}%). Minimum viable
          price: <strong>{formatKES(r.minPriceCents)}</strong>; suggested: <strong>{formatKES(r.suggestedPriceCents)}</strong>. Update the price below — a Super Admin can explicitly
          override with the below-floor checkbox.
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_360px]">
        <section className="card p-5 sm:p-6">
          <h2 className="mb-4 text-base font-extrabold text-ink-900">Product details</h2>
          <SchemaForm action={saveProductAction} fields={fields} submitLabel="Save product" pendingText="Saving…" />
        </section>

        <aside className="space-y-5">
          {/* Profitability */}
          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <TrendingUp className="h-4 w-4 text-emerald-600" /> Profitability
            </h2>
            {!r.flags.hasCost ? (
              <p className="mt-2 text-xs leading-relaxed text-ink-500">
                No cost price is set{product.offers.length ? " on the product, and supplier offers are listed below" : ""}. Add a cost price (edit form) or a supplier offer to unlock the
                profit floor calculations.
              </p>
            ) : (
              <>
                <dl className="mt-3 space-y-1.5 text-sm">
                  <div className="flex justify-between">
                    <dt className="text-ink-600">Selling price</dt>
                    <dd className="font-bold text-ink-900">{formatKES(r.effectivePriceCents)}</dd>
                  </div>
                  <div className="flex justify-between">
                    <dt className="text-ink-600">Cost (supplier / purchase)</dt>
                    <dd className="font-semibold text-ink-800">− {formatKES(costForPricing)}</dd>
                  </div>
                  <div className="flex justify-between border-t border-ink-100 pt-1.5 text-xs">
                    <dt className="text-ink-500">Gross spread ({r.grossMarginPct.toFixed(1)}%)</dt>
                    <dd className="font-semibold text-ink-700">{formatKES(r.grossSpreadCents)}</dd>
                  </div>
                  <div className="flex justify-between text-xs">
                    <dt className="text-ink-500">Payment fees ({settings.paymentFeePct}%)</dt>
                    <dd className="font-semibold text-ink-700">− {formatKES(r.paymentFeeCents)}</dd>
                  </div>
                  <div className="flex justify-between text-xs">
                    <dt className="text-ink-500">Reseller commission ({product.resellerCommissionPct ?? settings.defaultResellerCommissionPct}%)</dt>
                    <dd className="font-semibold text-ink-700">− {formatKES(r.resellerCommissionCents)}</dd>
                  </div>
                  {r.fixedVariableCents > 0 && (
                    <div className="flex justify-between text-xs">
                      <dt className="text-ink-500">Delivery subsidy / fixed costs</dt>
                      <dd className="font-semibold text-ink-700">− {formatKES(r.fixedVariableCents)}</dd>
                    </div>
                  )}
                  <div className="flex justify-between border-t border-ink-100 pt-1.5">
                    <dt className="font-bold text-ink-800">Contribution profit</dt>
                    <dd className={cn("font-extrabold", r.contributionProfitCents >= 0 ? "text-emerald-700" : "text-red-600")}>
                      {formatKES(r.contributionProfitCents)} <span className="text-xs font-bold">({r.contributionMarginPct.toFixed(1)}%)</span>
                    </dd>
                  </div>
                </dl>
                <div className="mt-3 grid grid-cols-3 gap-2 text-center">
                  <div className="rounded-xl bg-ink-50 p-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-ink-400">Break-even</p>
                    <p className="text-xs font-extrabold text-ink-900">{formatKES(r.floorPriceCents)}</p>
                  </div>
                  <div className="rounded-xl bg-amber-50 p-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-amber-700/70">Min price</p>
                    <p className="text-xs font-extrabold text-amber-900">{formatKES(r.minPriceCents)}</p>
                  </div>
                  <div className="rounded-xl bg-emerald-50 p-2">
                    <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700/70">Suggested</p>
                    <p className="text-xs font-extrabold text-emerald-800">{formatKES(r.suggestedPriceCents)}</p>
                  </div>
                </div>
                <div className="mt-3 flex flex-wrap gap-1.5">
                  {r.flags.lossMaking && <Badge tone="danger">Loss-making</Badge>}
                  {!r.flags.lossMaking && r.flags.belowMinMargin && <Badge tone="warning">Below min margin</Badge>}
                  {!r.flags.belowMinMargin && r.flags.lowMargin && <Badge tone="warning">Low margin</Badge>}
                  {!r.flags.belowMinMargin && !r.flags.lowMargin && <Badge tone="success">Healthy margin</Badge>}
                  <Badge tone="neutral">Max safe discount {r.maxSafeDiscountPct}%</Badge>
                </div>
                <p className="mt-2 text-[11px] leading-relaxed text-ink-400">
                  Min margin floor: {product.minMarginPct ?? product.category.minMarginPct}% (from {product.minMarginPct != null ? "product override" : `category ${product.category.name}`}).
                </p>
              </>
            )}
          </section>

          {/* Quick price */}
          <section className="card p-5">
            <h2 className="text-sm font-extrabold text-ink-900">Quick price update</h2>
            <p className="mb-3 mt-0.5 text-[11px] text-ink-500">Changes the selling price only. Below-floor prices require a Super Admin override.</p>
            <SchemaForm
              action={setProductPriceAction}
              columns={1}
              size="sm"
              fields={[
                { name: "productId", type: "hidden", defaultValue: product.id },
                { name: "priceKes", label: "New selling price (KES)", type: "number", required: true, step: "0.01", min: 1, defaultValue: product.priceCents / 100 },
                ...(user.role === "SUPER_ADMIN" ? [{ name: "approveBelowFloor", label: "Approve below-floor price", type: "checkbox" as const, defaultValue: false }] : []),
              ]}
              submitLabel="Update price"
              pendingText="Updating…"
            />
          </section>

          {/* Quick stock */}
          <section className="card p-5">
            <h2 className="text-sm font-extrabold text-ink-900">Adjust stock</h2>
            <p className="mb-3 mt-0.5 text-[11px] text-ink-500">
              Sets the total stock on hand and records an inventory adjustment for audit. Current stock: <strong className="text-ink-800">{product.stock}</strong> (alert at {product.lowStockAt}).
            </p>
            <SchemaForm
              action={adjustStockAction}
              columns={1}
              size="sm"
              fields={[
                { name: "productId", type: "hidden", defaultValue: product.id },
                { name: "quantity", label: "New stock quantity", type: "number", required: true, min: 0, step: 1, defaultValue: product.stock },
                { name: "reason", label: "Reason (optional)", type: "text", placeholder: "Stock count, restock, damage…" },
              ]}
              submitLabel="Set stock"
              pendingText="Updating…"
            />
          </section>

          {/* Variants */}
          <section className="card overflow-hidden">
            <div className="border-b border-ink-100 px-5 py-4">
              <h2 className="flex items-center gap-2 text-sm font-extrabold text-ink-900">
                <Package className="h-4 w-4 text-brand-600" /> Options / variants ({product.variants.length})
              </h2>
              <p className="mt-0.5 text-[11px] text-ink-500">e.g. RAM / storage / size configurations customers choose on the product page.</p>
            </div>
            {product.variants.length === 0 ? (
              <p className="px-5 py-4 text-xs text-ink-500">No options yet — customers buy the base product directly. Add an option below to offer choices such as storage sizes.</p>
            ) : (
              <ul className="divide-y divide-ink-100">
                {product.variants.map((v) => (
                  <li key={v.id} className="px-5 py-3 text-xs">
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0">
                        <p className="line-clamp-1 font-bold text-ink-900">{v.name}</p>
                        <p className="mt-0.5 text-ink-500">
                          <span className="font-mono">{v.sku}</span> · {v.priceCents != null ? formatKES(v.priceCents) : "base price"}
                          {v.costCents != null ? ` · cost ${formatKES(v.costCents)}` : ""} · stock {v.stock}
                        </p>
                      </div>
                      {v.active ? <Badge tone="success">Active</Badge> : <Badge tone="neutral">Inactive</Badge>}
                    </div>
                    <div className="mt-2 flex flex-wrap items-center gap-2">
                      <details className="min-w-0 flex-1">
                        <summary className="cursor-pointer text-[11px] font-bold text-brand-600 hover:text-brand-700">Edit option</summary>
                        <div className="mt-3 rounded-xl border border-ink-100 bg-ink-50/40 p-3">
                          <SchemaForm
                            action={saveVariantAction}
                            fields={variantFields(product.id, v, user.role === "SUPER_ADMIN")}
                            columns={1}
                            size="sm"
                            submitLabel="Save option"
                            pendingText="Saving…"
                          />
                        </div>
                      </details>
                      <ActionButton
                        action={deleteVariantAction}
                        payload={{ variantId: v.id }}
                        label="Delete"
                        variant="ghost"
                        size="xs"
                        confirm={`Delete option "${v.name}"? Existing orders keep their line item snapshot.`}
                      />
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="border-t border-ink-100 bg-ink-50/40 p-5">
              <details open={product.variants.length === 0}>
                <summary className="cursor-pointer text-xs font-extrabold text-ink-900">+ Add an option</summary>
                <div className="mt-3">
                  <SchemaForm
                    action={saveVariantAction}
                    fields={variantFields(product.id, undefined, user.role === "SUPER_ADMIN")}
                    columns={1}
                    size="sm"
                    submitLabel="Add option"
                    pendingText="Adding…"
                    variant="primary"
                    resetOnSuccess
                  />
                </div>
              </details>
              <p className="mt-3 text-[10px] leading-relaxed text-ink-400">
                Product stock reflects active options. Inactive options stay hidden on the storefront.
              </p>
            </div>
          </section>

          {/* Supplier offers */}
          {product.offers.length > 0 && (
            <section className="card overflow-hidden">
              <div className="border-b border-ink-100 px-5 py-4">
                <h2 className="text-sm font-extrabold text-ink-900">Supplier offers ({product.offers.length})</h2>
                <p className="mt-0.5 text-[11px] text-ink-500">Wholesale cost from marketplace suppliers</p>
              </div>
              <ul className="divide-y divide-ink-100">
                {product.offers.map((o) => (
                  <li key={o.id} className="px-5 py-2.5 text-xs">
                    <p className="flex items-center justify-between gap-2 font-bold text-ink-900">
                      <span>{o.supplier.businessName}</span>
                      <span>{formatKES(o.wholesaleCents)}</span>
                    </p>
                    <p className="mt-0.5 text-ink-500">
                      Stock {o.stock} · lead {o.leadTimeDays}d {o.isPrimary ? "· primary" : ""} · {o.status.toLowerCase()}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Product analytics */}
          <section className="card p-5 text-xs text-ink-500">
            <div className="flex items-center justify-between gap-2">
              <h2 className="text-sm font-extrabold text-ink-900">Product analytics</h2>
              <Link href={`/admin/products/${product.id}/analytics`} className="inline-flex items-center gap-1 font-bold text-brand-600 hover:underline">
                Full report <ArrowRight className="h-3 w-3" />
              </Link>
            </div>
            <p className="mt-0.5 text-[11px]">Last 30 days vs all-time performance</p>
            {analytics ? (
              <ul className="mt-2 space-y-1.5">
                <li className="flex justify-between">
                  <span>Views (30 days)</span>
                  <span className="font-bold text-ink-800">{analytics.views.toLocaleString()} <span className="font-normal text-ink-400">· {analytics.uniqueViewers} unique</span></span>
                </li>
                <li className="flex justify-between">
                  <span>Added to cart (30 days)</span>
                  <span className="font-bold text-ink-800">{analytics.addToCart} <span className="font-normal text-ink-400">· {analytics.addToCartRatePct.toFixed(0)}%</span></span>
                </li>
                <li className="flex justify-between">
                  <span>Paid orders (30 days)</span>
                  <span className="font-bold text-ink-800">{analytics.periodOrders} <span className="font-normal text-ink-400">· {analytics.periodUnits} unit{analytics.periodUnits === 1 ? "" : "s"}</span></span>
                </li>
                <li className="flex justify-between">
                  <span>Revenue (30 days)</span>
                  <span className="font-bold text-ink-800">{formatKES(analytics.periodRevenueCents)}</span>
                </li>
                <li className="flex justify-between border-t border-ink-100 pt-1.5">
                  <span>Units sold (all time)</span>
                  <span className="font-bold text-ink-800">{analytics.unitsSold}</span>
                </li>
                <li className="flex justify-between">
                  <span>Revenue (all time)</span>
                  <span className="font-bold text-ink-800">{formatKES(analytics.revenueCents)}</span>
                </li>
                <li className="flex justify-between">
                  <span>View → order conversion</span>
                  <span className="font-bold text-ink-800">{analytics.conversionRatePct.toFixed(1)}%</span>
                </li>
                <li className="flex justify-between">
                  <span>Wishlist saves</span>
                  <span className="font-bold text-ink-800">{product.wishlistCount}</span>
                </li>
                <li className="flex justify-between">
                  <span>Rating</span>
                  <span className="font-bold text-ink-800">{product.ratingAvg.toFixed(1)} ({product.ratingCount})</span>
                </li>
                <li className="flex justify-between">
                  <span>Order lines / created</span>
                  <span className="font-bold text-ink-800">{product._count.orderItems} · {formatDate(product.createdAt)}</span>
                </li>
              </ul>
            ) : (
              <p className="mt-2">Analytics will appear once the product has activity.</p>
            )}
            <div className="mt-3 flex flex-wrap gap-3">
              <Link href={`/admin/products/${product.id}/analytics`} className="inline-flex items-center gap-1 font-bold text-brand-600 hover:underline">
                <BarChart3 className="h-3 w-3" /> Open product analytics
              </Link>
              <Link href={`/admin/pricing?focus=${product.id}`} className="inline-flex items-center gap-1 font-bold text-brand-600 hover:underline">
                <AlertTriangle className="h-3 w-3" /> Open in pricing engine
              </Link>
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

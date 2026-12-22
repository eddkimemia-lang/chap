import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ArrowRight, ExternalLink, Eye, MousePointerClick, Package, Receipt, ShoppingCart, TrendingUp } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { formatKES, formatNumber } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { productStatusLabel, productStatusTone } from "@/lib/status";
import { getProductAnalytics } from "@/modules/analytics/service";
import { PageHeader, StatCard, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";

export const metadata = { title: "Product analytics" };

type Props = { params: Promise<{ id: string }> };

export default async function AdminProductAnalyticsPage({ params }: Props) {
  await requireRole(STAFF_ROLES, "/admin/products");
  const { id } = await params;
  const analytics = await getProductAnalytics(id, 30);
  if (!analytics) notFound();

  const p = analytics.product;
  const maxViews = Math.max(...analytics.traffic.map((d) => d.views), 1);
  const funnel = [
    { label: "Product views", value: analytics.views },
    { label: "Added to cart", value: analytics.addToCart },
    { label: "Paid orders", value: analytics.periodOrders },
  ];
  const funnelMax = Math.max(...funnel.map((f) => f.value), 1);

  return (
    <div className="space-y-5">
      <Link href={`/admin/products/${p.id}`} className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to product
      </Link>

      <PageHeader
        title={`${p.name} — analytics`}
        description={`${p.categoryName ?? "Uncategorised"}${p.brandName ? ` · ${p.brandName}` : ""} · last 30 days`}
        actions={
          <>
            <Badge tone={productStatusTone[p.status as keyof typeof productStatusTone]}>{productStatusLabel[p.status as keyof typeof productStatusLabel] ?? p.status}</Badge>
            {p.status === "ACTIVE" && (
              <Link href={`/product/${p.slug}`} target="_blank" className={buttonClasses("outline", "sm")}>
                <ExternalLink className="h-3.5 w-3.5" /> View on store
              </Link>
            )}
            <Link href={`/admin/products/${p.id}`} className={buttonClasses("primary", "sm")}>
              Edit product
            </Link>
          </>
        }
      />

      {/* Product summary */}
      <section className="card flex flex-wrap items-center gap-4 p-4 sm:p-5">
        <span className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-ink-100 bg-ink-50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={p.image ?? "/products/placeholder.svg"} alt="" className="h-full w-full object-cover" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="line-clamp-1 text-base font-extrabold text-ink-900">{p.name}</p>
          <p className="mt-0.5 text-xs text-ink-500">
            Price {formatKES(p.priceCents)} · Stock {p.stock} · Rating {p.ratingAvg.toFixed(1)} ({p.ratingCount}) · Wishlisted {p.wishlistCount} times
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link href={`/admin/pricing?focus=${p.id}`} className={buttonClasses("outline", "sm")}>
            <TrendingUp className="h-3.5 w-3.5" /> Pricing
          </Link>
          <Link href={`/admin/products/${p.id}`} className={buttonClasses("outline", "sm")}>
            <Package className="h-3.5 w-3.5" /> Product details
          </Link>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Product views (30 days)" value={formatNumber(analytics.views)} hint={`${formatNumber(analytics.uniqueViewers)} unique viewers`} icon={<Eye className="h-5 w-5" />} tone="brand" />
        <StatCard label="Added to cart (30 days)" value={formatNumber(analytics.addToCart)} hint={`${analytics.addToCartRatePct.toFixed(1)}% of product viewers`} icon={<ShoppingCart className="h-5 w-5" />} tone="info" />
        <StatCard label="Paid orders (30 days)" value={formatNumber(analytics.periodOrders)} hint={`${analytics.periodUnits} unit${analytics.periodUnits === 1 ? "" : "s"} · ${analytics.conversionRatePct.toFixed(1)}% view-to-order`} icon={<MousePointerClick className="h-5 w-5" />} tone="success" />
        <StatCard label="Revenue (30 days)" value={formatKES(analytics.periodRevenueCents)} hint={`Profit ${formatKES(analytics.periodProfitCents)} after product cost`} icon={<Receipt className="h-5 w-5" />} tone="success" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Units sold (all time)" value={formatNumber(analytics.unitsSold)} hint={`${analytics.paidOrders} paid order${analytics.paidOrders === 1 ? "" : "s"}`} />
        <StatCard label="Revenue (all time)" value={formatKES(analytics.revenueCents)} hint="From paid orders" />
        <StatCard label="Profit (all time)" value={formatKES(analytics.profitCents)} hint="After product cost, before fees" />
        <StatCard label="Wishlist & returns" value={`${formatNumber(p.wishlistCount)} saved`} hint={`${analytics.refunds} return/refund request${analytics.refunds === 1 ? "" : "s"}`} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.35fr_1fr]">
        <section className="card min-w-0 p-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-ink-900">Product views — last 14 days</h2>
              <p className="text-xs text-ink-500">Daily page views of this product</p>
            </div>
            <p className="text-xs font-semibold text-ink-500">{formatNumber(analytics.traffic.reduce((s, d) => s + d.views, 0))} views in 14 days</p>
          </div>
          <div className="mt-5 flex h-40 items-end gap-1.5 sm:gap-2">
            {analytics.traffic.map((d) => (
              <div key={d.date} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5" title={`${d.label}: ${d.views} views · ${d.unitsSold} unit${d.unitsSold === 1 ? "" : "s"} sold · ${formatKES(d.revenueCents)}`}>
                <div
                  className="w-full max-w-[18px] rounded-t-md bg-brand-600 transition group-hover:bg-brand-700"
                  style={{ height: `${Math.max(d.views > 0 ? 4 : 1.5, Math.round((d.views / maxViews) * 100))}%` }}
                />
                <span className="hidden text-[9px] font-semibold text-ink-400 sm:block">{d.label.split(" ")[0]}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-ink-400">Hover a bar to see views, units sold and revenue for that day.</p>
        </section>

        <section className="card min-w-0 p-5">
          <h2 className="text-base font-extrabold text-ink-900">Product funnel — 30 days</h2>
          <p className="text-xs text-ink-500">How shoppers move from viewing this product to buying</p>
          <ul className="mt-4 space-y-3">
            {funnel.map((step, i) => {
              const prev = i > 0 ? funnel[i - 1].value : null;
              const rate = prev && prev > 0 ? Math.round((step.value / prev) * 100) : null;
              return (
                <li key={step.label}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-ink-700">{step.label}</span>
                    <span className="text-ink-500">
                      <strong className="font-extrabold text-ink-900">{formatNumber(step.value)}</strong>
                      {rate !== null ? ` · ${rate}% of previous` : ""}
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-ink-100">
                    <div
                      className={i === funnel.length - 1 ? "h-full rounded-full bg-emerald-500" : "h-full rounded-full bg-brand-600"}
                      style={{ width: `${Math.max(step.value > 0 ? 3 : 0, Math.round((step.value / funnelMax) * 100))}%` }}
                    />
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </div>

      <section className="card overflow-hidden">
        <div className="border-b border-ink-100 px-4 py-4 sm:px-5">
          <h2 className="text-base font-extrabold text-ink-900">Recent paid orders</h2>
          <p className="text-xs text-ink-500">Latest paid orders that include this product</p>
        </div>
        {analytics.recentOrders.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={<Receipt className="h-5 w-5" />} title="No paid orders yet" description="Orders containing this product will appear here once payment is confirmed." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm">
              <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3">Order</th>
                  <th className="px-3 py-3">Date</th>
                  <th className="px-3 py-3 text-center">Quantity</th>
                  <th className="px-3 py-3 text-right">Revenue</th>
                  <th className="px-5 py-3 text-right"></th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {analytics.recentOrders.map((o) => (
                  <tr key={`${o.orderId}-${o.placedAt.getTime()}`} className="hover:bg-ink-50/40">
                    <td className="px-5 py-3">
                      <Link href={`/admin/orders/${o.orderId}`} className="font-mono text-xs font-extrabold text-brand-600 hover:underline">
                        {o.orderNumber}
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-600">{formatDate(o.placedAt, true)}</td>
                    <td className="px-3 py-3 text-center text-ink-700">{o.quantity}</td>
                    <td className="px-3 py-3 text-right font-bold text-ink-900">{formatKES(o.revenueCents)}</td>
                    <td className="px-5 py-3 text-right">
                      <Link href={`/admin/orders/${o.orderId}`} className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:underline">
                        View order <ArrowRight className="h-3 w-3" />
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

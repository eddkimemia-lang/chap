import Link from "next/link";
import { Activity, AlertTriangle, ArrowRight, BarChart3, Eye, Globe2, MousePointerClick, Search, ShoppingBag, TrendingUp, Users } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES, formatNumber } from "@/lib/money";
import { getAdminDashboard, getBiAlerts, getSiteAnalytics } from "@/modules/analytics/service";
import { getResellerLeaderboard } from "@/modules/resellers/service";
import { PageHeader, StatCard, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";

export const metadata = { title: "Analytics & BI" };

const EVENT_LABEL: Record<string, string> = {
  page_view: "Page views",
  product_view: "Product views",
  add_to_cart: "Add to cart",
  checkout_started: "Checkout started",
  purchase: "Purchases",
  search: "Searches",
  wishlist_add: "Wishlist adds",
  newsletter_signup: "Newsletter signups",
};

export default async function AdminAnalyticsPage() {
  await requireRole(STAFF_ROLES, "/admin/analytics");
  const since30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const [dash, alerts, site, eventsByType, topSearches, zeroSearches, topViewed, coupons, leaderboard] = await Promise.all([
    getAdminDashboard(),
    getBiAlerts(),
    getSiteAnalytics(30),
    db.analyticsEvent.groupBy({ by: ["type"], where: { createdAt: { gte: since30 } }, _count: { _all: true }, orderBy: { _count: { type: "desc" } } }),
    db.searchLog.groupBy({ by: ["term"], where: { createdAt: { gte: since30 } }, _count: { _all: true }, _sum: { resultCount: true }, orderBy: { _count: { term: "desc" } }, take: 12 }),
    db.searchLog.groupBy({ by: ["term"], where: { createdAt: { gte: since30 }, resultCount: 0 }, _count: { _all: true }, orderBy: { _count: { term: "desc" } }, take: 10 }),
    db.product.findMany({
      where: { status: "ACTIVE" },
      orderBy: { viewCount: "desc" },
      take: 10,
      select: { id: true, name: true, viewCount: true, salesCount: true, wishlistCount: true, priceCents: true, stock: true, category: { select: { name: true } } },
    }),
    db.coupon.findMany({
      orderBy: { usedCount: "desc" },
      take: 8,
      select: { id: true, code: true, type: true, value: true, usedCount: true, usageLimit: true, active: true, redemptions: { select: { discountCents: true } } },
    }),
    getResellerLeaderboard(8),
  ]);

  const m = dash.metrics;
  const maxEvent = Math.max(...eventsByType.map((e) => e._count._all), 1);
  const maxTraffic = Math.max(...site.traffic.map((d) => Math.max(d.pageViews, d.productViews)), 1);
  const funnel = [
    { label: "Page views", value: site.pageViews },
    { label: "Product views", value: site.productViews },
    { label: "Added to cart", value: site.addToCart },
    { label: "Checkout started", value: site.checkoutStarted },
    { label: "Purchases", value: site.purchases },
  ];
  const funnelMax = Math.max(...funnel.map((f) => f.value), 1);
  const addToCartRate = site.productViews > 0 ? Math.min(100, (site.addToCart / site.productViews) * 100) : 0;

  return (
    <div className="space-y-5">
      <PageHeader
        title="Analytics & business intelligence"
        description="Site traffic, conversion funnel, product performance, search demand and automated profit alerts."
      />

      {/* Site traffic */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Page views (30 days)" value={formatNumber(site.pageViews)} hint={`${formatNumber(site.uniqueVisitors)} unique visitors`} icon={<Globe2 className="h-5 w-5" />} tone="info" />
        <StatCard label="Product views (30 days)" value={formatNumber(site.productViews)} hint={`${formatNumber(site.addToCart)} added to cart · ${addToCartRate.toFixed(1)}%`} icon={<Eye className="h-5 w-5" />} tone="brand" />
        <StatCard label="Checkout started (30 days)" value={formatNumber(site.checkoutStarted)} hint={`${formatNumber(site.purchases)} purchases completed`} icon={<MousePointerClick className="h-5 w-5" />} tone="warning" />
        <StatCard label="Conversion rate (30 days)" value={`${m.conversionRatePct.toFixed(2)}%`} hint={`${formatNumber(m.purchaseEvents30)} purchases / ${formatNumber(m.viewEvents30)} product views`} icon={<TrendingUp className="h-5 w-5" />} tone="success" />
      </div>

      {/* Business metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Revenue (paid orders)" value={formatKES(m.revenueCents)} hint={`${m.paidOrders} paid orders · AOV ${formatKES(m.aovCents)}`} icon={<TrendingUp className="h-5 w-5" />} tone="success" />
        <StatCard label="Gross profit" value={formatKES(m.grossProfitCents)} hint={`${m.grossMarginPct.toFixed(1)}% margin · after ${formatKES(m.refundsCents)} refunds`} icon={<Activity className="h-5 w-5" />} tone="brand" />
        <StatCard label="Customers" value={formatNumber(m.customersCount)} hint={`${dash.lowStock.length} low-stock products · ${m.pendingSubOrders} sub-orders in progress`} icon={<Users className="h-5 w-5" />} tone="info" />
        <StatCard label="Refund rate" value={`${m.refundRatePct.toFixed(1)}%`} hint={`${formatKES(m.refundsCents)} refunded to date`} icon={<ShoppingBag className="h-5 w-5" />} tone={m.refundRatePct > 5 ? "warning" : "default"} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.35fr_1fr]">
        {/* Traffic trend */}
        <section className="card min-w-0 p-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-ink-900">Traffic — last 14 days</h2>
              <p className="text-xs text-ink-500">Page views and product views per day</p>
            </div>
            <div className="flex items-center gap-3 text-[11px] font-semibold text-ink-500">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-brand-200" /> Page views
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-sm bg-brand-600" /> Product views
              </span>
            </div>
          </div>
          <div className="mt-5 flex h-40 items-end gap-1.5 sm:gap-2">
            {site.traffic.map((d) => (
              <div key={d.date} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5" title={`${d.label}: ${d.pageViews} page views · ${d.productViews} product views · ${d.purchases} purchases`}>
                <div className="flex h-32 w-full items-end justify-center gap-0.5">
                  <div className="w-1/3 max-w-[7px] rounded-t bg-brand-200" style={{ height: `${Math.max(d.pageViews > 0 ? 4 : 1.5, Math.round((d.pageViews / maxTraffic) * 100))}%` }} />
                  <div className="w-1/3 max-w-[7px] rounded-t bg-brand-600" style={{ height: `${Math.max(d.productViews > 0 ? 4 : 1.5, Math.round((d.productViews / maxTraffic) * 100))}%` }} />
                </div>
                <span className="hidden text-[9px] font-semibold text-ink-400 sm:block">{d.label.split(" ")[0]}</span>
              </div>
            ))}
          </div>
          <p className="mt-3 text-[11px] text-ink-400">Site page views are tracked automatically across storefront pages. Product views also power each product&apos;s report.</p>
        </section>

        {/* Conversion funnel */}
        <section className="card min-w-0 p-5">
          <h2 className="text-base font-extrabold text-ink-900">Conversion funnel — 30 days</h2>
          <p className="text-xs text-ink-500">From first page visit to completed purchase</p>
          <ul className="mt-4 space-y-3">
            {funnel.map((step, i) => {
              const prev = i > 0 ? funnel[i - 1].value : null;
              const stepRate = prev && prev > 0 ? Math.round((step.value / prev) * 100) : null;
              return (
                <li key={step.label}>
                  <div className="mb-1 flex items-center justify-between gap-2 text-xs">
                    <span className="font-semibold text-ink-700">{step.label}</span>
                    <span className="shrink-0 text-ink-500">
                      <strong className="font-extrabold text-ink-900">{formatNumber(step.value)}</strong>
                      {stepRate !== null ? ` · ${stepRate}% of previous` : ""}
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

      {/* Alerts */}
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
          <div>
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <AlertTriangle className="h-4 w-4 text-amber-500" /> Automated alerts ({alerts.length})
            </h2>
            <p className="text-xs text-ink-500">Views without sales, loss-making products, missed supplier deadlines, out-of-stock bestsellers, returns and empty campaigns.</p>
          </div>
        </div>
        {alerts.length === 0 ? (
          <p className="p-5 text-sm text-ink-500">No alerts right now — nothing unusual in margins, stock, fulfilment or demand signals.</p>
        ) : (
          <ul className="divide-y divide-ink-100">
            {alerts.map((a, i) => (
              <li key={i}>
                <Link href={a.href} className="group flex items-start gap-3 px-5 py-3 transition hover:bg-ink-50/50">
                  <Badge tone={a.severity === "high" ? "danger" : a.severity === "medium" ? "warning" : "info"}>{a.severity}</Badge>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-ink-900 group-hover:text-brand-600">{a.title}</p>
                    <p className="text-xs leading-relaxed text-ink-500">{a.detail}</p>
                  </div>
                  <span className="mt-0.5 hidden shrink-0 text-xs font-bold text-brand-600 group-hover:inline">Act →</span>
                </Link>
              </li>
            ))}
          </ul>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Search demand */}
        <section className="card overflow-hidden">
          <div className="border-b border-ink-100 px-5 py-4">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <Search className="h-4 w-4 text-brand-600" /> Top searches (30 days)
            </h2>
            <p className="text-xs text-ink-500">What customers are looking for — and the terms returning zero results (sourcing opportunities).</p>
          </div>
          <div className="grid grid-cols-1 gap-0 md:grid-cols-2">
            <div className="border-b border-ink-100 p-4 md:border-b-0 md:border-r">
              <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-ink-400">Most searched</p>
              {topSearches.length === 0 ? (
                <p className="text-xs text-ink-500">No searches recorded yet.</p>
              ) : (
                <ul className="space-y-1.5">
                  {topSearches.map((s) => (
                    <li key={s.term} className="flex items-center justify-between gap-2 text-sm">
                      <span className="line-clamp-1 text-ink-700">{s.term}</span>
                      <span className="shrink-0 text-xs font-bold text-ink-900">
                        {s._count._all}
                        <span className="ml-1 font-normal text-ink-400">({s._sum.resultCount ?? 0} results)</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="p-4">
              <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-amber-600">Zero-result searches</p>
              {zeroSearches.length === 0 ? (
                <p className="text-xs text-ink-500">No zero-result searches in the last 30 days — great catalogue coverage.</p>
              ) : (
                <ul className="flex flex-wrap gap-1.5">
                  {zeroSearches.map((s) => (
                    <li key={s.term} className="rounded-full bg-amber-50 px-2.5 py-1 text-xs font-semibold text-amber-900">
                      {s.term} <span className="text-amber-700/70">×{s._count._all}</span>
                    </li>
                  ))}
                </ul>
              )}
              <p className="mt-3 text-[11px] leading-relaxed text-ink-400">Consider sourcing or adding products for repeated zero-result searches.</p>
            </div>
          </div>
        </section>

        {/* Event mix */}
        <section className="card overflow-hidden">
          <div className="border-b border-ink-100 px-5 py-4">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <BarChart3 className="h-4 w-4 text-brand-600" /> Customer events (30 days)
            </h2>
            <p className="text-xs text-ink-500">Funnel signals captured across the storefront</p>
          </div>
          {eventsByType.length === 0 ? (
            <div className="p-5">
              <EmptyState icon={<Activity className="h-5 w-5" />} title="No analytics events yet" description="Events are recorded as customers browse, search and add products to cart." />
            </div>
          ) : (
            <ul className="space-y-3 p-5">
              {eventsByType.map((e) => (
                <li key={e.type}>
                  <div className="mb-1 flex items-center justify-between text-xs">
                    <span className="font-semibold text-ink-700">{EVENT_LABEL[e.type] ?? e.type.replace(/_/g, " ")}</span>
                    <span className="font-extrabold text-ink-900">{formatNumber(e._count._all)}</span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-ink-100">
                    <div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.max(2, Math.round((e._count._all / maxEvent) * 100))}%` }} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.4fr_1fr]">
        {/* Product interest */}
        <section className="card overflow-hidden">
          <div className="border-b border-ink-100 px-5 py-4">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <Eye className="h-4 w-4 text-brand-600" /> Product interest vs sales
            </h2>
            <p className="text-xs text-ink-500">Most viewed active products — high views with low sales signal a pricing, photo or copy problem.</p>
          </div>
          {topViewed.length === 0 ? (
            <p className="p-5 text-sm text-ink-500">No active products yet.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[700px] text-sm">
                <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                  <tr>
                    <th className="px-5 py-3">Product</th>
                    <th className="px-3 py-3 text-right">Views</th>
                    <th className="px-3 py-3 text-right">Sales</th>
                    <th className="px-3 py-3 text-right">View → sale</th>
                    <th className="px-3 py-3 text-right">Wishlisted</th>
                    <th className="px-3 py-3 text-right">Price</th>
                    <th className="px-5 py-3 text-right">Report</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {topViewed.map((p) => {
                    const cvr = p.viewCount > 0 ? (p.salesCount / p.viewCount) * 100 : 0;
                    const concern = p.viewCount >= 20 && p.salesCount === 0;
                    return (
                      <tr key={p.id} className="hover:bg-ink-50/40">
                        <td className="px-5 py-3">
                          <Link href={`/admin/products/${p.id}`} className="line-clamp-1 font-bold text-ink-900 hover:text-brand-600">
                            {p.name}
                          </Link>
                          <p className="text-[11px] text-ink-500">
                            {p.category.name} · stock {p.stock}
                          </p>
                        </td>
                        <td className="px-3 py-3 text-right font-bold text-ink-900">{formatNumber(p.viewCount)}</td>
                        <td className="px-3 py-3 text-right text-ink-700">{p.salesCount}</td>
                        <td className="px-3 py-3 text-right">
                          <span className={concern ? "font-bold text-amber-600" : "font-semibold text-ink-700"}>{cvr.toFixed(1)}%</span>
                        </td>
                        <td className="px-3 py-3 text-right text-ink-600">{p.wishlistCount}</td>
                        <td className="px-3 py-3 text-right font-semibold text-ink-900">{formatKES(p.priceCents)}</td>
                        <td className="px-5 py-3 text-right">
                          <Link href={`/admin/products/${p.id}/analytics`} className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700">
                            Analytics <ArrowRight className="h-3 w-3" />
                          </Link>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="space-y-6">
          {/* Top pages */}
          <section className="card overflow-hidden">
            <div className="border-b border-ink-100 px-5 py-4">
              <h2 className="text-base font-extrabold text-ink-900">Most visited pages (30 days)</h2>
              <p className="text-xs text-ink-500">Storefront pages ranked by page views</p>
            </div>
            {site.topPages.length === 0 ? (
              <p className="p-5 text-sm text-ink-500">Page views will appear here as customers browse the storefront.</p>
            ) : (
              <ul className="divide-y divide-ink-100">
                {site.topPages.map((p, i) => (
                  <li key={p.path} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink-100 text-[11px] font-extrabold text-ink-700">{i + 1}</span>
                    <a href={p.path} target="_blank" rel="noopener noreferrer" className="min-w-0 flex-1 truncate font-semibold text-ink-800 hover:text-brand-600">
                      {p.path}
                    </a>
                    <span className="shrink-0 text-xs font-bold text-ink-900">{formatNumber(p.views)} views</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Reseller leaderboard */}
          <section className="card overflow-hidden">
            <div className="border-b border-ink-100 px-5 py-4">
              <h2 className="text-base font-extrabold text-ink-900">Reseller performance</h2>
              <p className="text-xs text-ink-500">Top approved resellers by cleared sales</p>
            </div>
            {leaderboard.length === 0 ? (
              <p className="p-5 text-sm text-ink-500">No reseller sales yet.</p>
            ) : (
              <ul className="divide-y divide-ink-100">
                {leaderboard.map((r) => (
                  <li key={r.id} className="flex items-center gap-3 px-5 py-2.5 text-sm">
                    <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-ink-100 text-[11px] font-extrabold text-ink-700">{r.rank}</span>
                    <div className="min-w-0 flex-1">
                      <p className="line-clamp-1 font-bold text-ink-900">{r.displayName}</p>
                      <p className="font-mono text-[10px] text-ink-400">
                        {r.code} · {r.county}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs font-bold text-ink-900">{r.totalSales} sales</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Coupon performance */}
          <section className="card overflow-hidden">
            <div className="border-b border-ink-100 px-5 py-4">
              <h2 className="text-base font-extrabold text-ink-900">Coupon performance</h2>
              <p className="text-xs text-ink-500">Redemptions and total discount given</p>
            </div>
            {coupons.length === 0 ? (
              <p className="p-5 text-sm text-ink-500">No coupons created yet.</p>
            ) : (
              <ul className="divide-y divide-ink-100">
                {coupons.map((c) => {
                  const discount = c.redemptions.reduce((s, r) => s + r.discountCents, 0);
                  return (
                    <li key={c.id} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                      <div>
                        <span className="rounded-md bg-ink-900 px-1.5 py-0.5 font-mono text-[11px] font-bold text-white">{c.code}</span>
                        <span className="ml-2 text-xs text-ink-500">
                          {c.type === "PERCENT" ? `${c.value}% off` : c.type === "FIXED" ? `${formatKES(c.value)} off` : "Free delivery"}
                        </span>
                      </div>
                      <div className="shrink-0 text-right text-xs">
                        <span className="font-bold text-ink-900">
                          {c.usedCount}
                          {c.usageLimit ? ` / ${c.usageLimit}` : ""} used
                        </span>
                        <span className="block text-[10px] text-ink-400">{formatKES(discount)} discount given</span>
                      </div>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>
        </div>
      </div>

      <p className="text-[11px] text-ink-400">
        Conversion rate compares purchases with product views over the last 30 days. Revenue and profit are based on paid orders.
      </p>
    </div>
  );
}

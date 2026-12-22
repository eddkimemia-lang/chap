import Link from "next/link";
import {
  AlertTriangle,
  ArrowRight,
  Banknote,
  Boxes,
  ClipboardList,
  Clock,
  FileText,
  LifeBuoy,
  Megaphone,
  Package,
  Percent,
  Receipt,
  ShoppingCart,
  Store,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { formatKES, formatNumber } from "@/lib/money";
import { formatDate, timeAgo } from "@/lib/utils";
import { getAdminDashboard, getBiAlerts } from "@/modules/analytics/service";
import { orderStatusLabel, orderStatusTone, paymentStatusLabel, paymentStatusTone } from "@/lib/status";
import { PageHeader, StatCard, Notice } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";

export const metadata = { title: "Dashboard" };

export default async function AdminDashboardPage() {
  const user = await requireRole(STAFF_ROLES, "/admin");
  const [dash, alerts] = await Promise.all([getAdminDashboard(), getBiAlerts()]);
  const { metrics: m, queues: q } = dash;
  const maxDay = Math.max(...dash.days.map((d) => d.revenueCents), 1);
  const highAlerts = alerts.filter((a) => a.severity === "high");

  const queueCards = [
    { label: "Payments to confirm", value: q.pendingConfirmCount, href: "/admin/orders?requires=confirm", icon: <Receipt className="h-4 w-4" />, tone: "warning" as const },
    { label: "Product submissions", value: q.pendingProducts, href: "/admin/submissions", icon: <ClipboardList className="h-4 w-4" />, tone: "brand" as const },
    { label: "Supplier applications", value: q.pendingSuppliers, href: "/admin/suppliers?status=PENDING", icon: <Store className="h-4 w-4" />, tone: "info" as const },
    { label: "Reseller applications", value: q.pendingResellers, href: "/admin/resellers?status=PENDING", icon: <Users className="h-4 w-4" />, tone: "info" as const },
    { label: "Payout requests", value: q.pendingPayoutsCount, href: "/admin/payouts?status=REQUESTED", icon: <Banknote className="h-4 w-4" />, tone: "warning" as const },
    { label: "Open support tickets", value: q.openTickets, href: "/admin/support", icon: <LifeBuoy className="h-4 w-4" />, tone: "danger" as const },
    { label: "New B2B quote requests", value: q.newQuotes, href: "/admin/quotes", icon: <FileText className="h-4 w-4" />, tone: "brand" as const },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Business overview"
        description={`Live figures computed from your store data · ${user.name.split(" ")[0]}, here's what needs attention today.`}
        actions={
          <>
            <Link href="/admin/products/new" className={buttonClasses("primary", "sm")}>
              <Package className="h-4 w-4" /> New product
            </Link>
            <Link href="/admin/campaigns/new" className={buttonClasses("outline", "sm")}>
              <Megaphone className="h-4 w-4" /> New campaign
            </Link>
          </>
        }
      />

      {highAlerts.length > 0 && (
        <Notice tone="danger" title={`${highAlerts.length} high-priority alert${highAlerts.length === 1 ? "" : "s"} need attention`}>
          <ul className="mt-1 space-y-1">
            {highAlerts.slice(0, 3).map((a, i) => (
              <li key={i}>
                <Link href={a.href} className="font-semibold underline decoration-danger/40 underline-offset-2 hover:no-underline">
                  {a.title}
                </Link>{" "}
                — {a.detail}
              </li>
            ))}
          </ul>
        </Notice>
      )}

      {/* Money metrics */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Revenue (paid orders)" value={formatKES(m.revenueCents)} hint={`${m.paidOrders} paid order${m.paidOrders === 1 ? "" : "s"} · Net ${formatKES(m.netRevenueCents)} after refunds`} icon={<TrendingUp className="h-5 w-5" />} tone="success" />
        <StatCard label="Gross profit" value={formatKES(m.grossProfitCents)} hint={`${m.grossMarginPct.toFixed(1)}% margin · COGS ${formatKES(m.cogsCents)}`} icon={<Percent className="h-5 w-5" />} tone="brand" />
        <StatCard label="Contribution profit" value={formatKES(m.contributionProfitCents)} hint={`After ${formatKES(m.commissionsCents)} commissions & ${formatKES(m.paymentFeesCents)} payment fees`} icon={<Wallet className="h-5 w-5" />} tone={m.contributionProfitCents >= 0 ? "success" : "danger"} />
        <StatCard label="Average order value" value={formatKES(m.aovCents)} hint={`GMV ${formatKES(m.gmvCents)} (excl. cancelled) · ${m.totalOrders} total orders`} icon={<ShoppingCart className="h-5 w-5" />} tone="info" />
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Conversion rate (30d)" value={`${m.conversionRatePct.toFixed(2)}%`} hint={`${formatNumber(m.purchaseEvents30)} purchases from ${formatNumber(m.viewEvents30)} product views`} tone="brand" icon={<TrendingUp className="h-5 w-5" />} />
        <StatCard label="Refund rate" value={`${m.refundRatePct.toFixed(1)}%`} hint={`${formatKES(m.refundsCents)} refunded · ${m.cancelledOrders} cancelled orders`} tone={m.refundRatePct > 5 ? "warning" : "default"} icon={<Receipt className="h-5 w-5" />} />
        <StatCard label="Live catalogue" value={`${m.activeProductsCount} active`} hint={`${m.customersCount} customers · ${m.pendingSubOrders} supplier sub-orders in progress`} tone="info" icon={<Package className="h-5 w-5" />} />
        <StatCard label="Pending payouts" value={formatKES(q.pendingPayoutsCents)} hint={`${q.pendingPayoutsCount} request${q.pendingPayoutsCount === 1 ? "" : "s"} awaiting finance`} tone="warning" icon={<Banknote className="h-5 w-5" />} />
      </div>

      {/* Queues */}
      <section>
        <h2 className="mb-3 text-sm font-extrabold uppercase tracking-wider text-ink-500">Work queues</h2>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4 2xl:grid-cols-7">
          {queueCards.map((c) => (
            <Link key={c.href} href={c.href} className="card group flex items-center gap-3 p-3.5 transition hover:border-brand-200 hover:shadow-pop">
              <span className={`grid h-9 w-9 shrink-0 place-items-center rounded-xl ${c.value > 0 ? "bg-brand-50 text-brand-600" : "bg-ink-50 text-ink-400"}`}>{c.icon}</span>
              <div className="min-w-0">
                <p className="text-lg font-black leading-none text-ink-900">{c.value}</p>
                <p className="mt-1 text-[11px] font-semibold leading-tight text-ink-500">{c.label}</p>
              </div>
              <ArrowRight className="ml-auto h-3.5 w-3.5 shrink-0 text-ink-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
            </Link>
          ))}
        </div>
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.5fr_1fr]">
        {/* Revenue trend */}
        <section className="card p-5">
          <div className="flex flex-wrap items-end justify-between gap-2">
            <div>
              <h2 className="text-base font-extrabold text-ink-900">Revenue — last 14 days</h2>
              <p className="text-xs text-ink-500">Paid orders only · hover a bar for the day&apos;s total</p>
            </div>
            <p className="text-sm font-extrabold text-ink-900">
              {formatKES(dash.days.reduce((s, d) => s + d.revenueCents, 0))} <span className="text-xs font-semibold text-ink-400">14-day total</span>
            </p>
          </div>
          <div className="mt-5 flex h-44 items-end gap-1.5 sm:gap-2">
            {dash.days.map((d) => (
              <div key={d.date} className="group flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1.5">
                <span className="pointer-events-none hidden whitespace-nowrap rounded-lg bg-ink-950 px-2 py-1 text-[10px] font-bold text-white group-hover:block">
                  {formatKES(d.revenueCents)} · {d.orders} order{d.orders === 1 ? "" : "s"}
                </span>
                <div
                  className="w-full rounded-t-md bg-brand-600 transition group-hover:bg-brand-700"
                  style={{ height: `${Math.max(d.revenueCents > 0 ? 4 : 1.5, Math.round((d.revenueCents / maxDay) * 100))}%` }}
                  title={`${d.label}: ${formatKES(d.revenueCents)}`}
                />
                <span className="hidden text-[9px] font-semibold text-ink-400 sm:block">{d.label.split(" ")[0]}</span>
              </div>
            ))}
          </div>
        </section>

        {/* BI alerts */}
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
            <div>
              <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
                <AlertTriangle className="h-4 w-4 text-amber-500" /> Business intelligence alerts
              </h2>
              <p className="text-xs text-ink-500">Computed from real sales, stock and search data</p>
            </div>
            <Link href="/admin/analytics" className="text-xs font-bold text-brand-600 hover:text-brand-700">
              Analytics →
            </Link>
          </div>
          {alerts.length === 0 ? (
            <p className="p-5 text-sm text-ink-500">No alerts right now — margins, stock and fulfilment look healthy.</p>
          ) : (
            <ul className="max-h-[340px] divide-y divide-ink-100 overflow-y-auto">
              {alerts.slice(0, 12).map((a, i) => (
                <li key={i} className="px-5 py-3">
                  <Link href={a.href} className="group block">
                    <div className="flex items-start justify-between gap-2">
                      <p className="text-sm font-bold text-ink-900 group-hover:text-brand-600">{a.title}</p>
                      <Badge tone={a.severity === "high" ? "danger" : a.severity === "medium" ? "warning" : "info"}>{a.severity}</Badge>
                    </div>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{a.detail}</p>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.5fr_1fr]">
        {/* Recent orders */}
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
            <div>
              <h2 className="text-base font-extrabold text-ink-900">Recent orders</h2>
              <p className="text-xs text-ink-500">Latest activity across the store</p>
            </div>
            <Link href="/admin/orders" className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700">
              All orders <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {dash.recentOrders.length === 0 ? (
            <p className="p-5 text-sm text-ink-500">No orders yet. Orders will appear here the moment a customer checks out.</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[600px] text-sm">
                <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                  <tr>
                    <th className="px-5 py-3">Order</th>
                    <th className="px-3 py-3">Customer</th>
                    <th className="px-3 py-3 text-right">Total</th>
                    <th className="px-3 py-3">Payment</th>
                    <th className="px-5 py-3">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {dash.recentOrders.map((o) => (
                    <tr key={o.id} className="hover:bg-ink-50/40">
                      <td className="px-5 py-3">
                        <Link href={`/admin/orders/${o.id}`} className="font-mono text-xs font-bold text-brand-600 hover:underline">
                          {o.orderNumber}
                        </Link>
                        <p className="text-[11px] text-ink-400">{timeAgo(o.createdAt)}</p>
                      </td>
                      <td className="px-3 py-3 text-xs text-ink-600">{o.email}</td>
                      <td className="px-3 py-3 text-right font-bold text-ink-900">{formatKES(o.totalCents)}</td>
                      <td className="px-3 py-3">
                        <Badge tone={paymentStatusTone[o.paymentStatus]}>{paymentStatusLabel[o.paymentStatus]}</Badge>
                      </td>
                      <td className="px-5 py-3">
                        <Badge tone={orderStatusTone[o.status]}>{orderStatusLabel[o.status]}</Badge>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Stock + payments */}
        <div className="space-y-6">
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
              <div>
                <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
                  <Boxes className="h-4 w-4 text-brand-600" /> Low stock
                </h2>
                <p className="text-xs text-ink-500">Active products at or below their low-stock threshold</p>
              </div>
              <Link href="/admin/inventory" className="text-xs font-bold text-brand-600 hover:text-brand-700">
                Inventory →
              </Link>
            </div>
            {dash.lowStock.length === 0 ? (
              <p className="p-5 text-sm text-ink-500">All active products are above their low-stock threshold.</p>
            ) : (
              <ul className="divide-y divide-ink-100">
                {dash.lowStock.map((p) => (
                  <li key={p.id} className="flex items-center justify-between gap-3 px-5 py-2.5">
                    <Link href={`/admin/products/${p.id}`} className="line-clamp-1 text-sm font-semibold text-ink-800 hover:text-brand-600">
                      {p.name}
                    </Link>
                    <Badge tone={p.stock === 0 ? "danger" : "warning"}>
                      {p.stock} left · alert at {p.lowStockAt}
                    </Badge>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card overflow-hidden">
            <div className="border-b border-ink-100 px-5 py-4">
              <h2 className="text-base font-extrabold text-ink-900">Supplier performance</h2>
              <p className="text-xs text-ink-500">Fulfilment score & on-time rate</p>
            </div>
            {dash.suppliers.length === 0 ? (
              <p className="p-5 text-sm text-ink-500">No approved suppliers yet.</p>
            ) : (
              <ul className="divide-y divide-ink-100">
                {dash.suppliers.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 px-5 py-2.5">
                    <div className="min-w-0">
                      <p className="line-clamp-1 text-sm font-bold text-ink-900">{s.businessName}</p>
                      <p className="text-[11px] text-ink-500">
                        {s._count.products} products · {s._count.subOrders} sub-orders
                      </p>
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-extrabold text-ink-900">{s.fulfilmentScore.toFixed(0)}/100</p>
                      <p className="text-[11px] text-ink-500">{s.onTimeRate.toFixed(0)}% on time</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        <section className="card overflow-hidden">
          <div className="border-b border-ink-100 px-5 py-4">
            <h2 className="text-base font-extrabold text-ink-900">Top products by revenue</h2>
            <p className="text-xs text-ink-500">Paid orders · revenue and estimated gross profit</p>
          </div>
          {dash.topProducts.length === 0 ? (
            <p className="p-5 text-sm text-ink-500">Product performance appears once orders are paid.</p>
          ) : (
            <ul className="divide-y divide-ink-100">
              {dash.topProducts.map((p) => (
                <li key={p.productId} className="flex items-center justify-between gap-3 px-5 py-3">
                  <div className="min-w-0">
                    <p className="line-clamp-1 text-sm font-bold text-ink-900">{p.name}</p>
                    <p className="text-[11px] text-ink-500">{p.units} units sold</p>
                  </div>
                  <div className="text-right">
                    <p className="text-sm font-extrabold text-ink-900">{formatKES(p.revenueCents)}</p>
                    <p className={`text-[11px] font-semibold ${p.profitCents >= 0 ? "text-emerald-600" : "text-red-600"}`}>profit {formatKES(p.profitCents)}</p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="card overflow-hidden">
          <div className="border-b border-ink-100 px-5 py-4">
            <h2 className="text-base font-extrabold text-ink-900">Top categories & resellers</h2>
            <p className="text-xs text-ink-500">Where the revenue and referrals come from</p>
          </div>
          <div className="grid grid-cols-1 gap-0 sm:grid-cols-2">
            <div className="border-b border-ink-100 p-4 sm:border-b-0 sm:border-r">
              <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-ink-400">Categories</p>
              {dash.topCategories.length === 0 ? (
                <p className="text-xs text-ink-500">No paid orders yet.</p>
              ) : (
                <ul className="space-y-2">
                  {dash.topCategories.map((c) => (
                    <li key={c.categoryId} className="flex items-center justify-between gap-2 text-sm">
                      <span className="line-clamp-1 font-semibold text-ink-800">{c.name}</span>
                      <span className="shrink-0 font-bold text-ink-900">{formatKES(c.revenueCents)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <div className="p-4">
              <p className="mb-2 text-[11px] font-extrabold uppercase tracking-wider text-ink-400">Resellers</p>
              {dash.resellers.length === 0 ? (
                <p className="text-xs text-ink-500">No reseller sales yet.</p>
              ) : (
                <ul className="space-y-2">
                  {dash.resellers.map((r) => (
                    <li key={r.id} className="flex items-center justify-between gap-2 text-sm">
                      <span className="min-w-0">
                        <span className="line-clamp-1 font-semibold text-ink-800">{r.user.name}</span>
                        <span className="block font-mono text-[10px] text-ink-400">{r.code}</span>
                      </span>
                      <span className="shrink-0 text-right font-bold text-ink-900">
                        {r.totalSales} <span className="text-[10px] font-semibold text-ink-400">sales</span>
                      </span>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </div>
        </section>
      </div>

      <p className="text-center text-[11px] text-ink-400">Figures updated live on {formatDate(new Date(), true)}.</p>
    </div>
  );
}

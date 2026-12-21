import Link from "next/link";
import { ArrowRight, Gift, Heart, LifeBuoy, Package, PlusCircle, Sparkles, Star } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { formatKES } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { orderStatusLabel, orderStatusTone, paymentStatusLabel, paymentStatusTone } from "@/lib/status";
import { TIER_LABEL, earnMultiplierForTier, getOrCreateLoyaltyAccount, tierForLifetimeSpent } from "@/modules/loyalty/service";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";

export default async function AccountDashboardPage() {
  const user = await requireUser("/account");
  const [orders, orderCount, wishlistCount, openTickets, loyalty, settings] = await Promise.all([
    db.order.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      take: 5,
      include: { items: { select: { id: true, name: true, quantity: true, imageUrl: true } } },
    }),
    db.order.count({ where: { userId: user.id } }),
    db.wishlistItem.count({ where: { userId: user.id } }),
    db.supportTicket.count({ where: { userId: user.id, status: { in: ["OPEN", "IN_PROGRESS"] } } }),
    getOrCreateLoyaltyAccount(user.id),
    getSettings(),
  ]);

  const tier = tierForLifetimeSpent(loyalty.lifetimeSpentCents, settings);
  const multiplier = earnMultiplierForTier(tier, settings);
  const nextTier = tier === "STARTER" ? "PLUS" : tier === "PLUS" ? "VIP" : null;
  const nextThreshold = nextTier === "PLUS" ? settings.tierPlusCents : nextTier === "VIP" ? settings.tierVipCents : null;
  const progress = nextThreshold ? Math.min(100, Math.round((loyalty.lifetimeSpentCents / nextThreshold) * 100)) : 100;

  const stats = [
    { label: "Orders placed", value: orderCount.toLocaleString(), icon: <Package className="h-5 w-5" />, href: "/account/orders", tint: "bg-brand-50 text-brand-600" },
    { label: "Loyalty points", value: loyalty.points.toLocaleString(), icon: <Gift className="h-5 w-5" />, href: "/account/loyalty", tint: "bg-amber-50 text-amber-700" },
    { label: "Wishlist items", value: wishlistCount.toLocaleString(), icon: <Heart className="h-5 w-5" />, href: "/account/wishlist", tint: "bg-red-50 text-red-600" },
    { label: "Open tickets", value: openTickets.toLocaleString(), icon: <LifeBuoy className="h-5 w-5" />, href: "/account/support", tint: "bg-sky-50 text-sky-600" },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-ink-900">Hi {user.name.split(" ")[0]}</h1>
          <p className="mt-1 text-sm text-ink-500">Welcome back to CHAP. Here&apos;s what&apos;s happening with your account.</p>
        </div>
        <Link href="/products" className={buttonClasses("primary", "md")}>
          <PlusCircle className="h-4 w-4" /> Continue shopping
        </Link>
      </div>

      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {stats.map((s) => (
          <Link key={s.label} href={s.href} className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:border-brand-200">
            <span className={`grid h-10 w-10 place-items-center rounded-xl ${s.tint}`}>{s.icon}</span>
            <p className="mt-3 text-2xl font-black tracking-tight text-ink-900">{s.value}</p>
            <p className="text-xs font-semibold text-ink-500">{s.label}</p>
          </Link>
        ))}
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_340px]">
        {/* Recent orders */}
        <section className="rounded-2xl border border-ink-100 bg-white shadow-card">
          <div className="flex items-center justify-between gap-3 border-b border-ink-100 px-5 py-4">
            <h2 className="text-base font-extrabold text-ink-900">Recent orders</h2>
            <Link href="/account/orders" className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {orders.length === 0 ? (
            <div className="p-8 text-center">
              <Package className="mx-auto h-8 w-8 text-ink-300" />
              <p className="mt-2 text-sm font-semibold text-ink-700">You haven&apos;t placed any orders yet</p>
              <p className="mt-1 text-xs text-ink-500">When you order, you&apos;ll be able to track everything here.</p>
              <Link href="/deals" className={buttonClasses("primary", "sm", "mt-4")}>
                Shop Super Deals
              </Link>
            </div>
          ) : (
            <ul className="divide-y divide-ink-100">
              {orders.map((o) => (
                <li key={o.id} className="flex flex-wrap items-center gap-3 px-5 py-3.5">
                  <div className="flex -space-x-2">
                    {o.items.slice(0, 3).map((it) => (
                      <span key={it.id} className="h-10 w-10 overflow-hidden rounded-lg border-2 border-white bg-ink-50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={it.imageUrl ?? "/products/placeholder.svg"} alt={it.name} className="h-full w-full object-cover" />
                      </span>
                    ))}
                  </div>
                  <div className="min-w-0 flex-1">
                    <Link href={`/account/orders/${o.orderNumber}`} className="text-sm font-extrabold text-ink-900 hover:text-brand-600">
                      {o.orderNumber}
                    </Link>
                    <p className="text-xs text-ink-400">
                      {formatDate(o.createdAt)} · {o.items.reduce((s, i) => s + i.quantity, 0)} item(s)
                    </p>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <Badge tone={orderStatusTone[o.status]}>{orderStatusLabel[o.status]}</Badge>
                    <Badge tone={paymentStatusTone[o.paymentStatus]}>{paymentStatusLabel[o.paymentStatus]}</Badge>
                  </div>
                  <span className="w-24 text-right text-sm font-black text-ink-900">{formatKES(o.totalCents)}</span>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Loyalty card */}
        <aside className="space-y-4">
          <div className="relative overflow-hidden rounded-2xl bg-ink-950 p-5 text-white shadow-card">
            <div className="relative">
              <p className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest text-sun-300">
                <Star className="h-3 w-3" /> {TIER_LABEL[tier]} member
              </p>
              <p className="mt-3 text-3xl font-black tracking-tight">{loyalty.points.toLocaleString()} <span className="text-base font-bold text-ink-300">points</span></p>
              <p className="text-xs text-ink-300">Worth {formatKES(loyalty.points * settings.loyaltyPointValueCents)} in discounts</p>
              <div className="mt-4">
                <div className="flex justify-between text-[11px] text-ink-300">
                  <span>Earning {multiplier}× points per order</span>
                  {nextTier && nextThreshold ? (
                    <span>
                      {formatKES(Math.max(0, nextThreshold - loyalty.lifetimeSpentCents))} to {TIER_LABEL[nextTier]}
                    </span>
                  ) : (
                    <span>Top tier unlocked</span>
                  )}
                </div>
                <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/10">
                  <div className="h-full rounded-full bg-sun-500" style={{ width: `${progress}%` }} />
                </div>
              </div>
              <Link href="/account/loyalty" className={buttonClasses("sun", "sm", "mt-4 w-full")}>
                <Sparkles className="h-4 w-4" /> View rewards
              </Link>
            </div>
          </div>

          <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
            <h3 className="text-sm font-extrabold text-ink-900">Quick links</h3>
            <ul className="mt-3 space-y-1.5 text-sm">
              <li>
                <Link href="/track" className="flex items-center justify-between rounded-lg px-2 py-1.5 text-ink-600 hover:bg-ink-50 hover:text-ink-900">
                  Track an order <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </li>
              <li>
                <Link href="/account/support" className="flex items-center justify-between rounded-lg px-2 py-1.5 text-ink-600 hover:bg-ink-50 hover:text-ink-900">
                  Get help / open a ticket <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </li>
              <li>
                <Link href="/account/addresses" className="flex items-center justify-between rounded-lg px-2 py-1.5 text-ink-600 hover:bg-ink-50 hover:text-ink-900">
                  Manage delivery addresses <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </li>
              <li>
                <Link href="/resellers" className="flex items-center justify-between rounded-lg px-2 py-1.5 text-ink-600 hover:bg-ink-50 hover:text-ink-900">
                  Earn as a CHAP reseller <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  );
}

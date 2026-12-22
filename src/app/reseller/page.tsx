import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Award, Banknote, Clock, Link2, MousePointerClick, Percent, Share2, ShoppingBag, Target, Wallet } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { formatKES } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { absoluteUrl, SITE } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import { commissionStatusLabel, commissionStatusTone, resellerStatusLabel } from "@/lib/status";
import { getResellerLeaderboard, getResellerStats, resellerBadges } from "@/modules/resellers/service";
import { calculateCommissionCents } from "@/modules/commissions/service";
import { PageHeader, StatCard, Notice, EmptyState, Price } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { ShareTools } from "@/components/reseller/ShareTools";

export const metadata = { title: "Reseller Dashboard" };

export default async function ResellerDashboardPage() {
  const user = await requireRole(["RESELLER"], "/reseller");
  const reseller = await db.reseller.findUnique({ where: { userId: user.id } });
  if (!reseller) redirect("/resellers/register");

  const settings = await getSettings();
  const [stats, leaderboard, recentCommissions, topProducts] = await Promise.all([
    getResellerStats(reseller.id),
    getResellerLeaderboard(5),
    db.resellerCommission.findMany({
      where: { resellerId: reseller.id },
      orderBy: { createdAt: "desc" },
      take: 6,
      include: {
        order: { select: { orderNumber: true, status: true } },
        orderItem: { select: { name: true, quantity: true, imageUrl: true } },
      },
    }),
    db.product.findMany({
      where: { status: "ACTIVE" },
      orderBy: [{ salesCount: "desc" }, { createdAt: "desc" }],
      take: 4,
      select: {
        id: true,
        name: true,
        slug: true,
        priceCents: true,
        compareAtCents: true,
        resellerCommissionPct: true,
        images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
      },
    }),
  ]);

  const approved = reseller.status === "APPROVED";
  const availableCents = Math.max(0, stats.balance.approvedCents - stats.pendingWithdrawalsCents);
  const pendingCents = stats.balance.pendingCents + stats.balance.clearingCents;
  const badges = resellerBadges({ ordersCount: stats.ordersCount, totalSales: reseller.totalSales, conversionRate: stats.conversionRate });
  const referralLink = absoluteUrl(`/?ref=${reseller.code}`);
  const rank = leaderboard.findIndex((r) => r.id === reseller.id) + 1;

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Karibu, ${user.name.split(" ")[0]}`}
        description="Share CHAP products with your audience. Checkout, delivery and support are handled for you — you earn commission on every delivered sale."
        actions={
          <Link href="/reseller/products" className={buttonClasses("primary", "md")}>
            <Share2 className="h-4 w-4" /> Share products
          </Link>
        }
      />

      {reseller.status === "PENDING" && (
        <Notice tone="warning" title="Your reseller account is pending approval">
          Our team is reviewing your application. Commissions and withdrawals unlock once you&apos;re approved — you can already copy your link and start sharing.
        </Notice>
      )}
      {reseller.status === "REJECTED" && (
        <Notice tone="danger" title="Application not approved">
          Your reseller application was not approved. Contact <strong>support@chap.co.ke</strong> for feedback or to reapply.
        </Notice>
      )}
      {reseller.status === "SUSPENDED" && (
        <Notice tone="danger" title="Account suspended">
          Your reseller account is currently suspended. Please contact <strong>support@chap.co.ke</strong> to resolve this.
        </Notice>
      )}

      {/* Referral link */}
      <section className="card overflow-hidden">
        <div className="grid grid-cols-1 gap-0 md:grid-cols-[1fr_auto] md:items-center">
          <div className="p-5 sm:p-6">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-brand-600">Your personal referral link</p>
            <p className="mt-1 break-all rounded-xl bg-ink-50 px-3.5 py-2.5 font-mono text-sm font-bold text-ink-900">{referralLink}</p>
            <p className="mt-2 text-xs text-ink-500">
              Every click is tracked to your code <strong className="text-ink-800">{reseller.code}</strong> for {settings.resellerCookieDays} days (last click wins). Commissions
              clear after delivery and the {settings.returnWindowDays}-day return window.
            </p>
            <div className="mt-3">
              <ShareTools url={referralLink} title={`CHAP Super Deals — ${SITE.tagline}`} code={reseller.code} />
            </div>
          </div>
          <div className="flex items-center gap-4 border-t border-ink-100 bg-brand-700 p-5 text-white md:h-full md:border-l md:border-t-0 md:p-6">
            <span className="grid h-12 w-12 shrink-0 place-items-center rounded-2xl bg-white/15">
              <Award className="h-6 w-6" />
            </span>
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-white/70">Reseller code</p>
              <p className="text-xl font-black tracking-tight">{reseller.code}</p>
              <p className="text-xs text-white/80">
                {resellerStatusLabel[reseller.status]} · Level {reseller.level}
                {rank > 0 ? ` · #${rank} this month` : ""}
              </p>
            </div>
          </div>
        </div>
      </section>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard
          label="Available to withdraw"
          value={formatKES(availableCents)}
          hint={`${formatKES(stats.pendingWithdrawalsCents)} reserved for pending withdrawals`}
          icon={<Wallet className="h-5 w-5" />}
          tone="success"
        />
        <StatCard
          label="Clearing / pending"
          value={formatKES(pendingCents)}
          hint="Clears after delivery + return window"
          icon={<Clock className="h-5 w-5" />}
          tone="warning"
        />
        <StatCard label="Paid to date" value={formatKES(stats.balance.paidCents)} hint={`${stats.paidOrdersCount} paid order${stats.paidOrdersCount === 1 ? "" : "s"}`} icon={<Banknote className="h-5 w-5" />} tone="brand" />
        <StatCard
          label="Clicks → conversion"
          value={`${stats.conversionRate}%`}
          hint={`${stats.clicks} clicks · ${stats.convertedClicks} converted · ${stats.ordersCount} order${stats.ordersCount === 1 ? "" : "s"}`}
          icon={<MousePointerClick className="h-5 w-5" />}
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.5fr_1fr]">
        {/* Recent commissions */}
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
            <div>
              <h2 className="text-base font-extrabold text-ink-900">Recent commissions</h2>
              <p className="text-xs text-ink-500">Earned when your link leads to a delivered order</p>
            </div>
            <Link href="/reseller/commissions" className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {recentCommissions.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<Percent className="h-5 w-5" />}
                title="No commissions yet"
                description="Share a product link on WhatsApp, Facebook or TikTok. When a customer orders through your link, your commission appears here."
                action={
                  <Link href="/reseller/products" className={buttonClasses("primary", "sm")}>
                    <Link2 className="h-4 w-4" /> Get a product link
                  </Link>
                }
              />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                  <tr>
                    <th className="px-5 py-3">Product / Order</th>
                    <th className="px-3 py-3 text-right">Commission</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Date</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {recentCommissions.map((c) => (
                    <tr key={c.id}>
                      <td className="px-5 py-3">
                        <p className="line-clamp-1 font-bold text-ink-900">{c.orderItem.name}</p>
                        <p className="text-[11px] text-ink-500">
                          {c.order.orderNumber} · Qty {c.orderItem.quantity} · {c.rate}% rate
                        </p>
                      </td>
                      <td className="px-3 py-3 text-right font-bold text-ink-900">{formatKES(c.amountCents)}</td>
                      <td className="px-3 py-3">
                        <Badge tone={commissionStatusTone[c.status]}>{commissionStatusLabel[c.status]}</Badge>
                      </td>
                      <td className="px-5 py-3 text-right text-xs text-ink-500">{formatDate(c.createdAt)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Leaderboard + badges */}
        <div className="space-y-6">
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
              <div>
                <h2 className="text-base font-extrabold text-ink-900">Top resellers</h2>
                <p className="text-xs text-ink-500">Cleared sales this season</p>
              </div>
              <Link href="/reseller/leaderboard" className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700">
                Full board <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
            {leaderboard.length === 0 ? (
              <p className="p-5 text-sm text-ink-500">The leaderboard opens as soon as resellers start making sales.</p>
            ) : (
              <ol className="divide-y divide-ink-100">
                {leaderboard.map((r) => (
                  <li key={r.id} className={`flex items-center gap-3 px-5 py-3 ${r.id === reseller.id ? "bg-brand-50/60" : ""}`}>
                    <span
                      className={`grid h-7 w-7 shrink-0 place-items-center rounded-full text-xs font-extrabold ${
                        r.rank === 1 ? "bg-sun-500 text-white" : r.rank <= 3 ? "bg-ink-900 text-white" : "bg-ink-100 text-ink-600"
                      }`}
                    >
                      {r.rank}
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-ink-900">
                        {r.displayName} {r.id === reseller.id && <span className="text-brand-600">(you)</span>}
                      </p>
                      <p className="text-[11px] text-ink-500">
                        {r.county} · {r.totalClicks} clicks
                      </p>
                    </div>
                    <span className="text-sm font-extrabold text-ink-900">{r.totalSales} sales</span>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <Target className="h-4 w-4 text-brand-600" /> Achievement badges
            </h2>
            {badges.length === 0 ? (
              <p className="mt-1 text-xs text-ink-500">Your first tracked sale unlocks the First Sale badge. Keep sharing!</p>
            ) : (
              <ul className="mt-3 space-y-2">
                {badges.map((b) => (
                  <li key={b.label} className="flex items-start gap-2.5 rounded-xl bg-amber-50 px-3 py-2.5">
                    <Award className="mt-0.5 h-4 w-4 shrink-0 text-sun-600" />
                    <div>
                      <p className="text-sm font-extrabold text-ink-900">{b.label}</p>
                      <p className="text-[11px] text-ink-500">{b.description}</p>
                    </div>
                  </li>
                ))}
              </ul>
            )}
            <div className="mt-4 rounded-xl bg-ink-50 p-3 text-[11px] leading-relaxed text-ink-500">
              Next badges: <strong className="text-ink-700">Rising Seller</strong> (10+ orders), <strong className="text-ink-700">Top Promoter</strong> (25+ cleared orders),{" "}
              <strong className="text-ink-700">Conversion Pro</strong> (5%+ conversion).
            </div>
          </section>
        </div>
      </div>

      {/* Share-ready products */}
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
          <div>
            <h2 className="text-base font-extrabold text-ink-900">Popular products to share</h2>
            <p className="text-xs text-ink-500">Your commission is shown for each sale you refer</p>
          </div>
          <Link href="/reseller/products" className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700">
            All products <ArrowRight className="h-3.5 w-3.5" />
          </Link>
        </div>
        {topProducts.length === 0 ? (
          <div className="p-5 text-sm text-ink-500">No live products are available to share right now. Check back soon.</div>
        ) : (
          <div className="grid grid-cols-1 gap-4 p-5 sm:grid-cols-2 xl:grid-cols-4">
            {topProducts.map((p) => {
              const pct = p.resellerCommissionPct ?? settings.defaultResellerCommissionPct;
              const commission = calculateCommissionCents(p.priceCents, pct);
              const link = absoluteUrl(`/product/${p.slug}?ref=${reseller.code}`);
              return (
                <div key={p.id} className="flex flex-col rounded-2xl border border-ink-100 bg-white p-3">
                  <Link href={`/product/${p.slug}`} target="_blank" className="block aspect-square overflow-hidden rounded-xl bg-ink-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.images[0]?.url ?? "/products/placeholder.svg"} alt={p.name} className="h-full w-full object-cover transition hover:scale-[1.03]" />
                  </Link>
                  <Link href={`/product/${p.slug}`} target="_blank" className="mt-2.5 line-clamp-2 text-sm font-bold text-ink-900 hover:text-brand-600">
                    {p.name}
                  </Link>
                  <div className="mt-1">
                    <Price priceCents={p.priceCents} compareAtCents={p.compareAtCents} size="sm" />
                  </div>
                  <p className="mt-1.5 inline-flex items-center gap-1 text-xs font-extrabold text-emerald-700">
                    <Percent className="h-3.5 w-3.5" /> Earn {formatKES(commission)} ({pct}%)
                  </p>
                  <div className="mt-auto pt-3">
                    <ShareTools url={link} title={p.name} compact />
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Link href="/reseller/products" className="card flex items-center gap-3 p-4 transition hover:border-brand-200 hover:shadow-pop">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
            <ShoppingBag className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-ink-900">Product catalogue</p>
            <p className="text-xs text-ink-500">Grab links & commission rates</p>
          </div>
        </Link>
        <Link href="/reseller/payouts" className="card flex items-center gap-3 p-4 transition hover:border-brand-200 hover:shadow-pop">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
            <Wallet className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-ink-900">Withdraw earnings</p>
            <p className="text-xs text-ink-500">{formatKES(availableCents)} available · min {formatKES(settings.resellerMinPayoutCents)}</p>
          </div>
        </Link>
        <Link href="/reseller/leaderboard" className="card flex items-center gap-3 p-4 transition hover:border-brand-200 hover:shadow-pop">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-sun-50 text-sun-700">
            <Award className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-ink-900">Leaderboard & badges</p>
            <p className="text-xs text-ink-500">See where you rank this season</p>
          </div>
        </Link>
      </section>
    </div>
  );
}

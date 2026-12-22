import Link from "next/link";
import { ArrowRight, BadgeCheck, Clock, Gift, Share2, Ticket, Users } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { getReferralSummary } from "@/modules/referrals/service";
import { ShareTools } from "@/components/reseller/ShareTools";
import { PageHeader, StatCard, EmptyState, Notice } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";

export const metadata = { title: "Invite & earn" };

export default async function AccountReferralsPage() {
  const user = await requireUser("/account/referrals");
  const summary = await getReferralSummary(user.id);
  const { code, link, settings, stats, referrals } = summary;

  const [welcomeCoupon, referralJoined] = await Promise.all([
    user.welcomeCouponCode
      ? db.coupon.findUnique({
          where: { code: user.welcomeCouponCode },
          select: { code: true, type: true, value: true, minSubtotalCents: true, maxDiscountCents: true, endsAt: true, active: true, usedCount: true, usageLimit: true },
        })
      : Promise.resolve(null),
    db.referral.findUnique({ where: { referredUserId: user.id }, select: { id: true } }),
  ]);
  const welcomeAvailable = !!welcomeCoupon && welcomeCoupon.active && (!welcomeCoupon.endsAt || welcomeCoupon.endsAt.getTime() > Date.now()) && (welcomeCoupon.usageLimit == null || welcomeCoupon.usedCount < welcomeCoupon.usageLimit);
  const isReferred = !!referralJoined;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Invite friends & earn rewards"
        description={
          settings.enabled
            ? `Share CHAP with friends. They get ${settings.friendPct}% off their first order and you earn ${formatKES(settings.rewardCents)} when their first order is delivered.`
            : "The referral programme is temporarily paused by CHAP. Your existing referral links will resume when it is switched back on."
        }
      />

      {!settings.enabled && <Notice tone="warning" title="Referral programme paused">New referrals are not being accepted right now. Check back soon.</Notice>}

      {/* Referral hero */}
      <section className="relative overflow-hidden rounded-3xl bg-ink-950 p-6 text-white shadow-pop sm:p-8">
        <div className="pointer-events-none absolute -right-16 -top-20 h-64 w-64 rounded-full bg-brand-600/40 blur-3xl" />
        <div className="pointer-events-none absolute -bottom-24 right-28 h-56 w-56 rounded-full bg-sun-500/20 blur-3xl" />
        <div className="relative grid gap-6 lg:grid-cols-[1.15fr_1fr] lg:items-center">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-sun-300">
              <Gift className="h-3.5 w-3.5" /> Give {settings.friendPct}% off · Get {formatKES(settings.rewardCents)}
            </span>
            <h2 className="mt-3 text-2xl font-black leading-tight tracking-tight sm:text-3xl">
              Share your link. <span className="text-sun-400">Earn rewards.</span>
            </h2>
            <p className="mt-2 max-w-lg text-sm leading-relaxed text-ink-200">
              Friends who join with your link get <strong className="text-white">{settings.friendPct}% off</strong> their first order. When their first order is delivered, we&apos;ll send you a{" "}
              <strong className="text-white">{formatKES(settings.rewardCents)} coupon</strong> (minimum spend {formatKES(settings.rewardMinSpendCents)}).
            </p>
            <div className="mt-4 flex flex-wrap gap-x-4 gap-y-1.5 text-xs font-semibold text-ink-300">
              <span className="inline-flex items-center gap-1.5"><BadgeCheck className="h-3.5 w-3.5 text-emerald-400" /> Personal code {code}</span>
              <span className="inline-flex items-center gap-1.5"><Clock className="h-3.5 w-3.5 text-sun-300" /> Reward valid for {settings.rewardExpiryDays} days</span>
            </div>
          </div>

          <div className="rounded-2xl border border-white/10 bg-white/5 p-4 backdrop-blur-sm">
            <p className="text-[11px] font-extrabold uppercase tracking-widest text-ink-300">Your referral link</p>
            <div className="mt-2 flex items-center gap-2 rounded-xl bg-ink-900/80 px-3 py-2.5">
              <Share2 className="h-4 w-4 shrink-0 text-brand-300" />
              <span className="min-w-0 flex-1 truncate font-mono text-xs text-ink-200" title={link}>
                {link}
              </span>
            </div>
            <div className="mt-3 rounded-xl bg-white p-2.5">
              <ShareTools
                url={link}
                title={`Get ${settings.friendPct}% off your first order on CHAP Super Deals`}
                code={code}
                codeTitle="Copy your referral code"
              />
            </div>
            <p className="mt-2 text-[11px] leading-relaxed text-ink-400">
              Friends can also enter code <strong className="font-mono text-ink-200">{code}</strong> on the sign-up page if they don&apos;t use the link.
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Friends joined" value={stats.total} hint="Accounts created with your link" icon={<Users className="h-5 w-5" />} tone="brand" />
        <StatCard label="Awaiting first order" value={stats.pending} hint="Rewards unlock when their first order is delivered" icon={<Clock className="h-5 w-5" />} tone={stats.pending > 0 ? "warning" : "default"} />
        <StatCard label="Rewards earned" value={stats.rewarded} hint="Delivered referrals rewarded" icon={<BadgeCheck className="h-5 w-5" />} tone="success" />
        <StatCard label="Total reward value" value={formatKES(stats.totalRewardCents)} hint="Coupons issued for your referrals" icon={<Gift className="h-5 w-5" />} tone="info" />
      </div>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          {/* Referral list */}
          <section className="card overflow-hidden">
            <div className="border-b border-ink-100 px-5 py-4">
              <h2 className="text-base font-extrabold text-ink-900">Your referrals ({referrals.length})</h2>
              <p className="text-xs text-ink-500">Newest first. Rewards are issued automatically once your friend&apos;s first order is delivered.</p>
            </div>
            {referrals.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<Users className="h-5 w-5" />}
                  title="No referrals yet"
                  description="Share your link on WhatsApp, Facebook or X. When a friend joins and their first order is delivered, your reward appears here."
                />
              </div>
            ) : (
              <ul className="divide-y divide-ink-100">
                {referrals.map((r) => (
                  <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3.5">
                    <div className="min-w-0">
                      <p className="text-sm font-bold text-ink-900">{r.friendName}</p>
                      <p className="text-[11px] text-ink-500">
                        Joined {formatDate(r.joinedAt, true)}
                        {r.rewardedAt ? ` · reward issued ${formatDate(r.rewardedAt)}` : ""}
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-2">
                      {r.status === "REWARDED" ? (
                        <>
                          <Badge tone="success">Reward earned</Badge>
                          {r.rewardCouponCode && (
                            <span className="rounded-lg bg-ink-900 px-2 py-1 font-mono text-[11px] font-extrabold tracking-wider text-white">{r.rewardCouponCode}</span>
                          )}
                        </>
                      ) : r.status === "CANCELLED" ? (
                        <Badge tone="neutral">Cancelled</Badge>
                      ) : (
                        <Badge tone="warning">Waiting for first delivery</Badge>
                      )}
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Reward coupons */}
          {referrals.some((r) => r.status === "REWARDED" && r.rewardCouponCode) && (
            <section className="card overflow-hidden">
              <div className="border-b border-ink-100 px-5 py-4">
                <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
                  <Ticket className="h-4 w-4 text-brand-600" /> Your reward coupons
                </h2>
                <p className="text-xs text-ink-500">Enter these codes at checkout. Each coupon is single-use and valid for {settings.rewardExpiryDays} days from issue.</p>
              </div>
              <ul className="divide-y divide-ink-100">
                {referrals
                  .filter((r) => r.status === "REWARDED" && r.rewardCouponCode)
                  .map((r) => (
                    <li key={r.id} className="flex flex-wrap items-center justify-between gap-3 px-5 py-3">
                      <div>
                        <span className="rounded-lg bg-ink-900 px-2 py-1 font-mono text-xs font-extrabold tracking-wider text-white">{r.rewardCouponCode}</span>
                        <p className="mt-1 text-[11px] text-ink-500">
                          {formatKES(r.rewardCents)} off · min. spend {formatKES(settings.rewardMinSpendCents)} · for inviting {r.friendName}
                        </p>
                      </div>
                      <Link href="/products" className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700">
                        Shop now <ArrowRight className="h-3.5 w-3.5" />
                      </Link>
                    </li>
                  ))}
              </ul>
            </section>
          )}
        </div>

        <aside className="space-y-5">
          {/* Welcome coupon */}
          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <Ticket className="h-4 w-4 text-emerald-600" /> Your welcome discount
            </h2>
            {welcomeCoupon ? (
              <>
                <p className="mt-2 text-xs leading-relaxed text-ink-500">
                  {isReferred ? "Your friend's referral boosted your new-customer offer." : "Thanks for creating a CHAP account. Use this one-time code on your first order."}
                </p>
                <div className="mt-3 rounded-xl border border-dashed border-brand-300 bg-brand-50/60 p-3 text-center">
                  <p className="font-mono text-lg font-black tracking-wider text-ink-900">{welcomeCoupon.code}</p>
                  <p className="mt-1 text-xs font-semibold text-ink-600">
                    {welcomeCoupon.type === "PERCENT" ? `${welcomeCoupon.value}% off your first order` : `${formatKES(welcomeCoupon.value)} off your first order`}
                  </p>
                </div>
                <ul className="mt-3 space-y-1 text-[11px] text-ink-500">
                  <li>• Minimum spend {formatKES(welcomeCoupon.minSubtotalCents ?? 0)}</li>
                  {welcomeCoupon.maxDiscountCents ? <li>• Maximum discount {formatKES(welcomeCoupon.maxDiscountCents)}</li> : null}
                  {welcomeCoupon.endsAt ? <li>• Expires {formatDate(welcomeCoupon.endsAt)}</li> : null}
                  <li>• First order only · one use per customer</li>
                </ul>
                {welcomeAvailable ? (
                  <Link href="/products" className={buttonClasses("primary", "sm", "mt-4 w-full")}>
                    Shop with my code <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                ) : (
                  <p className="mt-3 rounded-lg bg-ink-50 px-3 py-2 text-[11px] font-semibold text-ink-500">This welcome code has already been used or has expired.</p>
                )}
              </>
            ) : (
              <p className="mt-2 text-xs text-ink-500">No welcome coupon is attached to this account. Standard store coupons are available on the <Link href="/deals" className="font-bold text-brand-600 hover:underline">deals page</Link>.</p>
            )}
          </section>

          {/* How it works */}
          <section className="card p-5">
            <h2 className="text-base font-extrabold text-ink-900">How referrals work</h2>
            <ol className="mt-3 space-y-3 text-xs leading-relaxed text-ink-600">
              <li className="flex gap-2.5">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-50 text-[11px] font-extrabold text-brand-700">1</span>
                <span><strong className="text-ink-900">Share your link or code.</strong> Use WhatsApp, Facebook, X or copy the link.</span>
              </li>
              <li className="flex gap-2.5">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-50 text-[11px] font-extrabold text-brand-700">2</span>
                <span><strong className="text-ink-900">Your friend signs up.</strong> They get {settings.friendPct}% off their first order (min. spend {formatKES(settings.welcomeMinSpendCents)}).</span>
              </li>
              <li className="flex gap-2.5">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-50 text-[11px] font-extrabold text-brand-700">3</span>
                <span><strong className="text-ink-900">Their first order is delivered.</strong> We automatically email you a {formatKES(settings.rewardCents)} coupon (min. spend {formatKES(settings.rewardMinSpendCents)}).</span>
              </li>
              <li className="flex gap-2.5">
                <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-50 text-[11px] font-extrabold text-brand-700">4</span>
                <span><strong className="text-ink-900">Spend your reward.</strong> Apply your reward code at checkout within {settings.rewardExpiryDays} days.</span>
              </li>
            </ol>
            <p className="mt-3 rounded-xl bg-ink-50 px-3 py-2.5 text-[11px] leading-relaxed text-ink-500">
              Referrals are for new CHAP customers only. Self-referrals, duplicate accounts and cancelled or refunded orders don&apos;t qualify for rewards.
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}

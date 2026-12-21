import Link from "next/link";
import { ArrowDownLeft, ArrowUpRight, Gift, Sparkles, Star } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { formatKES } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { TIER_LABEL, earnMultiplierForTier, getOrCreateLoyaltyAccount, tierForLifetimeSpent } from "@/modules/loyalty/service";
import { buttonClasses } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";

export default async function AccountLoyaltyPage() {
  const user = await requireUser("/account/loyalty");
  const [account, settings] = await Promise.all([getOrCreateLoyaltyAccount(user.id), getSettings()]);
  const transactions = await db.loyaltyTransaction.findMany({
    where: { accountId: account.id },
    orderBy: { createdAt: "desc" },
    take: 50,
    include: { order: { select: { orderNumber: true } } },
  });

  const tier = tierForLifetimeSpent(account.lifetimeSpentCents, settings);
  const multiplier = earnMultiplierForTier(tier, settings);
  const tiers = [
    { key: "STARTER" as const, threshold: 0, mult: 1 },
    { key: "PLUS" as const, threshold: settings.tierPlusCents, mult: settings.plusEarnMultiplier },
    { key: "VIP" as const, threshold: settings.tierVipCents, mult: settings.vipEarnMultiplier },
  ];
  const nextTier = tiers.find((t) => t.threshold > account.lifetimeSpentCents) ?? null;
  const progress = nextTier ? Math.min(100, Math.round((account.lifetimeSpentCents / nextTier.threshold) * 100)) : 100;

  return (
    <div className="space-y-5">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-ink-900">Loyalty &amp; rewards</h1>
        <p className="mt-1 text-sm text-ink-500">Earn points every time you shop, then redeem them for discounts at checkout.</p>
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
        <div className="relative overflow-hidden rounded-3xl bg-ink-950 p-6 text-white shadow-pop sm:p-7">
          <div className="relative">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-sun-300">
              <Star className="h-3.5 w-3.5" /> {TIER_LABEL[tier]} member
            </span>
            <p className="mt-4 text-5xl font-black tracking-tight">{account.points.toLocaleString()}</p>
            <p className="mt-1 text-sm text-ink-300">
              points available · worth <strong className="text-white">{formatKES(account.points * settings.loyaltyPointValueCents)}</strong>
            </p>
            <div className="mt-5 grid grid-cols-3 gap-3 text-sm">
              <div className="rounded-xl bg-white/5 p-3">
                <p className="text-[11px] text-ink-400">Lifetime spend</p>
                <p className="mt-0.5 font-extrabold">{formatKES(account.lifetimeSpentCents)}</p>
              </div>
              <div className="rounded-xl bg-white/5 p-3">
                <p className="text-[11px] text-ink-400">Earn rate</p>
                <p className="mt-0.5 font-extrabold">{multiplier}× points</p>
              </div>
              <div className="rounded-xl bg-white/5 p-3">
                <p className="text-[11px] text-ink-400">Tier</p>
                <p className="mt-0.5 font-extrabold">{TIER_LABEL[tier]}</p>
              </div>
            </div>
            <div className="mt-5">
              <div className="flex justify-between text-[11px] text-ink-300">
                <span>{TIER_LABEL[tier]}</span>
                {nextTier ? (
                  <span>
                    {formatKES(Math.max(0, nextTier.threshold - account.lifetimeSpentCents))} more spend to {TIER_LABEL[nextTier.key]}
                  </span>
                ) : (
                  <span>Top tier unlocked</span>
                )}
              </div>
              <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-white/10">
                <div className="h-full rounded-full bg-sun-500" style={{ width: `${progress}%` }} />
              </div>
            </div>
            <Link href="/products" className={buttonClasses("sun", "md", "mt-5")}>
              <Sparkles className="h-4 w-4" /> Shop &amp; earn points
            </Link>
          </div>
        </div>

        <div className="rounded-3xl border border-ink-100 bg-white p-6 shadow-card">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
            <Gift className="h-4 w-4 text-brand-600" /> How it works
          </h2>
          <ul className="mt-4 space-y-3 text-sm text-ink-600">
            <li className="flex gap-2.5">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-extrabold text-brand-700">1</span>
              <span>
                <strong className="text-ink-900">Earn {settings.pointsPerKes100} point{settings.pointsPerKes100 === 1 ? "" : "s"} for every KES 100 spent</strong> on paid orders (before delivery). Points are credited once your order is paid.
              </span>
            </li>
            <li className="flex gap-2.5">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-extrabold text-brand-700">2</span>
              <span>
                <strong className="text-ink-900">Level up for more:</strong> {TIER_LABEL.PLUS} members earn {settings.plusEarnMultiplier}× and {TIER_LABEL.VIP} members earn {settings.vipEarnMultiplier}× points.
              </span>
            </li>
            <li className="flex gap-2.5">
              <span className="grid h-6 w-6 shrink-0 place-items-center rounded-full bg-brand-50 text-xs font-extrabold text-brand-700">3</span>
              <span>
                <strong className="text-ink-900">Redeem at checkout:</strong> 1 point = {formatKES(settings.loyaltyPointValueCents)}. Use up to {settings.loyaltyMaxRedeemPct}% of your cart subtotal on any order.
              </span>
            </li>
          </ul>
          <div className="mt-5 grid grid-cols-3 gap-2">
            {tiers.map((t) => (
              <div key={t.key} className={t.key === tier ? "rounded-xl border-2 border-brand-500 bg-brand-50/60 p-3 text-center" : "rounded-xl border border-ink-100 p-3 text-center"}>
                <p className="text-xs font-extrabold text-ink-900">{TIER_LABEL[t.key]}</p>
                <p className="mt-0.5 text-[11px] text-ink-500">{t.threshold === 0 ? "Everyone" : `${formatKES(t.threshold)}+`}</p>
                <p className="mt-1 text-[11px] font-bold text-brand-700">{t.mult}× earn</p>
              </div>
            ))}
          </div>
        </div>
      </div>

      <section className="rounded-2xl border border-ink-100 bg-white shadow-card">
        <h2 className="border-b border-ink-100 px-5 py-4 text-base font-extrabold text-ink-900">Points history</h2>
        {transactions.length === 0 ? (
          <p className="px-5 py-8 text-center text-sm text-ink-500">No points activity yet. Your first paid order will earn points automatically.</p>
        ) : (
          <ul className="divide-y divide-ink-100">
            {transactions.map((t) => {
              const credit = t.points > 0;
              return (
                <li key={t.id} className="flex items-center gap-3 px-5 py-3.5">
                  <span className={credit ? "grid h-9 w-9 place-items-center rounded-xl bg-emerald-50 text-emerald-600" : "grid h-9 w-9 place-items-center rounded-xl bg-amber-50 text-amber-600"}>
                    {credit ? <ArrowUpRight className="h-4 w-4" /> : <ArrowDownLeft className="h-4 w-4" />}
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-bold text-ink-900">
                      {t.type === "EARN"
                        ? "Points earned"
                        : t.type === "REDEEM"
                          ? "Redeemed at checkout"
                          : t.type === "ADJUST"
                            ? "Manual adjustment"
                            : t.type === "EXPIRE"
                              ? "Points expired"
                              : "Reversal"}
                      {t.order ? ` · ${t.order.orderNumber}` : ""}
                    </p>
                    <p className="text-xs text-ink-400">
                      {formatDate(t.createdAt, true)}
                      {t.note ? ` · ${t.note}` : ""}
                    </p>
                  </div>
                  <Badge tone={credit ? "success" : "warning"}>{credit ? "+" : ""}{t.points.toLocaleString()} pts</Badge>
                </li>
              );
            })}
          </ul>
        )}
      </section>
    </div>
  );
}

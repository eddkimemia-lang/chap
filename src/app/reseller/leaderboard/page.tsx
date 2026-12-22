import { redirect } from "next/navigation";
import { Award, Crown, MousePointerClick, TrendingUp } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { formatKES } from "@/lib/money";
import { getResellerLeaderboard, getResellerStats, resellerBadges } from "@/modules/resellers/service";
import { PageHeader, StatCard, Notice } from "@/components/ui/Misc";

export const metadata = { title: "Reseller Leaderboard" };

export default async function ResellerLeaderboardPage() {
  const user = await requireRole(["RESELLER"], "/reseller/leaderboard");
  const reseller = await db.reseller.findUnique({
    where: { userId: user.id },
    select: { id: true, code: true, status: true, county: true, level: true, totalSales: true, totalClicks: true },
  });
  if (!reseller) redirect("/resellers/register");

  const [leaderboard, stats] = await Promise.all([getResellerLeaderboard(25), getResellerStats(reseller.id)]);
  const myRank = leaderboard.findIndex((r) => r.id === reseller.id) + 1;
  const badges = resellerBadges({ ordersCount: stats.ordersCount, totalSales: reseller.totalSales, conversionRate: stats.conversionRate });

  return (
    <div className="space-y-6">
      <PageHeader
        title="Reseller leaderboard"
        description="Celebrating the CHAP resellers driving the most delivered sales. Rankings are based on cleared (delivered) orders — last click wins attribution."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Your rank" value={myRank > 0 ? `#${myRank}` : "Unranked"} hint={myRank > 0 ? "Among the top 25 resellers" : "Make a cleared sale to enter the board"} icon={<Crown className="h-5 w-5" />} tone="brand" />
        <StatCard label="Cleared sales" value={reseller.totalSales} hint="Distinct delivered orders referred" icon={<TrendingUp className="h-5 w-5" />} tone="success" />
        <StatCard label="Total clicks" value={reseller.totalClicks} hint="Tracked visits through your links" icon={<MousePointerClick className="h-5 w-5" />} tone="info" />
        <StatCard label="Commission balance" value={formatKES(stats.balance.approvedCents + stats.balance.clearingCents + stats.balance.pendingCents)} hint={`${stats.ordersCount} tracked order${stats.ordersCount === 1 ? "" : "s"} in total`} icon={<Award className="h-5 w-5" />} tone="warning" />
      </div>

      {reseller.status !== "APPROVED" && (
        <Notice tone="warning" title="Your account is not yet approved">
          You&apos;ll appear on the leaderboard and start earning once your reseller application is approved. Keep sharing your link in the meantime.
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.6fr_1fr]">
        <section className="card overflow-hidden">
          <div className="border-b border-ink-100 px-5 py-4">
            <h2 className="text-base font-extrabold text-ink-900">Top 25 resellers</h2>
            <p className="text-xs text-ink-500">Ranked by cleared sales, then tracked clicks</p>
          </div>
          {leaderboard.length === 0 ? (
            <p className="p-6 text-sm text-ink-500">No approved resellers with sales yet. Be the first to top the board!</p>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[560px] text-sm">
                <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                  <tr>
                    <th className="px-5 py-3">#</th>
                    <th className="px-3 py-3">Reseller</th>
                    <th className="px-3 py-3">County</th>
                    <th className="px-3 py-3 text-right">Clicks</th>
                    <th className="px-5 py-3 text-right">Cleared sales</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {leaderboard.map((r) => {
                    const me = r.id === reseller.id;
                    return (
                      <tr key={r.id} className={me ? "bg-brand-50/70" : "hover:bg-ink-50/40"}>
                        <td className="px-5 py-3">
                          <span
                            className={`grid h-7 w-7 place-items-center rounded-full text-xs font-extrabold ${
                              r.rank === 1
                                ? "bg-sun-500 text-white"
                                : r.rank <= 3
                                  ? "bg-ink-900 text-white"
                                  : "bg-ink-100 text-ink-600"
                            }`}
                          >
                            {r.rank}
                          </span>
                        </td>
                        <td className="px-3 py-3">
                          <p className="font-bold text-ink-900">
                            {r.displayName} {me && <span className="text-brand-600">(you)</span>}
                          </p>
                          <p className="font-mono text-[10px] text-ink-400">{r.code}</p>
                        </td>
                        <td className="px-3 py-3 text-ink-600">{r.county}</td>
                        <td className="px-3 py-3 text-right text-ink-600">{r.totalClicks}</td>
                        <td className="px-5 py-3 text-right font-extrabold text-ink-900">{r.totalSales}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          )}
        </section>

        <div className="space-y-6">
          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <Award className="h-4 w-4 text-brand-600" /> Your badges
            </h2>
            {badges.length === 0 ? (
              <p className="mt-2 text-sm text-ink-500">No badges yet. Your first delivered referral unlocks the First Sale badge.</p>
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
          </section>

          <section className="card p-5">
            <h2 className="text-base font-extrabold text-ink-900">Climb the board</h2>
            <ul className="mt-2 space-y-2 text-sm text-ink-600">
              <li>• Share product links on WhatsApp status and in relevant groups.</li>
              <li>• Post deal finds on TikTok and Facebook with your link.</li>
              <li>• Focus on products with high ratings and healthy stock.</li>
              <li>• Only delivered orders count — quality referrals beat spam.</li>
            </ul>
          </section>
        </div>
      </div>
    </div>
  );
}

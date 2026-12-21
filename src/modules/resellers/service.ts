import "server-only";
import { db } from "@/lib/db";
import { generateResellerCode, maskPhone } from "@/lib/utils";
import { getResellerBalance, type ResellerBalance } from "@/modules/commissions/service";

export type ResellerRegistrationInput = {
  fullName: string;
  phone: string;
  county: string;
  payoutPhone: string;
  referralSource?: string;
};

export async function registerReseller(userId: string, input: ResellerRegistrationInput): Promise<{ ok: boolean; error?: string }> {
  const existing = await db.reseller.findUnique({ where: { userId } });
  if (existing) return { ok: false, error: "You already have a reseller account" };
  let code = generateResellerCode(input.fullName);
  for (let i = 0; i < 5; i++) {
    const clash = await db.reseller.findUnique({ where: { code } });
    if (!clash) break;
    code = generateResellerCode(input.fullName);
  }
  await db.reseller.create({
    data: {
      userId,
      code,
      county: input.county,
      payoutPhone: input.payoutPhone,
      referralSource: input.referralSource?.trim() || null,
      status: "PENDING",
    },
  });
  return { ok: true };
}

/** Record a tracked click when someone arrives through a reseller link (?ref=CODE). */
export async function recordReferralClick(
  code: string,
  meta: { productId?: string | null; path?: string | null; ip?: string | null; userAgent?: string | null },
): Promise<boolean> {
  const reseller = await db.reseller.findUnique({ where: { code }, select: { id: true, status: true } });
  if (!reseller || reseller.status !== "APPROVED") return false;
  try {
    await Promise.all([
      db.resellerClick.create({
        data: {
          resellerId: reseller.id,
          productId: meta.productId ?? null,
          path: meta.path?.slice(0, 200) ?? null,
          ip: meta.ip ?? null,
          userAgent: meta.userAgent?.slice(0, 250) ?? null,
        },
      }),
      db.reseller.update({ where: { id: reseller.id }, data: { totalClicks: { increment: 1 } } }),
    ]);
  } catch (err) {
    console.error("[resellers] click tracking failed", err);
  }
  return true;
}

export type ResellerStats = {
  balance: ResellerBalance;
  clicks: number;
  convertedClicks: number;
  conversionRate: number;
  ordersCount: number;
  paidOrdersCount: number;
  last30Clicks: number;
  last30Orders: number;
  pendingWithdrawalsCents: number;
};

export async function getResellerStats(resellerId: string): Promise<ResellerStats> {
  const since = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);
  const [balance, clicks, convertedClicks, orders, paidOrders, last30Clicks, last30Orders, pendingWithdrawals] = await Promise.all([
    getResellerBalance(resellerId),
    db.resellerClick.count({ where: { resellerId } }),
    db.resellerClick.count({ where: { resellerId, converted: true } }),
    db.resellerCommission.findMany({ where: { resellerId }, distinct: ["orderId"], select: { orderId: true } }),
    db.resellerCommission.findMany({ where: { resellerId, status: { in: ["APPROVED", "PAID"] } }, distinct: ["orderId"], select: { orderId: true } }),
    db.resellerClick.count({ where: { resellerId, createdAt: { gte: since } } }),
    db.resellerCommission.findMany({ where: { resellerId, createdAt: { gte: since } }, distinct: ["orderId"], select: { orderId: true } }),
    db.payout.aggregate({ where: { resellerId, status: { in: ["REQUESTED", "APPROVED", "PROCESSING"] } }, _sum: { amountCents: true } }),
  ]);
  return {
    balance,
    clicks,
    convertedClicks,
    conversionRate: clicks > 0 ? Math.round((convertedClicks / clicks) * 1000) / 10 : 0,
    ordersCount: orders.length,
    paidOrdersCount: paidOrders.length,
    last30Clicks,
    last30Orders: last30Orders.length,
    pendingWithdrawalsCents: pendingWithdrawals._sum.amountCents ?? 0,
  };
}

export async function getResellerLeaderboard(limit = 10) {
  const resellers = await db.reseller.findMany({
    where: { status: "APPROVED" },
    orderBy: [{ totalSales: "desc" }, { totalClicks: "desc" }],
    take: limit,
    select: {
      id: true,
      code: true,
      county: true,
      level: true,
      totalSales: true,
      totalClicks: true,
      user: { select: { name: true } },
    },
  });
  return resellers.map((r, i) => ({
    rank: i + 1,
    id: r.id,
    code: r.code,
    county: r.county,
    level: r.level,
    totalSales: r.totalSales,
    totalClicks: r.totalClicks,
    displayName: maskName(r.user.name),
  }));
}

function maskName(name: string): string {
  const parts = name.trim().split(/\s+/);
  if (parts.length === 1) return parts[0];
  return `${parts[0]} ${parts[parts.length - 1][0]}.`;
}

/** Badges computed from real performance data. */
export function resellerBadges(stats: { ordersCount: number; totalSales: number; conversionRate: number }): { label: string; description: string }[] {
  const badges: { label: string; description: string }[] = [];
  if (stats.ordersCount >= 1) badges.push({ label: "First Sale", description: "Generated your first tracked order" });
  if (stats.ordersCount >= 10) badges.push({ label: "Rising Seller", description: "10+ attributed orders" });
  if (stats.totalSales >= 25) badges.push({ label: "Top Promoter", description: "25+ cleared orders" });
  if (stats.conversionRate >= 5) badges.push({ label: "Conversion Pro", description: "5%+ click-to-order conversion" });
  return badges;
}

export { maskPhone };

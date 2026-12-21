import "server-only";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";

// ─── Pure calculation ────────────────────────────────────────────────────────

/** Commission earned on an order line: percentage of the line total, rounded to cents. */
export function calculateCommissionCents(lineTotalCents: number, ratePct: number): number {
  if (lineTotalCents <= 0 || ratePct <= 0) return 0;
  return Math.round((lineTotalCents * ratePct) / 100);
}

/** Resolve the commission rate that applies to a product line. */
export function resolveCommissionRate(productRatePct: number | null | undefined, defaultPct: number): number {
  if (productRatePct !== null && productRatePct !== undefined && productRatePct >= 0) return productRatePct;
  return defaultPct;
}

// ─── Server functions ────────────────────────────────────────────────────────

/**
 * Create PENDING commission rows for every item of an attributed order.
 * Guards: reseller must be approved, no self-referral, one commission per order item.
 */
export async function createCommissionsForOrder(orderId: string): Promise<{ created: number; totalCents: number }> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: {
      items: { include: { product: { select: { id: true, resellerCommissionPct: true } } } },
      commissions: { select: { orderItemId: true } },
    },
  });
  if (!order || !order.resellerCode) return { created: 0, totalCents: 0 };

  const reseller = await db.reseller.findUnique({ where: { code: order.resellerCode } });
  if (!reseller || reseller.status !== "APPROVED") return { created: 0, totalCents: 0 };
  // Fraud control: a reseller cannot earn commission on their own purchase.
  if (order.userId && reseller.userId === order.userId) return { created: 0, totalCents: 0 };

  const settings = await getSettings();
  const existing = new Set(order.commissions.map((c) => c.orderItemId));
  let created = 0;
  let totalCents = 0;

  for (const item of order.items) {
    if (existing.has(item.id)) continue;
    const rate = resolveCommissionRate(item.product.resellerCommissionPct, settings.defaultResellerCommissionPct);
    const amount = calculateCommissionCents(item.totalCents, rate);
    if (amount <= 0) continue;
    try {
      await db.resellerCommission.create({
        data: {
          resellerId: reseller.id,
          orderId: order.id,
          orderItemId: item.id,
          productId: item.productId,
          amountCents: amount,
          rate,
          status: "PENDING",
          source: "link",
        },
      });
      await db.orderItem.update({ where: { id: item.id }, data: { commissionCents: amount } });
      created++;
      totalCents += amount;
    } catch {
      // unique constraint on orderItemId → commission already exists (idempotent)
    }
  }

  // Mark the most recent unconverted click from this reseller as converted.
  const click = await db.resellerClick.findFirst({
    where: { resellerId: reseller.id, converted: false },
    orderBy: { createdAt: "desc" },
  });
  if (click) {
    await db.resellerClick.update({ where: { id: click.id }, data: { converted: true, orderId: order.id } });
  }

  return { created, totalCents };
}

/** When an order is delivered, commissions enter the return-window clearing phase. */
export async function markCommissionsClearing(orderId: string): Promise<void> {
  await db.resellerCommission.updateMany({
    where: { orderId, status: "PENDING" },
    data: { status: "CLEARING" },
  });
}

/**
 * Approve commissions whose return window has elapsed since delivery.
 * Called by the cron endpoint (/api/cron/commissions) — idempotent.
 */
export async function clearMaturedCommissions(): Promise<{ cleared: number; totalCents: number }> {
  const settings = await getSettings();
  const windowMs = settings.returnWindowDays * 24 * 60 * 60 * 1000;
  const cutoff = new Date(Date.now() - windowMs);
  const candidates = await db.resellerCommission.findMany({
    where: { status: "CLEARING", order: { status: "DELIVERED", deliveredAt: { lte: cutoff } } },
    select: { id: true, amountCents: true, resellerId: true, orderId: true },
    take: 500,
  });
  if (candidates.length === 0) return { cleared: 0, totalCents: 0 };

  let cleared = 0;
  let totalCents = 0;
  const salesTally = new Map<string, number>(); // resellerId → distinct orders cleared

  for (const c of candidates) {
    const res = await db.resellerCommission.updateMany({
      where: { id: c.id, status: "CLEARING" },
      data: { status: "APPROVED", clearedAt: new Date() },
    });
    if (res.count > 0) {
      cleared++;
      totalCents += c.amountCents;
      const key = `${c.resellerId}:${c.orderId}`;
      if (!salesTally.has(key)) salesTally.set(key, 1);
    }
  }

  // Increment totalSales once per reseller per cleared order
  const perReseller = new Map<string, number>();
  for (const key of salesTally.keys()) {
    const resellerId = key.split(":")[0];
    perReseller.set(resellerId, (perReseller.get(resellerId) ?? 0) + 1);
  }
  for (const [resellerId, inc] of perReseller) {
    await db.reseller.update({ where: { id: resellerId }, data: { totalSales: { increment: inc } } }).catch(() => undefined);
  }

  return { cleared, totalCents };
}

/** Cancel or reverse unpaid commissions when an order is cancelled or returned. */
export async function reverseCommissionsForOrder(orderId: string): Promise<void> {
  await db.resellerCommission.updateMany({
    where: { orderId, status: { in: ["PENDING", "CLEARING", "APPROVED"] } },
    data: { status: "REVERSED" },
  });
}

export type ResellerBalance = {
  pendingCents: number;
  clearingCents: number;
  approvedCents: number;
  paidCents: number;
  reversedCents: number;
  totalCents: number;
};

export async function getResellerBalance(resellerId: string): Promise<ResellerBalance> {
  const groups = await db.resellerCommission.groupBy({
    by: ["status"],
    where: { resellerId },
    _sum: { amountCents: true },
  });
  const get = (s: string) => groups.find((g) => g.status === s)?._sum.amountCents ?? 0;
  const balance: ResellerBalance = {
    pendingCents: get("PENDING"),
    clearingCents: get("CLEARING"),
    approvedCents: get("APPROVED"),
    paidCents: get("PAID"),
    reversedCents: get("REVERSED") + get("CANCELLED"),
    totalCents: 0,
  };
  balance.totalCents = balance.pendingCents + balance.clearingCents + balance.approvedCents + balance.paidCents;
  return balance;
}

/** Create a withdrawal request against APPROVED commission balance. */
export async function requestResellerPayout(
  resellerId: string,
  amountCents: number,
): Promise<{ ok: boolean; error?: string; payoutId?: string }> {
  const settings = await getSettings();
  if (!Number.isFinite(amountCents) || amountCents <= 0) return { ok: false, error: "Enter a valid amount" };
  if (amountCents < settings.resellerMinPayoutCents) {
    return { ok: false, error: `Minimum withdrawal is KES ${(settings.resellerMinPayoutCents / 100).toLocaleString()}` };
  }
  const balance = await getResellerBalance(resellerId);
  const pendingRequests = await db.payout.aggregate({
    where: { resellerId, status: { in: ["REQUESTED", "APPROVED", "PROCESSING"] } },
    _sum: { amountCents: true },
  });
  const reserved = pendingRequests._sum.amountCents ?? 0;
  const available = balance.approvedCents - reserved;
  if (amountCents > available) {
    return { ok: false, error: "Amount exceeds your available (cleared) commission balance" };
  }
  const payout = await db.payout.create({
    data: { payeeType: "reseller", resellerId, amountCents, method: "MPESA", status: "REQUESTED" },
  });
  return { ok: true, payoutId: payout.id };
}

/** When a reseller payout is marked PAID, settle the oldest APPROVED commissions up to the amount. */
export async function settleCommissionsForPayout(payoutId: string): Promise<void> {
  const payout = await db.payout.findUnique({ where: { id: payoutId } });
  if (!payout || payout.payeeType !== "reseller" || !payout.resellerId) return;
  const commissions = await db.resellerCommission.findMany({
    where: { resellerId: payout.resellerId, status: "APPROVED" },
    orderBy: { clearedAt: "asc" },
  });
  let remaining = payout.amountCents;
  for (const c of commissions) {
    if (remaining <= 0) break;
    if (c.amountCents <= remaining) {
      await db.resellerCommission.update({ where: { id: c.id }, data: { status: "PAID" } });
      remaining -= c.amountCents;
    }
  }
  // If payout exceeds individual commission granularity, the balance difference is
  // still recorded on the payout; finance can reconcile from the payout report.
}

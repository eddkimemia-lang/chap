import "server-only";
import { db } from "@/lib/db";

/**
 * Create supplier payable records for delivered sub-orders that don't have one.
 * Supplier payable = sum of wholesale costs of the sub-order items (Model B),
 * less any platform commission configured on the supplier.
 */
export async function createSettlementsForOrder(orderId: string): Promise<number> {
  const subOrders = await db.subOrder.findMany({
    where: { orderId, status: "DELIVERED", settlements: { none: {} } },
    include: { supplier: { select: { id: true, commissionPct: true } } },
  });
  let created = 0;
  for (const s of subOrders) {
    const gross = s.payoutCents;
    const commission = s.supplier.commissionPct ? Math.round((gross * s.supplier.commissionPct) / 100) : 0;
    try {
      await db.supplierSettlement.create({
        data: {
          supplierId: s.supplierId,
          subOrderId: s.id,
          orderId,
          grossCents: gross,
          commissionCents: commission,
          netCents: gross - commission,
          status: "PENDING",
        },
      });
      created++;
    } catch {
      // unique subOrderId — already settled
    }
  }
  return created;
}

/** Recalculate a supplier's on-time rate and fulfilment score from sub-order history. */
export async function refreshSupplierScore(supplierId: string): Promise<void> {
  const subs = await db.subOrder.findMany({
    where: { supplierId, status: { in: ["DISPATCHED", "DELIVERED", "FAILED", "CANCELLED"] } },
    select: { status: true, deadlineAt: true, dispatchedAt: true, confirmedAt: true, deliveredAt: true },
    take: 500,
    orderBy: { deadlineAt: "desc" },
  });
  if (subs.length === 0) return;
  const completed = subs.filter((s) => s.status === "DISPATCHED" || s.status === "DELIVERED");
  const failed = subs.filter((s) => s.status === "FAILED");
  const onTime = completed.filter((s) => !s.deadlineAt || !s.dispatchedAt || s.dispatchedAt <= s.deadlineAt);
  const onTimeRate = completed.length > 0 ? (onTime.length / completed.length) * 100 : 0;
  const completionRate = (completed.length + failed.length) > 0 ? completed.length / (completed.length + failed.length) : 0;
  // Score out of 100: 60% completion reliability + 40% timeliness
  const score = Math.round((completionRate * 0.6 + (onTimeRate / 100) * 0.4) * 100);
  await db.supplier.update({
    where: { id: supplierId },
    data: { onTimeRate: Math.round(onTimeRate * 10) / 10, fulfilmentScore: score },
  });
}

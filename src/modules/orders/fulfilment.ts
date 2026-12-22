import "server-only";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { logAudit } from "@/lib/audit";
import { createCommissionsForOrder, markCommissionsClearing } from "@/modules/commissions/service";
import { createSettlementsForOrder, refreshSupplierScore } from "@/modules/suppliers/settlements";
import { sendDeliveredNotifications, sendSupplierOrderNotifications } from "@/modules/notifications/service";
import { computeEarnedPoints, earnMultiplierForTier, tierForLifetimeSpent } from "@/modules/loyalty/service";
import { rewardReferralForOrder } from "@/modules/referrals/service";

type Actor = { id: string; name: string; role: "SUPER_ADMIN" | "OPS_MANAGER" | "PRODUCT_MANAGER" | "FINANCE_MANAGER" | "SUPPORT" } | null;

/**
 * Begin fulfilment for a paid (or COD-approved) order:
 *  - deducts stock for Chap-owned items (once, guarded by status transition)
 *  - sets supplier sub-order deadlines
 *  - creates reseller commissions (PENDING)
 *  - notifies suppliers
 */
export async function startFulfilment(orderId: string): Promise<{ ok: boolean; status?: string }> {
  const order = await db.order.findUnique({ where: { id: orderId }, include: { items: true, subOrders: true } });
  if (!order) return { ok: false };
  if (!["ORDER_RECEIVED", "PAYMENT_CONFIRMED"].includes(order.status)) return { ok: true, status: order.status };

  // Atomically claim the transition so concurrent calls cannot double-deduct stock.
  const claimed = await db.order.updateMany({
    where: { id: orderId, status: { in: ["ORDER_RECEIVED", "PAYMENT_CONFIRMED"] } },
    data: { status: "PROCESSING" },
  });
  if (claimed.count === 0) return { ok: true };

  const settings = await getSettings();
  const deadline = new Date(Date.now() + settings.supplierFulfilmentDeadlineHours * 60 * 60 * 1000);

  // Installment orders reserve stock when the plan starts, so only deduct once.
  if (!order.stockReserved) {
    for (const item of order.items) {
      if (item.fulfilmentType !== "OWNED") continue;
      if (item.variantId) {
        const v = await db.productVariant.findUnique({ where: { id: item.variantId }, select: { stock: true } });
        if (v) await db.productVariant.update({ where: { id: item.variantId }, data: { stock: Math.max(0, v.stock - item.quantity) } });
      }
      const p = await db.product.findUnique({ where: { id: item.productId }, select: { stock: true } });
      if (p) await db.product.update({ where: { id: item.productId }, data: { stock: Math.max(0, p.stock - item.quantity) } });
    }
    await db.order.update({ where: { id: orderId }, data: { stockReserved: true } });
  }

  for (const sub of order.subOrders) {
    await db.subOrder.update({ where: { id: sub.id }, data: { deadlineAt: sub.deadlineAt ?? deadline } });
  }

  await createCommissionsForOrder(orderId);

  const finalStatus = order.subOrders.length > 0 ? "SUPPLIER_NOTIFIED" : "PROCESSING";
  await db.order.update({ where: { id: orderId }, data: { status: finalStatus } });

  if (order.subOrders.length > 0) {
    await sendSupplierOrderNotifications(orderId);
  }
  return { ok: true, status: finalStatus };
}

/**
 * Restore Chap-owned stock that was reserved/deducted for an order (used when an
 * order is cancelled after fulfilment began or while an installment plan is active).
 * Guarded by `stockReserved` so stock can never be restored twice.
 */
export async function restoreOwnedStock(orderId: string): Promise<void> {
  const order = await db.order.findUnique({ where: { id: orderId }, select: { stockReserved: true } });
  if (!order?.stockReserved) return;
  const items = await db.orderItem.findMany({ where: { orderId, fulfilmentType: "OWNED" } });
  for (const item of items) {
    if (item.variantId) {
      await db.productVariant.update({ where: { id: item.variantId }, data: { stock: { increment: item.quantity } } }).catch(() => undefined);
    }
    await db.product.update({ where: { id: item.productId }, data: { stock: { increment: item.quantity } } }).catch(() => undefined);
  }
  await db.order.update({ where: { id: orderId }, data: { stockReserved: false } });
}

/**
 * Mark a whole order delivered: closes sub-orders, records COD collection,
 * moves commissions to CLEARING, creates supplier settlements and awards
 * loyalty points. Idempotent.
 */
export async function markOrderDelivered(orderId: string, opts: { actor?: Actor } = {}): Promise<{ ok: boolean }> {
  const order = await db.order.findUnique({ where: { id: orderId }, include: { payments: true } });
  if (!order) return { ok: false };
  if (order.status === "DELIVERED") return { ok: true };
  if (order.status === "CANCELLED" || order.status === "RETURNED") return { ok: false };

  const now = new Date();
  await db.order.update({ where: { id: orderId }, data: { status: "DELIVERED", deliveredAt: now } });

  // Cash on delivery is collected when the order is handed over.
  if (order.paymentStatus !== "PAID") {
    const cod = order.payments.find((p) => p.provider === "COD");
    if (cod) {
      await db.payment.update({
        where: { id: cod.id },
        data: { status: "PAID", reference: `COD-${order.orderNumber}`, confirmedAt: now },
      });
      await db.order.update({
        where: { id: orderId },
        data: { paymentStatus: "PAID", confirmedPaymentAt: order.confirmedPaymentAt ?? now },
      });
    }
  }

  await db.subOrder.updateMany({
    where: { orderId, status: { notIn: ["DELIVERED", "CANCELLED"] } },
    data: { status: "DELIVERED", deliveredAt: now },
  });
  await db.shipment.updateMany({ where: { orderId, status: { not: "delivered" } }, data: { status: "delivered", deliveredAt: now } });

  await markCommissionsClearing(orderId);
  await createSettlementsForOrder(orderId);

  // Loyalty points for registered customers
  let earned = 0;
  if (order.userId) {
    const settings = await getSettings();
    const account = await db.loyaltyAccount.upsert({
      where: { userId: order.userId },
      create: { userId: order.userId },
      update: {},
    });
    const multiplier = earnMultiplierForTier(account.tier, settings);
    earned = computeEarnedPoints(order.totalCents, settings.pointsPerKes100, multiplier);
    const lifetime = account.lifetimeSpentCents + order.totalCents;
    const tier = tierForLifetimeSpent(lifetime, settings);
    await db.loyaltyAccount.update({
      where: { id: account.id },
      data: { points: { increment: earned }, lifetimeSpentCents: lifetime, tier },
    });
    if (earned > 0) {
      await db.loyaltyTransaction.create({
        data: { accountId: account.id, type: "EARN", points: earned, orderId, note: `Order ${order.orderNumber} delivered` },
      });
    }
    await db.order.update({ where: { id: orderId }, data: { loyaltyPointsEarned: earned } });
  }

  // Customer referral reward: if this buyer was referred, reward the referrer once on first delivery.
  await rewardReferralForOrder(orderId).catch((err) => console.error("[referrals] reward failed", err));

  if (opts.actor) await logAudit({ actor: opts.actor, action: "order.delivered", entity: "Order", entityId: orderId, meta: { orderNumber: order.orderNumber } });
  await sendDeliveredNotifications(orderId);
  return { ok: true };
}

/**
 * Mark a supplier sub-order delivered. When every sub-order of the parent
 * order is delivered, the customer-facing order is marked delivered too.
 */
export async function markSubOrderDelivered(
  subOrderId: string,
  opts: { actor?: Actor; proofUrl?: string; courierName?: string; trackingNumber?: string } = {},
): Promise<{ ok: boolean; orderCompleted?: boolean }> {
  const sub = await db.subOrder.findUnique({ where: { id: subOrderId }, include: { order: true } });
  if (!sub) return { ok: false };
  if (sub.status === "CANCELLED") return { ok: false };
  const now = new Date();
  if (sub.status !== "DELIVERED") {
    await db.subOrder.update({
      where: { id: subOrderId },
      data: {
        status: "DELIVERED",
        deliveredAt: now,
        ...(opts.courierName ? { courierName: opts.courierName } : {}),
        ...(opts.trackingNumber ? { trackingNumber: opts.trackingNumber } : {}),
      },
    });
    // Ensure a shipment row exists for tracking / proof of delivery
    const existing = await db.shipment.findFirst({ where: { subOrderId, status: { not: "delivered" } } });
    if (existing) {
      await db.shipment.update({ where: { id: existing.id }, data: { status: "delivered", deliveredAt: now, proofUrl: opts.proofUrl ?? existing.proofUrl } });
    } else {
      await db.shipment.create({
        data: {
          orderId: sub.orderId,
          subOrderId,
          courierName: opts.courierName ?? sub.courierName ?? "Supplier dispatch",
          trackingNumber: opts.trackingNumber ?? sub.trackingNumber ?? null,
          status: "delivered",
          proofUrl: opts.proofUrl ?? null,
          deliveredAt: now,
        },
      });
    }
    await createSettlementsForOrder(sub.orderId);
    await refreshSupplierScore(sub.supplierId);
  }

  const remaining = await db.subOrder.count({ where: { orderId: sub.orderId, status: { notIn: ["DELIVERED", "CANCELLED"] } } });
  if (remaining === 0) {
    const res = await markOrderDelivered(sub.orderId, { actor: opts.actor ?? null });
    return { ok: res.ok, orderCompleted: res.ok };
  }
  return { ok: true, orderCompleted: false };
}

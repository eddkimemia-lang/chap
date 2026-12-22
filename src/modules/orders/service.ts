import "server-only";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { CART_COOKIE, REF_COOKIE, getSessionUser } from "@/lib/auth";
import { formatKES, roundToShilling } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { generateOrderNumber, normalizeKenyanPhone } from "@/lib/utils";
import { logAudit } from "@/lib/audit";
import { getActiveDealMap } from "@/modules/catalog/queries";
import { quoteDelivery } from "@/modules/delivery/service";
import { validateCouponForCart } from "@/modules/marketing/service";
import { maxRedeemablePoints } from "@/modules/loyalty/service";
import { sendInstallmentPlanOpenedNotification, sendOrderPlacedNotifications, sendOrderStatusNotifications } from "@/modules/notifications/service";
import { reverseCommissionsForOrder } from "@/modules/commissions/service";
import { cancelInstallmentPlanForOrder } from "@/modules/payments/service";
import { LIPA_MIN_ORDER_CENTS, buildLipaSchedule, isLipaTermWeeks, LIPA_DEFAULT_TERM_WEEKS, quoteLipaPlan } from "@/modules/installments/plans";
import { LIPA_INELIGIBLE_REASON, isLipaEligibleCategory } from "@/modules/installments/eligibility";
import { startFulfilment, markOrderDelivered, restoreOwnedStock } from "./fulfilment";

export type PaymentMethodChoice = "MPESA" | "COD" | "MANUAL" | "INSTALLMENTS";
export type DeliveryMethodChoice = "DOORSTEP" | "COURIER" | "PICKUP";

export type CreateOrderInput = {
  userId: string | null;
  /** Recipient / buyer full name as entered at checkout. */
  customerName: string;
  email: string;
  phone: string;
  county: string;
  town: string;
  estate?: string | null;
  addressText: string;
  deliveryMethod: DeliveryMethodChoice;
  paymentMethod: PaymentMethodChoice;
  notes?: string | null;
  pointsToRedeem?: number;
  /** Lipa Mdogo Mdogo: chosen term in weeks (4, 8, 12 or 24). */
  installmentWeeks?: number | null;
  ip?: string | null;
};

export type CreateOrderResult =
  | {
      ok: true;
      orderId: string;
      orderNumber: string;
      totalCents: number;
      paymentMethod: PaymentMethodChoice;
      requiresConfirmation: boolean;
    }
  | { ok: false; error: string; field?: string };

type StaffActor = { id: string; name: string; role: "SUPER_ADMIN" | "OPS_MANAGER" | "PRODUCT_MANAGER" | "FINANCE_MANAGER" | "SUPPORT" };

// ─── Checkout: create order from the active cart ─────────────────────────────

export async function createOrderFromCart(input: CreateOrderInput): Promise<CreateOrderResult> {
  const store = await cookies();
  const cartToken = store.get(CART_COOKIE)?.value;
  if (!cartToken) return { ok: false, error: "Your cart is empty" };

  const cart = await db.cart.findUnique({
    where: { token: cartToken },
    include: {
      items: {
        orderBy: { createdAt: "asc" },
        include: {
          product: {
            include: {
              images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
              offers: { where: { status: "ACTIVE" }, orderBy: [{ isPrimary: "desc" }], take: 1, select: { wholesaleCents: true } },
              category: { select: { slug: true, parent: { select: { slug: true } } } },
            },
          },
          variant: true,
        },
      },
    },
  });
  if (!cart || cart.status !== "ACTIVE" || cart.items.length === 0) return { ok: false, error: "Your cart is empty" };

  const user = await getSessionUser();
  const userId = input.userId ?? user?.id ?? null;

  const customerName = input.customerName.replace(/\s+/g, " ").trim();
  if (customerName.length < 2) return { ok: false, error: "Enter your full name for delivery", field: "name" };
  if (customerName.length > 120) return { ok: false, error: "Please enter a shorter name (max 120 characters)", field: "name" };
  const email = input.email.trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, error: "Enter a valid email address", field: "email" };
  const phone = normalizeKenyanPhone(input.phone);
  if (!phone) return { ok: false, error: "Enter a valid Kenyan phone number, e.g. 0712 345 678", field: "phone" };
  if (input.addressText.trim().length < 5) return { ok: false, error: "Enter your delivery address / estate / building", field: "addressText" };
  if (!input.town.trim()) return { ok: false, error: "Select or enter your town", field: "town" };

  const deals = await getActiveDealMap();
  const lines: {
    productId: string;
    categoryId: string;
    name: string;
    sku: string;
    imageUrl: string | null;
    variantId: string | null;
    quantity: number;
    unitPriceCents: number;
    unitCostCents: number;
    totalCents: number;
    weightGrams: number;
    fulfilmentType: "OWNED" | "SUPPLIER";
    supplierId: string | null;
  }[] = [];

  const lipaIneligibleNames: string[] = [];
  for (const item of cart.items) {
    const p = item.product;
    const v = item.variant;
    if (p.status !== "ACTIVE") return { ok: false, error: `"${p.name}" is no longer available. Please remove it from your cart.` };
    if (v && !v.active) return { ok: false, error: `The selected option for "${p.name}" is no longer available.` };
    const stock = v ? v.stock : p.stock;
    if (item.quantity > stock) {
      return { ok: false, error: `Only ${stock} unit(s) of "${p.name}"${v ? ` (${v.name})` : ""} available. Please update your cart.` };
    }
    if (!isLipaEligibleCategory(p.category)) lipaIneligibleNames.push(p.name);
    const deal = deals.get(p.id);
    const unitPriceCents = v?.priceCents ?? (deal && deal.dealPriceCents < p.priceCents ? deal.dealPriceCents : p.priceCents);
    const unitCostCents = v?.costCents ?? p.costCents ?? p.offers[0]?.wholesaleCents ?? 0;
    const isSupplier = p.source === "SUPPLIER" && !!p.supplierId;
    lines.push({
      productId: p.id,
      categoryId: p.categoryId,
      name: v ? `${p.name} — ${v.name}` : p.name,
      sku: v?.sku ?? p.sku,
      imageUrl: p.images[0]?.url ?? null,
      variantId: v?.id ?? null,
      quantity: item.quantity,
      unitPriceCents,
      unitCostCents,
      totalCents: unitPriceCents * item.quantity,
      weightGrams: p.weightGrams,
      fulfilmentType: isSupplier ? "SUPPLIER" : "OWNED",
      supplierId: isSupplier ? p.supplierId : null,
    });
  }

  const subtotalCents = lines.reduce((s, l) => s + l.totalCents, 0);
  const totalWeightGrams = lines.reduce((s, l) => s + l.weightGrams * l.quantity, 0);
  const totalCostCents = lines.reduce((s, l) => s + l.unitCostCents * l.quantity, 0);

  const settings = await getSettings();
  const delivery = await quoteDelivery({ county: input.county, weightGrams: totalWeightGrams, method: input.deliveryMethod });
  if (!delivery.ok) return { ok: false, error: delivery.error ?? "Delivery is not available for this location", field: "county" };
  const zone = await db.deliveryZone.findUnique({ where: { county: input.county }, select: { codAllowed: true, codMaxCents: true } });

  // Coupon (validated server-side again — never trust the client)
  let couponId: string | null = null;
  let couponCode: string | null = null;
  let couponDiscountCents = 0;
  let freeShipping = false;
  if (cart.couponCode) {
    const cv = await validateCouponForCart(
      cart.couponCode,
      lines.map((l) => ({ categoryId: l.categoryId, lineTotalCents: l.totalCents })),
      subtotalCents,
      { userId, email },
    );
    if (!cv.ok || !cv.coupon) {
      return {
        ok: false,
        error: `Coupon ${cart.couponCode} can't be used on this order: ${cv.reason ?? "it is no longer valid"}. Update your cart or details and try again.`,
        field: "coupon",
      };
    }
    couponId = cv.coupon.id;
    couponCode = cv.coupon.code;
    couponDiscountCents = roundToShilling(cv.discountCents);
    freeShipping = cv.freeShipping;
  }

  // Loyalty points redemption
  let pointsUsed = 0;
  let pointsValueCents = 0;
  let loyaltyAccountId: string | null = null;
  const requestedPoints = Math.max(0, Math.floor(input.pointsToRedeem ?? 0));
  if (userId && requestedPoints > 0) {
    const account = await db.loyaltyAccount.findUnique({ where: { userId } });
    if (account) {
      const max = maxRedeemablePoints(account.points, Math.max(0, subtotalCents - couponDiscountCents), settings);
      pointsUsed = Math.min(requestedPoints, max.points);
      pointsValueCents = pointsUsed * settings.loyaltyPointValueCents;
      loyaltyAccountId = account.id;
    }
  }

  // Delivery fee
  let deliveryFeeCents = delivery.feeCents;
  if (freeShipping) deliveryFeeCents = 0;
  else if (settings.freeDeliveryThresholdCents > 0 && subtotalCents - couponDiscountCents - pointsValueCents >= settings.freeDeliveryThresholdCents) {
    deliveryFeeCents = 0;
  }

  const totalCents = Math.max(0, subtotalCents - couponDiscountCents - pointsValueCents + deliveryFeeCents);

  // Cash on delivery controls
  const isCod = input.paymentMethod === "COD";
  if (isCod) {
    if (!settings.codEnabled) return { ok: false, error: "Pay on delivery is currently unavailable. Please pay via M-Pesa.", field: "payment" };
    if (!zone?.codAllowed) return { ok: false, error: "Pay on delivery is not available in your area. Please pay via M-Pesa.", field: "payment" };
    if (totalCents > settings.codMaxCents) {
      return { ok: false, error: `Pay on delivery is limited to orders below ${formatKES(settings.codMaxCents)}. Use M-Pesa or Lipa Mdogo Mdogo instead.`, field: "payment" };
    }
    if (zone.codMaxCents && totalCents > zone.codMaxCents) {
      return { ok: false, error: `Pay on delivery in ${input.county} is limited to orders below ${formatKES(zone.codMaxCents)}. Use M-Pesa or Lipa Mdogo Mdogo instead.`, field: "payment" };
    }
  }
  const requiresConfirmation = isCod && totalCents >= settings.codHighRiskCents;

  // Lipa Mdogo Mdogo (weekly installments) controls
  const isInstallments = input.paymentMethod === "INSTALLMENTS";
  let lipaPlan: ReturnType<typeof quoteLipaPlan> | null = null;
  if (isInstallments) {
    if (!settings.lipaMdogoEnabled) {
      return { ok: false, error: "Lipa Mdogo Mdogo is currently unavailable. Please choose another payment method.", field: "payment" };
    }
    if (lipaIneligibleNames.length > 0) {
      return {
        ok: false,
        error: `${LIPA_INELIGIBLE_REASON} (${lipaIneligibleNames.slice(0, 3).join(", ")}${lipaIneligibleNames.length > 3 ? "…" : ""})`,
        field: "payment",
      };
    }
    if (totalCents < LIPA_MIN_ORDER_CENTS) {
      return { ok: false, error: `Lipa Mdogo Mdogo is available for orders from ${formatKES(LIPA_MIN_ORDER_CENTS)}.`, field: "payment" };
    }
    if (settings.lipaMdogoMaxCents > 0 && totalCents > settings.lipaMdogoMaxCents) {
      return { ok: false, error: `Lipa Mdogo Mdogo is available for orders up to ${formatKES(settings.lipaMdogoMaxCents)}.`, field: "payment" };
    }
    const weeks = isLipaTermWeeks(input.installmentWeeks) ? input.installmentWeeks : LIPA_DEFAULT_TERM_WEEKS;
    lipaPlan = quoteLipaPlan(totalCents, weeks, settings.lipaMdogoDepositPct, settings.lipaMdogoInterestPct);
  }

  // Reseller attribution (30-day last-click cookie set by middleware)
  let resellerCode: string | null = null;
  const refCode = store.get(REF_COOKIE)?.value;
  if (refCode) {
    const reseller = await db.reseller.findUnique({ where: { code: refCode }, select: { code: true, status: true, userId: true } });
    if (reseller && reseller.status === "APPROVED" && (!userId || reseller.userId !== userId)) resellerCode = reseller.code;
  }

  const orderNumber = generateOrderNumber();

  try {
    const orderId = await db.$transaction(
      async (tx) => {
        const order = await tx.order.create({
          data: {
            orderNumber,
            userId,
            customerName,
            email,
            phone,
            status: "ORDER_RECEIVED",
            paymentStatus: "AWAITING_CONFIRMATION",
            subtotalCents,
            discountCents: couponDiscountCents,
            pointsRedeemedCents: pointsValueCents,
            deliveryFeeCents,
            totalCents,
            costCents: totalCostCents,
            county: input.county,
            town: input.town.trim(),
            estate: input.estate?.trim() || null,
            addressText: input.addressText.trim(),
            deliveryMethod: input.deliveryMethod,
            notes: input.notes?.trim() || null,
            requiresConfirmation,
            stockReserved: isInstallments,
            resellerCode,
            couponCode,
            pointsRedeemed: pointsUsed,
            source: resellerCode ? "reseller" : "web",
            ip: input.ip ?? null,
          },
        });

        if (isInstallments && lipaPlan) {
          const startedAt = new Date();
          const schedule = buildLipaSchedule(lipaPlan, startedAt);
          await tx.installmentPlan.create({
            data: {
              orderId: order.id,
              userId,
              termWeeks: lipaPlan.weeks,
              depositPct: lipaPlan.depositPct,
              depositCents: lipaPlan.depositCents,
              financedCents: lipaPlan.financedCents,
              interestPct: lipaPlan.interestPct,
              interestCents: lipaPlan.interestCents,
              installmentCount: lipaPlan.weeks,
              installmentCents: lipaPlan.installmentCents,
              startedAt,
              installments: {
                create: schedule.map((row) => ({
                  orderId: order.id,
                  sequence: row.sequence,
                  label: row.label,
                  amountCents: row.amountCents,
                  dueAt: row.dueAt,
                })),
              },
            },
          });
          // Reserve Chap-owned stock now so the plan holds the item(s) until fully paid.
          for (const l of lines) {
            if (l.fulfilmentType !== "OWNED") continue;
            if (l.variantId) {
              const v = await tx.productVariant.updateMany({
                where: { id: l.variantId, stock: { gte: l.quantity } },
                data: { stock: { decrement: l.quantity } },
              });
              if (v.count === 0) throw new Error(`OUT_OF_STOCK:${l.name}`);
            }
            const p = await tx.product.updateMany({
              where: { id: l.productId, stock: { gte: l.quantity } },
              data: { stock: { decrement: l.quantity } },
            });
            if (p.count === 0) throw new Error(`OUT_OF_STOCK:${l.name}`);
          }
        }

        // Split supplier items into fulfilment sub-orders (one per supplier)
        const supplierGroups = new Map<string, number>();
        for (const l of lines) {
          if (l.fulfilmentType === "SUPPLIER" && l.supplierId) {
            supplierGroups.set(l.supplierId, (supplierGroups.get(l.supplierId) ?? 0) + l.unitCostCents * l.quantity);
          }
        }
        const subOrderIds = new Map<string, string>();
        for (const [supplierId, payoutCents] of supplierGroups) {
          const sub = await tx.subOrder.create({
            data: { orderId: order.id, supplierId, status: "NOTIFIED", payoutCents },
          });
          subOrderIds.set(supplierId, sub.id);
        }

        for (const l of lines) {
          await tx.orderItem.create({
            data: {
              orderId: order.id,
              productId: l.productId,
              variantId: l.variantId,
              name: l.name,
              sku: l.sku,
              imageUrl: l.imageUrl,
              quantity: l.quantity,
              unitPriceCents: l.unitPriceCents,
              totalCents: l.totalCents,
              unitCostCents: l.unitCostCents,
              supplierId: l.supplierId,
              fulfilmentType: l.fulfilmentType,
              subOrderId: l.supplierId ? subOrderIds.get(l.supplierId) ?? null : null,
            },
          });
        }

        if (couponId) {
          await tx.coupon.update({ where: { id: couponId }, data: { usedCount: { increment: 1 } } });
          await tx.couponRedemption.create({
            data: { couponId, orderId: order.id, userId, email, discountCents: couponDiscountCents },
          });
        }

        if (pointsUsed > 0 && loyaltyAccountId) {
          const updated = await tx.loyaltyAccount.updateMany({
            where: { id: loyaltyAccountId, points: { gte: pointsUsed } },
            data: { points: { decrement: pointsUsed } },
          });
          if (updated.count === 0) throw new Error("INSUFFICIENT_POINTS");
          await tx.loyaltyTransaction.create({
            data: { accountId: loyaltyAccountId, type: "REDEEM", points: -pointsUsed, orderId: order.id, note: `Redeemed on order ${orderNumber}` },
          });
        }

        if (isCod) {
          await tx.payment.create({
            data: { orderId: order.id, provider: "COD", status: "AWAITING_CONFIRMATION", amountCents: totalCents, phone },
          });
        }

        await tx.cart.update({ where: { id: cart.id }, data: { status: "CONVERTED", couponCode: null } });
        return order.id;
      },
      { timeout: 20_000 },
    );

    try {
      await db.analyticsEvent.create({
        data: {
          type: "purchase",
          userId,
          sessionKey: store.get("chap_vid")?.value ?? null,
          meta: { orderId, orderNumber, totalCents, paymentMethod: input.paymentMethod },
        },
      });
    } catch {
      /* non-critical */
    }

    await sendOrderPlacedNotifications(orderId);

    if (isInstallments) {
      await sendInstallmentPlanOpenedNotification(orderId);
    }

    // Low-risk COD orders proceed straight to fulfilment; high-risk ones wait for a confirmation call.
    // Installment orders are packed and dispatched only once the plan is fully paid.
    if (isCod && !requiresConfirmation) {
      await startFulfilment(orderId);
    }

    return { ok: true, orderId, orderNumber, totalCents, paymentMethod: input.paymentMethod, requiresConfirmation };
  } catch (err) {
    if (err instanceof Error && err.message === "INSUFFICIENT_POINTS") {
      return { ok: false, error: "Your loyalty points balance changed. Please refresh and try again.", field: "points" };
    }
    if (err instanceof Error && err.message.startsWith("OUT_OF_STOCK:")) {
      return { ok: false, error: `"${err.message.slice("OUT_OF_STOCK:".length)}" just sold out. Please adjust your cart and try again.` };
    }
    console.error("[orders] createOrderFromCart failed", err);
    return { ok: false, error: "We could not place your order. Please try again or contact support." };
  }
}

// ─── Queries ─────────────────────────────────────────────────────────────────

export async function getOrderFull(orderNumber: string) {
  return db.order.findUnique({
    where: { orderNumber },
    include: {
      items: { include: { product: { select: { slug: true, status: true } } } },
      subOrders: { include: { supplier: { select: { businessName: true, phone: true } } } },
      payments: { orderBy: { initiatedAt: "desc" } },
      shipments: { orderBy: { shippedAt: "desc" } },
      refunds: { orderBy: { createdAt: "desc" } },
      installmentPlan: { include: { installments: { orderBy: { sequence: "asc" } } } },
    },
  });
}

export type OrderFull = NonNullable<Awaited<ReturnType<typeof getOrderFull>>>;

export async function getCustomerOrders(userId: string) {
  return db.order.findMany({
    where: { userId },
    orderBy: { createdAt: "desc" },
    include: {
      items: { select: { id: true, name: true, quantity: true, imageUrl: true, product: { select: { slug: true } } } },
      refunds: { select: { id: true, status: true } },
    },
  });
}

/** Order lookup for the public tracking page: order number + matching email or phone required. */
export async function getOrderForTracking(orderNumber: string, contact: string): Promise<OrderFull | null> {
  const order = await getOrderFull(orderNumber.trim().toUpperCase());
  if (!order) return null;
  const c = contact.trim().toLowerCase();
  const phone = normalizeKenyanPhone(contact);
  const emailMatch = order.email.toLowerCase() === c;
  const phoneMatch = !!phone && normalizeKenyanPhone(order.phone) === phone;
  if (!emailMatch && !phoneMatch) return null;
  return order;
}

// ─── Admin lifecycle actions ─────────────────────────────────────────────────

export async function cancelOrder(
  orderId: string,
  actor: StaffActor | null,
  reason: string,
): Promise<{ ok: boolean; message: string }> {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) return { ok: false, message: "Order not found" };
  if (["DELIVERED", "RETURNED", "CANCELLED"].includes(order.status)) {
    return { ok: false, message: `Order is already ${order.status.toLowerCase()}` };
  }
  const wasFulfilling = ["PROCESSING", "SUPPLIER_NOTIFIED", "READY_FOR_DISPATCH", "SHIPPED", "OUT_FOR_DELIVERY"].includes(order.status);
  if (wasFulfilling || order.stockReserved) await restoreOwnedStock(orderId);

  // Close any Lipa Mdogo Mdogo plan and pending installment attempts.
  const planClose = await cancelInstallmentPlanForOrder(orderId, reason);

  await db.subOrder.updateMany({ where: { orderId, status: { not: "DELIVERED" } }, data: { status: "CANCELLED" } });
  await reverseCommissionsForOrder(orderId);
  await db.order.update({
    where: { id: orderId },
    data: {
      status: "CANCELLED",
      cancelledAt: new Date(),
      ...(planClose.hadPlan && planClose.wasActive && planClose.paidCents === 0 ? { paymentStatus: "CANCELLED" as const } : {}),
    },
  });

  let refundNote = planClose.hadPlan && planClose.wasActive ? " The installment plan was cancelled." : "";
  const refundableCents = order.paymentStatus === "PAID" ? order.totalCents : planClose.hadPlan && planClose.wasActive ? planClose.paidCents : 0;
  if (refundableCents > 0) {
    const existingRefund = await db.refund.findFirst({ where: { orderId, status: { in: ["REQUESTED", "APPROVED"] } } });
    if (!existingRefund) {
      await db.refund.create({
        data: { orderId, amountCents: refundableCents, reason: `Order cancelled: ${reason || "No reason provided"}`, status: "REQUESTED" },
      });
    }
    refundNote += " A refund request was created.";
  }

  await logAudit({ actor, action: "order.cancelled", entity: "Order", entityId: orderId, meta: { reason, orderNumber: order.orderNumber } });
  await sendOrderStatusNotifications(orderId, "CANCELLED");
  return { ok: true, message: `Order ${order.orderNumber} cancelled.${refundNote}` };
}

export async function addShipment(
  orderId: string,
  input: { courierName: string; trackingNumber?: string | null; subOrderId?: string | null },
  actor: StaffActor | null,
): Promise<{ ok: boolean; message: string }> {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) return { ok: false, message: "Order not found" };
  if (["CANCELLED", "RETURNED", "DELIVERED"].includes(order.status)) return { ok: false, message: `Order is ${order.status.toLowerCase()}` };
  if (!input.courierName.trim()) return { ok: false, message: "Enter the courier name" };

  // A shipment can only be attached to a supplier sub-order that belongs to this order.
  if (input.subOrderId) {
    const sub = await db.subOrder.findFirst({ where: { id: input.subOrderId, orderId }, select: { id: true, status: true } });
    if (!sub) return { ok: false, message: "The selected supplier sub-order does not belong to this order" };
    if (["DELIVERED", "CANCELLED", "FAILED"].includes(sub.status)) {
      return { ok: false, message: "That supplier sub-order is already closed — record the shipment on the order instead" };
    }
  }

  await db.shipment.create({
    data: {
      orderId,
      subOrderId: input.subOrderId ?? null,
      courierName: input.courierName.trim(),
      trackingNumber: input.trackingNumber?.trim() || null,
      status: "shipped",
    },
  });
  if (input.subOrderId) {
    await db.subOrder.update({
      where: { id: input.subOrderId },
      data: { status: "DISPATCHED", dispatchedAt: new Date(), courierName: input.courierName.trim(), trackingNumber: input.trackingNumber?.trim() || null },
    });
  }
  if (["ORDER_RECEIVED", "PAYMENT_CONFIRMED", "PROCESSING", "SUPPLIER_NOTIFIED", "READY_FOR_DISPATCH"].includes(order.status)) {
    await db.order.update({ where: { id: orderId }, data: { status: "SHIPPED" } });
  }
  await logAudit({ actor, action: "order.shipped", entity: "Order", entityId: orderId, meta: { courier: input.courierName, tracking: input.trackingNumber ?? null } });
  await sendOrderStatusNotifications(orderId, "SHIPPED", { courier: input.courierName, tracking: input.trackingNumber ?? undefined });
  return { ok: true, message: "Shipment recorded and customer notified" };
}

export async function updateOrderStatus(
  orderId: string,
  status: string,
  actor: StaffActor | null,
): Promise<{ ok: boolean; message: string }> {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) return { ok: false, message: "Order not found" };
  if (status !== "CANCELLED") {
    const plan = await db.installmentPlan.findUnique({ where: { orderId }, select: { status: true } });
    if (plan && plan.status !== "COMPLETED") {
      return { ok: false, message: "The Lipa Mdogo Mdogo plan must be fully paid before this order can move into fulfilment." };
    }
  }

  if (status === "DELIVERED") {
    const res = await markOrderDelivered(orderId, { actor });
    if (res.ok) await logAudit({ actor, action: "order.status", entity: "Order", entityId: orderId, meta: { from: order.status, to: "DELIVERED" } });
    return res.ok ? { ok: true, message: "Order marked delivered" } : { ok: false, message: "Order cannot be delivered from its current state" };
  }
  if (status === "CANCELLED") return cancelOrder(orderId, actor, "Cancelled by staff");
  if (!["READY_FOR_DISPATCH", "SHIPPED", "OUT_FOR_DELIVERY", "PROCESSING"].includes(status)) {
    return { ok: false, message: "Unsupported status transition" };
  }
  if (["CANCELLED", "RETURNED", "DELIVERED"].includes(order.status)) return { ok: false, message: `Order is ${order.status.toLowerCase()}` };

  await db.order.update({ where: { id: orderId }, data: { status: status as "READY_FOR_DISPATCH" | "SHIPPED" | "OUT_FOR_DELIVERY" | "PROCESSING" } });
  await logAudit({ actor, action: "order.status", entity: "Order", entityId: orderId, meta: { from: order.status, to: status } });
  await sendOrderStatusNotifications(orderId, status);
  return { ok: true, message: "Order status updated" };
}

/** Expire abandoned carts (called by cron). */
export async function abandonStaleCarts(): Promise<number> {
  const cutoff = new Date(Date.now() - 7 * 24 * 60 * 60 * 1000);
  const res = await db.cart.updateMany({
    where: { status: "ACTIVE", updatedAt: { lt: cutoff }, items: { none: {} } },
    data: { status: "ABANDONED" },
  });
  return res.count;
}

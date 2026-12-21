import "server-only";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/audit";
import { randomCode, slugify } from "@/lib/utils";
import { sendOrderStatusNotifications } from "@/modules/notifications/service";
import { markSubOrderDelivered } from "@/modules/orders/fulfilment";
import { refreshSupplierScore } from "./settlements";

type Actor = { id: string; name: string; role: "SUPER_ADMIN" | "OPS_MANAGER" | "PRODUCT_MANAGER" | "FINANCE_MANAGER" | "SUPPORT" } | null;

// ─── Onboarding ──────────────────────────────────────────────────────────────

export type SupplierRegistrationInput = {
  businessName: string;
  contactPerson: string;
  phone: string;
  email: string;
  location: string;
  regNumber?: string;
  kraPin?: string;
  categories: string[];
  fulfilmentCapacityPerDay?: number;
  returnPolicyDays?: number;
  payoutMethod: "MPESA" | "BANK";
  payoutDetails: string;
  notes?: string;
};

export async function registerSupplier(userId: string, input: SupplierRegistrationInput): Promise<{ ok: boolean; error?: string }> {
  const existing = await db.supplier.findFirst({ where: { OR: [{ userId }, { email: input.email.toLowerCase() }] } });
  if (existing) return { ok: false, error: "A supplier application already exists for this account or email" };
  await db.supplier.create({
    data: {
      userId,
      businessName: input.businessName.trim(),
      contactPerson: input.contactPerson.trim(),
      phone: input.phone.trim(),
      email: input.email.trim().toLowerCase(),
      location: input.location.trim(),
      regNumber: input.regNumber?.trim() || null,
      kraPin: input.kraPin?.trim() || null,
      categories: input.categories,
      fulfilmentCapacityPerDay: input.fulfilmentCapacityPerDay ?? null,
      returnPolicyDays: input.returnPolicyDays ?? 7,
      payoutMethod: input.payoutMethod,
      payoutDetails: input.payoutDetails.trim(),
      notes: input.notes?.trim() || null,
      status: "PENDING",
    },
  });
  return { ok: true };
}

// ─── Supplier product submission / management ────────────────────────────────

export type SupplierProductInput = {
  name: string;
  categoryId: string;
  brandName?: string;
  description: string;
  highlights?: string[];
  specs?: { label: string; value: string }[];
  condition?: "NEW" | "REFURBISHED" | "USED";
  warrantyMonths?: number;
  warrantyInfo?: string;
  weightGrams?: number;
  wholesaleCents: number;
  suggestedRetailCents: number;
  stock: number;
  leadTimeDays?: number;
  imageUrl?: string;
};

async function resolveBrandId(brandName?: string): Promise<string | null> {
  const name = brandName?.trim();
  if (!name) return null;
  const slug = slugify(name);
  const brand = await db.brand.upsert({ where: { slug }, create: { name, slug }, update: {} });
  return brand.id;
}

/** Supplier submits a new product for Chap review. It is NOT visible until an admin approves it. */
export async function submitSupplierProduct(supplierId: string, input: SupplierProductInput): Promise<{ ok: boolean; error?: string; productId?: string }> {
  if (!input.name.trim() || input.name.trim().length < 3) return { ok: false, error: "Enter a product name" };
  if (!input.description.trim() || input.description.trim().length < 20) return { ok: false, error: "Description must be at least 20 characters" };
  if (input.wholesaleCents <= 0) return { ok: false, error: "Enter a valid wholesale price" };
  if (input.suggestedRetailCents <= 0) return { ok: false, error: "Enter a valid suggested retail price" };
  if (input.suggestedRetailCents < input.wholesaleCents) return { ok: false, error: "Suggested retail price cannot be below your wholesale price" };
  const category = await db.category.findUnique({ where: { id: input.categoryId } });
  if (!category) return { ok: false, error: "Choose a valid category" };

  const brandId = await resolveBrandId(input.brandName);
  const slug = `${slugify(input.name)}-${randomCode(4).toLowerCase()}`;
  const sku = `SUP-${randomCode(8)}`;
  const stock = Math.max(0, Math.floor(input.stock || 0));

  const product = await db.product.create({
    data: {
      name: input.name.trim(),
      slug,
      sku,
      categoryId: input.categoryId,
      brandId,
      description: input.description.trim(),
      highlights: (input.highlights ?? []).filter(Boolean),
      specs: (input.specs ?? []).filter((s) => s.label && s.value),
      condition: input.condition ?? "NEW",
      warrantyMonths: Math.max(0, input.warrantyMonths ?? 0),
      warrantyInfo: input.warrantyInfo?.trim() || null,
      status: "PENDING_REVIEW",
      source: "SUPPLIER",
      supplierId,
      weightGrams: Math.max(0, input.weightGrams ?? 500),
      priceCents: input.suggestedRetailCents,
      costCents: input.wholesaleCents,
      stock,
      deliveryEstimateText: `${input.leadTimeDays ?? 2}–${(input.leadTimeDays ?? 2) + 3} days`,
      images: { create: [{ url: input.imageUrl?.trim() || "/products/placeholder.svg", alt: input.name.trim(), sortOrder: 0 }] },
      offers: { create: [{ supplierId, wholesaleCents: input.wholesaleCents, stock, leadTimeDays: input.leadTimeDays ?? 2, isPrimary: true }] },
    },
  });
  return { ok: true, productId: product.id };
}

/** Supplier updates descriptive fields + wholesale price of their own product. */
export async function updateSupplierProduct(
  supplierId: string,
  productId: string,
  input: Partial<Pick<SupplierProductInput, "name" | "description" | "highlights" | "specs" | "warrantyMonths" | "warrantyInfo" | "wholesaleCents" | "stock" | "leadTimeDays" | "imageUrl" | "weightGrams">>,
): Promise<{ ok: boolean; error?: string }> {
  const product = await db.product.findFirst({ where: { id: productId, supplierId } });
  if (!product) return { ok: false, error: "Product not found" };

  const data: Record<string, unknown> = {};
  let needsReview = false;
  if (input.name !== undefined && input.name.trim().length >= 3 && input.name.trim() !== product.name) {
    data.name = input.name.trim();
    needsReview = product.status === "ACTIVE";
  }
  if (input.description !== undefined && input.description.trim().length >= 20) data.description = input.description.trim();
  if (input.highlights !== undefined) data.highlights = input.highlights.filter(Boolean);
  if (input.specs !== undefined) data.specs = input.specs.filter((s) => s.label && s.value);
  if (input.warrantyMonths !== undefined) data.warrantyMonths = Math.max(0, input.warrantyMonths);
  if (input.warrantyInfo !== undefined) data.warrantyInfo = input.warrantyInfo.trim() || null;
  if (input.weightGrams !== undefined) data.weightGrams = Math.max(0, input.weightGrams);
  if (input.wholesaleCents !== undefined && input.wholesaleCents > 0) {
    if (product.status === "ACTIVE" && input.wholesaleCents > product.priceCents) {
      return { ok: false, error: "Wholesale price cannot exceed the current retail price. Contact Chap merchandising to adjust retail pricing first." };
    }
    data.costCents = input.wholesaleCents;
  }
  if (input.stock !== undefined) data.stock = Math.max(0, Math.floor(input.stock));
  if (needsReview) data.status = "PENDING_REVIEW";
  if (input.imageUrl !== undefined && input.imageUrl.trim()) {
    await db.productImage.deleteMany({ where: { productId } });
    await db.productImage.create({ data: { productId, url: input.imageUrl.trim(), alt: product.name, sortOrder: 0 } });
  }
  await db.product.update({ where: { id: productId }, data });

  // Keep the primary supplier offer in sync (wholesale cost, stock, lead time)
  const offerData: Record<string, unknown> = {};
  if (input.wholesaleCents !== undefined && input.wholesaleCents > 0) offerData.wholesaleCents = input.wholesaleCents;
  if (input.stock !== undefined) offerData.stock = Math.max(0, Math.floor(input.stock));
  if (input.leadTimeDays !== undefined) offerData.leadTimeDays = Math.max(1, input.leadTimeDays);
  if (Object.keys(offerData).length > 0) {
    await db.supplierOffer.upsert({
      where: { productId_supplierId: { productId, supplierId } },
      create: { productId, supplierId, wholesaleCents: input.wholesaleCents ?? product.costCents ?? 0, stock: input.stock ?? product.stock, leadTimeDays: input.leadTimeDays ?? 2, isPrimary: true },
      update: offerData,
    });
  }
  return { ok: true };
}

/** Admin approves a supplier submission and sets the final retail price. */
export async function approveSupplierProduct(
  productId: string,
  input: { retailPriceCents: number; featured?: boolean },
  actor: Actor,
): Promise<{ ok: boolean; error?: string }> {
  const product = await db.product.findUnique({ where: { id: productId }, include: { offers: { orderBy: { isPrimary: "desc" }, take: 1 } } });
  if (!product) return { ok: false, error: "Product not found" };
  if (input.retailPriceCents <= 0) return { ok: false, error: "Enter a valid retail price" };
  const cost = product.offers[0]?.wholesaleCents ?? product.costCents ?? 0;
  await db.product.update({
    where: { id: productId },
    data: {
      status: "ACTIVE",
      approvedAt: new Date(),
      priceCents: input.retailPriceCents,
      costCents: cost,
      ...(input.featured !== undefined ? { featured: input.featured } : {}),
    },
  });
  await logAudit({ actor, action: "product.approved", entity: "Product", entityId: productId, meta: { retailPriceCents: input.retailPriceCents, costCents: cost } });
  return { ok: true };
}

// ─── Sub-order fulfilment (supplier portal) ──────────────────────────────────

async function ownedSubOrder(subOrderId: string, supplierId: string) {
  return db.subOrder.findFirst({ where: { id: subOrderId, supplierId }, include: { order: true } });
}

export async function supplierConfirmSubOrder(subOrderId: string, supplierId: string): Promise<{ ok: boolean; message: string }> {
  const sub = await ownedSubOrder(subOrderId, supplierId);
  if (!sub) return { ok: false, message: "Order not found" };
  if (sub.status !== "NOTIFIED") return { ok: false, message: "This order has already been confirmed" };
  await db.subOrder.update({ where: { id: subOrderId }, data: { status: "CONFIRMED", confirmedAt: new Date() } });
  return { ok: true, message: "Order confirmed. Please prepare the items for dispatch." };
}

export async function supplierDispatchSubOrder(
  subOrderId: string,
  supplierId: string,
  input: { courierName: string; trackingNumber?: string },
): Promise<{ ok: boolean; message: string }> {
  const sub = await ownedSubOrder(subOrderId, supplierId);
  if (!sub) return { ok: false, message: "Order not found" };
  if (!["NOTIFIED", "CONFIRMED", "PROCESSING"].includes(sub.status)) return { ok: false, message: "This order cannot be dispatched from its current state" };
  if (!input.courierName.trim()) return { ok: false, message: "Enter the courier / delivery service name" };
  const now = new Date();
  await db.subOrder.update({
    where: { id: subOrderId },
    data: { status: "DISPATCHED", dispatchedAt: now, confirmedAt: sub.confirmedAt ?? now, courierName: input.courierName.trim(), trackingNumber: input.trackingNumber?.trim() || null },
  });
  await db.shipment.create({
    data: { orderId: sub.orderId, subOrderId, courierName: input.courierName.trim(), trackingNumber: input.trackingNumber?.trim() || null, status: "shipped" },
  });
  const order = sub.order;
  if (["ORDER_RECEIVED", "PAYMENT_CONFIRMED", "PROCESSING", "SUPPLIER_NOTIFIED", "READY_FOR_DISPATCH"].includes(order.status)) {
    await db.order.update({ where: { id: order.id }, data: { status: "SHIPPED" } });
    await sendOrderStatusNotifications(order.id, "SHIPPED", { courier: input.courierName, tracking: input.trackingNumber });
  }
  await refreshSupplierScore(supplierId);
  return { ok: true, message: "Dispatch recorded. The customer has been notified." };
}

export async function supplierMarkSubOrderDelivered(
  subOrderId: string,
  supplierId: string,
  input: { proofUrl?: string; courierName?: string; trackingNumber?: string },
): Promise<{ ok: boolean; message: string }> {
  const sub = await ownedSubOrder(subOrderId, supplierId);
  if (!sub) return { ok: false, message: "Order not found" };
  if (sub.status === "CANCELLED" || sub.status === "FAILED") return { ok: false, message: "Order is closed" };
  const res = await markSubOrderDelivered(subOrderId, { proofUrl: input.proofUrl, courierName: input.courierName, trackingNumber: input.trackingNumber });
  return res.ok ? { ok: true, message: "Marked as delivered" } : { ok: false, message: "Could not mark as delivered" };
}

export async function supplierFailSubOrder(subOrderId: string, supplierId: string, reason: string): Promise<{ ok: boolean; message: string }> {
  const sub = await ownedSubOrder(subOrderId, supplierId);
  if (!sub) return { ok: false, message: "Order not found" };
  if (["DELIVERED", "CANCELLED", "FAILED"].includes(sub.status)) return { ok: false, message: "Order is already closed" };
  await db.subOrder.update({ where: { id: subOrderId }, data: { status: "FAILED", notes: `Supplier reported failure: ${reason || "no reason given"}` } });
  const { notify } = await import("@/lib/notify");
  const { getSettings } = await import("@/lib/settings");
  const settings = await getSettings();
  await notify({
    channel: "SYSTEM",
    to: settings.supportEmail,
    template: "supplier_suborder_failed",
    orderId: sub.orderId,
    subject: `Supplier could not fulfil ${sub.order.orderNumber}`,
    body: `Sub-order ${subOrderId} on order ${sub.order.orderNumber} was marked FAILED by the supplier. Reason: ${reason || "not given"}. Please reassign, source alternatively, or refund the customer.`,
  });
  await refreshSupplierScore(supplierId);
  return { ok: true, message: "Chap operations has been notified. They will reassign or refund the customer." };
}

// ─── Supplier payouts ────────────────────────────────────────────────────────

export async function supplierSettlementSummary(supplierId: string) {
  const groups = await db.supplierSettlement.groupBy({
    by: ["status"],
    where: { supplierId },
    _sum: { netCents: true },
  });
  const get = (s: string) => groups.find((g) => g.status === s)?._sum.netCents ?? 0;
  const pendingPayouts = await db.payout.aggregate({
    where: { supplierId, status: { in: ["REQUESTED", "APPROVED", "PROCESSING"] } },
    _sum: { amountCents: true },
  });
  const payable = get("PENDING") + get("APPROVED");
  const reserved = pendingPayouts._sum.amountCents ?? 0;
  return { pendingCents: get("PENDING"), approvedCents: get("APPROVED"), paidCents: get("PAID"), availableCents: Math.max(0, payable - reserved), reservedCents: reserved };
}

export async function requestSupplierPayout(supplierId: string, amountCents: number): Promise<{ ok: boolean; message: string }> {
  if (!Number.isFinite(amountCents) || amountCents < 100_000) return { ok: false, message: "Minimum payout request is KES 1,000" };
  const summary = await supplierSettlementSummary(supplierId);
  if (amountCents > summary.availableCents) return { ok: false, message: "Amount exceeds your available settled balance" };
  const supplier = await db.supplier.findUnique({ where: { id: supplierId }, select: { payoutMethod: true } });
  await db.payout.create({
    data: { payeeType: "supplier", supplierId, amountCents, method: supplier?.payoutMethod ?? "MPESA", status: "REQUESTED" },
  });
  return { ok: true, message: "Payout request submitted" };
}

/** When a supplier payout is marked PAID, settle the oldest unpaid settlements up to the payout amount. */
export async function settleSupplierPayout(payoutId: string): Promise<void> {
  const payout = await db.payout.findUnique({ where: { id: payoutId } });
  if (!payout || payout.payeeType !== "supplier" || !payout.supplierId) return;
  const settlements = await db.supplierSettlement.findMany({
    where: { supplierId: payout.supplierId, status: { in: ["PENDING", "APPROVED"] } },
    orderBy: { createdAt: "asc" },
  });
  let remaining = payout.amountCents;
  for (const s of settlements) {
    if (remaining <= 0) break;
    if (s.netCents <= remaining) {
      await db.supplierSettlement.update({ where: { id: s.id }, data: { status: "PAID", paidAt: new Date(), paidById: payout.processedById ?? null } });
      remaining -= s.netCents;
    }
  }
}

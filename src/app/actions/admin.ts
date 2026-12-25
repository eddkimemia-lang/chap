"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { Prisma, ProductStatus, Role } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole, STAFF_ROLES, type SessionUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getSettings } from "@/lib/settings";
import { invalidateTtl } from "@/lib/ttl-cache";
import { formatKES } from "@/lib/money";
import { slugify, randomCode } from "@/lib/utils";
import { notify } from "@/lib/notify";
import type { ActionState } from "@/lib/form";
import { computePricing } from "@/modules/pricing/engine";
import { adjustProductStock, setWarehouseStock } from "@/modules/inventory/service";
import { approveSupplierProduct } from "@/modules/suppliers/service";
import {
  cancelOrder,
  addShipment,
  updateOrderStatus,
} from "@/modules/orders/service";
import {
  confirmManualPayment,
  confirmCodOrder,
  queryMpesaPaymentStatus,
  processRefund,
  recordInstallmentPaymentManually,
} from "@/modules/payments/service";
import { settleCommissionsForPayout } from "@/modules/commissions/service";
import { settleSupplierPayout } from "@/modules/suppliers/service";

// ─── Helpers ─────────────────────────────────────────────────────────────────

type StaffRole = "SUPER_ADMIN" | "OPS_MANAGER" | "PRODUCT_MANAGER" | "FINANCE_MANAGER" | "SUPPORT";
type StaffActor = { id: string; name: string; role: StaffRole };

const ROLES = {
  admin: ["SUPER_ADMIN"] as Role[],
  products: ["SUPER_ADMIN", "PRODUCT_MANAGER", "OPS_MANAGER"] as Role[],
  orders: ["SUPER_ADMIN", "OPS_MANAGER", "SUPPORT"] as Role[],
  finance: ["SUPER_ADMIN", "FINANCE_MANAGER"] as Role[],
  payments: ["SUPER_ADMIN", "FINANCE_MANAGER", "OPS_MANAGER"] as Role[],
  partners: ["SUPER_ADMIN", "OPS_MANAGER"] as Role[],
  content: ["SUPER_ADMIN", "PRODUCT_MANAGER", "OPS_MANAGER"] as Role[],
  staff: STAFF_ROLES,
};

function actorOf(user: SessionUser): StaffActor {
  return user as unknown as StaffActor;
}

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const optStr = (fd: FormData, k: string) => {
  const v = str(fd, k);
  return v.length ? v : null;
};
const bool = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return v === "on" || v === "true" || v === "1" || v === "yes";
};
const numOrNull = (fd: FormData, k: string) => {
  const v = str(fd, k);
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const kesToCents = (fd: FormData, k: string) => {
  const v = str(fd, k).replace(/[, ]/g, "");
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
};
const dateOrNull = (fd: FormData, k: string) => {
  const v = str(fd, k);
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

function touch() {
  revalidatePath("/admin", "layout");
  // Product edits can change storefront caches (brand facets, deal map, category pages).
  invalidateTtl("catalog:");
}

async function pricingFor(
  product: { costCents: number | null; resellerCommissionPct: number | null; minMarginPct: number | null; category: { minMarginPct: number } },
  sellingPriceCents: number,
  discountPct = 0,
) {
  const settings = await getSettings();
  return computePricing({
    costCents: product.costCents ?? 0,
    sellingPriceCents,
    paymentFeePct: settings.paymentFeePct,
    resellerCommissionPct: product.resellerCommissionPct ?? settings.defaultResellerCommissionPct,
    deliverySubsidyCents: settings.deliverySubsidyCents,
    minMarginPct: product.minMarginPct ?? product.category.minMarginPct,
    discountPct,
  });
}

function floorMessage(priceCents: number, r: ReturnType<typeof computePricing>): string {
  return `KES ${(priceCents / 100).toLocaleString()} is below the profitability floor for this product. Minimum viable price: ${formatKES(r.minPriceCents)} (suggested ${formatKES(r.suggestedPriceCents)}). A Super Admin can explicitly approve below-floor pricing.`;
}

// ─── Products ────────────────────────────────────────────────────────────────

function parseLines(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
}

function parseSpecs(raw: string): { label: string; value: string }[] {
  return parseLines(raw)
    .map((line) => {
      const idx = line.search(/[:|]/);
      if (idx <= 0) return null;
      const label = line.slice(0, idx).trim();
      const value = line.slice(idx + 1).trim();
      return label && value ? { label, value } : null;
    })
    .filter((x): x is { label: string; value: string } => x !== null);
}

async function uniqueProductSlug(base: string, excludeId?: string): Promise<string> {
  const root = slugify(base) || "product";
  let slug = root;
  for (let i = 0; i < 6; i++) {
    const clash = await db.product.findUnique({ where: { slug }, select: { id: true } });
    if (!clash || clash.id === excludeId) return slug;
    slug = `${root}-${randomCode(3).toLowerCase()}`;
  }
  return `${root}-${randomCode(6).toLowerCase()}`;
}

export async function saveProductAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.products);
  const actor = actorOf(user);

  const id = optStr(fd, "id");
  const name = str(fd, "name");
  const categoryId = str(fd, "categoryId");
  const description = str(fd, "description");
  const statusRaw = str(fd, "status") || "DRAFT";
  const status = (["DRAFT", "PENDING_REVIEW", "ACTIVE", "DISABLED"].includes(statusRaw) ? statusRaw : "DRAFT") as ProductStatus;
  const priceCents = kesToCents(fd, "priceKes");
  const compareRaw = kesToCents(fd, "compareAtKes");
  const costCents = kesToCents(fd, "costKes");
  const stock = Math.max(0, Math.floor(numOrNull(fd, "stock") ?? 0));
  const lowStockAt = Math.max(0, Math.floor(numOrNull(fd, "lowStockAt") ?? 3));
  const conditionRaw = str(fd, "condition") || "NEW";
  const condition = (["NEW", "REFURBISHED", "USED"].includes(conditionRaw) ? conditionRaw : "NEW") as "NEW" | "REFURBISHED" | "USED";
  const shippingRaw = str(fd, "shippingClass") || "STANDARD";
  const shippingClass = (["STANDARD", "HEAVY", "FRAGILE"].includes(shippingRaw) ? shippingRaw : "STANDARD") as "STANDARD" | "HEAVY" | "FRAGILE";
  const sourceRaw = str(fd, "source") || "OWNED";
  const source = (sourceRaw === "SUPPLIER" ? "SUPPLIER" : "OWNED") as "OWNED" | "SUPPLIER";
  const supplierId = source === "SUPPLIER" ? optStr(fd, "supplierId") : null;
  const featured = bool(fd, "featured");
  const approveBelowFloor = bool(fd, "approveBelowFloor");
  const brandName = optStr(fd, "brandName");
  const resellerPct = numOrNull(fd, "resellerCommissionPct");
  const minMarginPct = numOrNull(fd, "minMarginPct");
  const warrantyMonths = Math.max(0, Math.floor(numOrNull(fd, "warrantyMonths") ?? 0));
  const weightGrams = Math.max(0, Math.floor(numOrNull(fd, "weightGrams") ?? 0));
  const highlights = parseLines(str(fd, "highlights"));
  const specs = parseSpecs(str(fd, "specs"));
  const imageUrls = parseLines(str(fd, "imageUrls"));
  const compareAtCents = compareRaw && priceCents && compareRaw > priceCents ? compareRaw : null;

  const existing = id
    ? await db.product.findUnique({
        where: { id },
        select: { id: true, status: true, priceCents: true, costCents: true, slug: true, sku: true, supplierId: true, source: true },
      })
    : null;
  if (id && !existing) return { ok: false, message: "Product not found" };

  if (name.length < 3) return { ok: false, message: "Enter a product name (at least 3 characters)" };
  if (!categoryId) return { ok: false, message: "Choose a category" };
  const category = await db.category.findUnique({ where: { id: categoryId }, include: { parent: { select: { minMarginPct: true } } } });
  if (!category) return { ok: false, message: "Category not found" };
  if (description.length < 20) return { ok: false, message: "Description must be at least 20 characters" };
  if (!priceCents || priceCents <= 0) return { ok: false, message: "Enter a valid selling price in KES" };
  if (costCents !== null && costCents < 0) return { ok: false, message: "Cost price cannot be negative" };
  if (resellerPct !== null && (resellerPct < 0 || resellerPct > 50)) return { ok: false, message: "Reseller commission must be between 0 and 50%" };
  if (minMarginPct !== null && (minMarginPct < 0 || minMarginPct > 80)) return { ok: false, message: "Minimum margin must be between 0 and 80%" };

  if (source === "SUPPLIER") {
    if (!supplierId) return { ok: false, message: "Choose the supplier that fulfils this dropshipping product" };
    const supplier = await db.supplier.findUnique({ where: { id: supplierId }, select: { businessName: true, status: true } });
    if (!supplier) return { ok: false, message: "Supplier not found" };
    // Existing listings may keep their supplier while it is being re-verified; new assignments require approval.
    if (supplier.status !== "APPROVED" && existing?.supplierId !== supplierId) {
      return { ok: false, message: `${supplier.businessName} is not an approved supplier, so it cannot fulfil this product yet.` };
    }
  }

  // Slug and SKU are editable on existing products; validate uniqueness before writing.
  let slug: string | undefined;
  let sku: string | undefined;
  if (existing) {
    const requestedSlug = slugify(str(fd, "slug")) || existing.slug;
    if (requestedSlug !== existing.slug) {
      const slugClash = await db.product.findUnique({ where: { slug: requestedSlug }, select: { id: true } });
      if (slugClash && slugClash.id !== existing.id) return { ok: false, message: `The URL slug "${requestedSlug}" is already used by another product` };
    }
    slug = requestedSlug;
    const requestedSku = optStr(fd, "sku") ?? existing.sku;
    if (requestedSku !== existing.sku) {
      const skuClash = await db.product.findUnique({ where: { sku: requestedSku }, select: { id: true } });
      if (skuClash && skuClash.id !== existing.id) return { ok: false, message: `SKU "${requestedSku}" is already in use by another product` };
    }
    sku = requestedSku;
  }

  // Profitability floor guard
  if (costCents && costCents > 0) {
    const r = computePricing({
      costCents,
      sellingPriceCents: priceCents,
      paymentFeePct: (await getSettings()).paymentFeePct,
      resellerCommissionPct: resellerPct ?? (await getSettings()).defaultResellerCommissionPct,
      deliverySubsidyCents: (await getSettings()).deliverySubsidyCents,
      minMarginPct: minMarginPct ?? category.minMarginPct,
    });
    if (r.flags.lossMaking || r.flags.belowMinMargin) {
      if (!(user.role === "SUPER_ADMIN" && approveBelowFloor)) {
        return { ok: false, message: floorMessage(priceCents, r) };
      }
    }
  }

  let brandId: string | null = null;
  if (brandName) {
    const bSlug = slugify(brandName);
    if (!bSlug) return { ok: false, message: "Enter a valid brand name using letters or numbers" };
    const brand = await db.brand.upsert({ where: { slug: bSlug }, create: { name: brandName, slug: bSlug }, update: {} });
    brandId = brand.id;
  }

  const common = {
    name,
    categoryId,
    brandId,
    description,
    highlights,
    specs,
    condition,
    warrantyMonths,
    warrantyInfo: optStr(fd, "warrantyInfo"),
    status,
    featured,
    source,
    supplierId,
    shippingClass,
    weightGrams,
    deliveryEstimateText: optStr(fd, "deliveryEstimateText"),
    priceCents,
    compareAtCents,
    costCents,
    resellerCommissionPct: resellerPct,
    minMarginPct,
    stock,
    lowStockAt,
    seoTitle: optStr(fd, "seoTitle"),
    seoDescription: optStr(fd, "seoDescription"),
    keywords: optStr(fd, "keywords"),
    ...(status === "ACTIVE" ? { approvedAt: new Date() } : {}),
  };

  let productId: string;
  let previousSlug: string | null = null;
  let previousSku: string | null = null;
  if (id && existing) {
    previousSlug = existing.slug;
    previousSku = existing.sku;
    await db.product.update({
      where: { id },
      data: { ...common, slug, sku } as Prisma.ProductUncheckedUpdateInput,
    });
    productId = id;
    await logAudit({
      actor,
      action: "product.updated",
      entity: "Product",
      entityId: id,
      meta: { name, priceCents, costCents, status, slug, sku, previousSlug, previousSku },
    });
  } else {
    const newSlug = await uniqueProductSlug(str(fd, "slug") || name);
    const newSku = optStr(fd, "sku") ?? `CHAP-${randomCode(6)}`;
    const skuClash = await db.product.findUnique({ where: { sku: newSku }, select: { id: true } });
    if (skuClash) return { ok: false, message: `SKU ${newSku} is already in use` };
    const created = await db.product.create({ data: { ...common, slug: newSlug, sku: newSku } as Prisma.ProductUncheckedCreateInput });
    productId = created.id;
    await logAudit({ actor, action: "product.created", entity: "Product", entityId: productId, meta: { name, priceCents, costCents, status, slug: newSlug, sku: newSku } });
  }

  if (costCents && costCents > 0 && (user.role === "SUPER_ADMIN" && approveBelowFloor)) {
    const r = await pricingFor({ costCents, resellerCommissionPct: resellerPct, minMarginPct, category }, priceCents);
    if (r.flags.lossMaking || r.flags.belowMinMargin) {
      await logAudit({ actor, action: "pricing.floor_override", entity: "Product", entityId: productId, meta: { priceCents, minPriceCents: r.minPriceCents } });
    }
  }

  await db.productImage.deleteMany({ where: { productId } });
  const urls = imageUrls.length > 0 ? imageUrls : ["/products/placeholder.svg"];
  await db.productImage.createMany({ data: urls.map((url, i) => ({ productId, url, alt: name, sortOrder: i })) });

  // Keep supplier offer in sync when sourced from a supplier
  if (source === "SUPPLIER" && supplierId && costCents && costCents > 0) {
    await db.supplierOffer.upsert({
      where: { productId_supplierId: { productId, supplierId } },
      create: { productId, supplierId, wholesaleCents: costCents, stock, leadTimeDays: 2, isPrimary: true },
      update: { wholesaleCents: costCents, stock, isPrimary: true },
    });
  }

  touch();
  if (!id) redirect(`/admin/products/${productId}?created=1`);
  return { ok: true, message: "Product saved" };
}

export async function setProductStatusAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.products);
  const productId = str(fd, "productId");
  const statusRaw = str(fd, "status");
  if (!["DRAFT", "PENDING_REVIEW", "ACTIVE", "DISABLED"].includes(statusRaw)) return { ok: false, message: "Invalid status" };
  const status = statusRaw as ProductStatus;
  const product = await db.product.findUnique({ where: { id: productId }, select: { id: true, name: true, status: true } });
  if (!product) return { ok: false, message: "Product not found" };
  await db.product.update({ where: { id: productId }, data: { status, ...(status === "ACTIVE" ? { approvedAt: new Date() } : {}) } });
  await logAudit({ actor: actorOf(user), action: "product.status", entity: "Product", entityId: productId, meta: { from: product.status, to: status } });
  touch();
  return { ok: true, message: `${product.name} is now ${status.toLowerCase().replace("_", " ")}` };
}

export async function rejectProductAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.products);
  const productId = str(fd, "productId");
  const reason = str(fd, "reason");
  const product = await db.product.findUnique({ where: { id: productId }, include: { supplier: { select: { email: true, businessName: true, userId: true } } } });
  if (!product) return { ok: false, message: "Product not found" };
  await db.product.update({ where: { id: productId }, data: { status: "DISABLED" } });
  await logAudit({ actor: actorOf(user), action: "product.rejected", entity: "Product", entityId: productId, meta: { name: product.name, reason } });
  if (product.supplier) {
    await notify({
      channel: "EMAIL",
      to: product.supplier.email,
      userId: product.supplier.userId,
      template: "supplier_product_rejected",
      subject: `Your product "${product.name}" was not approved`,
      body: `Hello ${product.supplier.businessName},\n\nThank you for submitting "${product.name}". After review, we are unable to list it at this time.${reason ? `\n\nReason: ${reason}` : ""}\n\nYou can update the product in your supplier portal and resubmit it for review.\n\nCHAP Marketplace Team`,
    });
  }
  touch();
  return { ok: true, message: `${product.name} rejected` };
}

/** Form-action variant of rejectProductAction so admins can type a rejection reason. */
export async function rejectProductFormAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return rejectProductAction(fd);
}

export async function deleteProductAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(["SUPER_ADMIN", "PRODUCT_MANAGER"] as Role[]);
  const productId = str(fd, "productId");
  const product = await db.product.findUnique({ where: { id: productId }, include: { _count: { select: { orderItems: true } } } });
  if (!product) return { ok: false, message: "Product not found" };
  if (product._count.orderItems > 0) {
    await db.product.update({ where: { id: productId }, data: { status: "DISABLED" } });
    await logAudit({ actor: actorOf(user), action: "product.disabled", entity: "Product", entityId: productId, meta: { reason: "has orders" } });
    touch();
    return { ok: true, message: "Product has order history — it was disabled instead of deleted" };
  }
  await db.product.delete({ where: { id: productId } });
  await logAudit({ actor: actorOf(user), action: "product.deleted", entity: "Product", entityId: productId, meta: { name: product.name, sku: product.sku } });
  touch();
  return { ok: true, message: `Deleted ${product.name}` };
}

export async function approveSupplierProductAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.products);
  const productId = str(fd, "productId");
  const retailPriceCents = kesToCents(fd, "retailPriceKes");
  const featured = bool(fd, "featured");
  const approveBelowFloor = bool(fd, "approveBelowFloor");
  if (!retailPriceCents || retailPriceCents <= 0) return { ok: false, message: "Enter a valid retail price in KES" };

  const product = await db.product.findUnique({
    where: { id: productId },
    include: { category: { select: { minMarginPct: true } }, offers: { orderBy: { isPrimary: "desc" }, take: 1 } },
  });
  if (!product) return { ok: false, message: "Product not found" };
  const cost = product.offers[0]?.wholesaleCents ?? product.costCents ?? 0;
  const r = await pricingFor({ costCents: cost, resellerCommissionPct: product.resellerCommissionPct, minMarginPct: product.minMarginPct, category: product.category }, retailPriceCents);
  const belowFloor = r.flags.lossMaking || r.flags.belowMinMargin;
  if (belowFloor && !(user.role === "SUPER_ADMIN" && approveBelowFloor)) {
    return { ok: false, message: floorMessage(retailPriceCents, r) };
  }
  const res = await approveSupplierProduct(productId, { retailPriceCents, featured }, actorOf(user));
  if (!res.ok) return { ok: false, message: res.error ?? "Could not approve product" };
  if (belowFloor) {
    await logAudit({ actor: actorOf(user), action: "pricing.floor_override", entity: "Product", entityId: productId, meta: { retailPriceCents, minPriceCents: r.minPriceCents, context: "supplier_approval" } });
  }
  touch();
  return { ok: true, message: `Approved at ${formatKES(retailPriceCents)} and published` };
}

export async function adjustStockAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole([...ROLES.products, "SUPPORT"] as Role[]);
  const productId = str(fd, "productId");
  const variantId = optStr(fd, "variantId");
  const quantity = numOrNull(fd, "quantity");
  const reason = optStr(fd, "reason") ?? undefined;
  if (quantity === null || quantity < 0) return { ok: false, message: "Enter a stock quantity of 0 or more" };
  const res = await adjustProductStock(productId, quantity, { variantId, reason }, actorOf(user));
  if (res.ok) touch();
  return { ok: res.ok, message: res.message };
}

export async function setWarehouseStockAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole([...ROLES.products, "SUPPORT"] as Role[]);
  const productId = str(fd, "productId");
  const warehouseId = str(fd, "warehouseId");
  const variantId = optStr(fd, "variantId");
  const quantity = numOrNull(fd, "quantity");
  const reorderLevel = numOrNull(fd, "reorderLevel");
  if (!warehouseId) return { ok: false, message: "Choose a warehouse" };
  if (!productId) return { ok: false, message: "Choose a product" };
  if (quantity === null || quantity < 0) return { ok: false, message: "Enter a quantity of 0 or more" };
  const product = await db.product.findUnique({ where: { id: productId }, select: { id: true, name: true } });
  if (!product) return { ok: false, message: "Product not found" };
  const warehouse = await db.warehouse.findUnique({ where: { id: warehouseId }, select: { id: true, name: true } });
  if (!warehouse) return { ok: false, message: "Warehouse not found" };
  await setWarehouseStock({ productId, warehouseId, variantId, quantity, reorderLevel: reorderLevel ?? undefined });
  await logAudit({ actor: actorOf(user), action: "inventory.warehouse_stock", entity: "Product", entityId: productId, meta: { warehouseId, quantity, variantId } });
  touch();
  return { ok: true, message: `${product.name}: ${quantity} units recorded in ${warehouse.name}. Product stock recalculated.` };
}

export async function saveWarehouseAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole([...ROLES.products, "SUPPORT"] as Role[]);
  const name = str(fd, "name");
  const county = str(fd, "county");
  const town = optStr(fd, "town");
  const address = optStr(fd, "address");
  if (name.length < 2) return { ok: false, message: "Enter the warehouse name" };
  if (county.length < 2) return { ok: false, message: "Enter the county" };
  const created = await db.warehouse.create({ data: { name, county, town, address } });
  await logAudit({ actor: actorOf(user), action: "warehouse.created", entity: "Warehouse", entityId: created.id, meta: { name, county } });
  touch();
  return { ok: true, message: `Warehouse "${name}" added` };
}

export async function setProductPriceAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.products);
  const productId = str(fd, "productId");
  const priceCents = kesToCents(fd, "priceKes");
  const approveBelowFloor = bool(fd, "approveBelowFloor");
  if (!priceCents || priceCents <= 0) return { ok: false, message: "Enter a valid price in KES" };
  const product = await db.product.findUnique({
    where: { id: productId },
    include: { category: { select: { minMarginPct: true } } },
  });
  if (!product) return { ok: false, message: "Product not found" };
  const r = await pricingFor(product, priceCents);
  const belowFloor = r.flags.hasCost && (r.flags.lossMaking || r.flags.belowMinMargin);
  if (belowFloor && !(user.role === "SUPER_ADMIN" && approveBelowFloor)) {
    return { ok: false, message: floorMessage(priceCents, r) };
  }
  await db.product.update({ where: { id: productId }, data: { priceCents } });
  await logAudit({
    actor: actorOf(user),
    action: belowFloor ? "pricing.floor_override" : "pricing.updated",
    entity: "Product",
    entityId: productId,
    meta: { fromCents: product.priceCents, toCents: priceCents, minPriceCents: r.minPriceCents, contributionProfitCents: r.contributionProfitCents },
  });
  touch();
  return { ok: true, message: `Price updated to ${formatKES(priceCents)}${belowFloor ? " (below-floor override recorded)" : ""}` };
}

// ─── Orders & payments ───────────────────────────────────────────────────────

export async function confirmManualPaymentAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.payments);
  const orderId = str(fd, "orderId");
  const reference = str(fd, "reference");
  const note = optStr(fd, "note") ?? undefined;
  const res = await confirmManualPayment(orderId, { reference, note }, actorOf(user));
  if (res.ok) touch();
  return { ok: res.ok, message: res.message };
}

/** Lipa Mdogo Mdogo: finance records the next unpaid installment received via bank/cash/verified receipt. */
export async function recordInstallmentPaymentAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.payments);
  const orderId = str(fd, "orderId");
  const reference = str(fd, "reference");
  const note = optStr(fd, "note") ?? undefined;
  const res = await recordInstallmentPaymentManually(orderId, { reference, note }, actorOf(user));
  if (res.ok) touch();
  return { ok: res.ok, message: res.message };
}

export async function confirmCodOrderAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.orders);
  const orderId = str(fd, "orderId");
  const res = await confirmCodOrder(orderId, actorOf(user));
  if (res.ok) touch();
  return { ok: res.ok, message: res.message };
}

export async function queryMpesaStatusAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.payments);
  const paymentId = str(fd, "paymentId");
  const res = await queryMpesaPaymentStatus(paymentId, actorOf(user));
  if (res.ok) touch();
  return { ok: res.ok, message: res.message };
}

export async function addShipmentAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.orders);
  const orderId = str(fd, "orderId");
  const courierName = str(fd, "courierName");
  const trackingNumber = optStr(fd, "trackingNumber");
  const subOrderId = optStr(fd, "subOrderId");
  const res = await addShipment(orderId, { courierName, trackingNumber, subOrderId }, actorOf(user));
  if (res.ok) touch();
  return { ok: res.ok, message: res.message };
}

export async function updateOrderStatusAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.orders);
  const orderId = str(fd, "orderId");
  const status = str(fd, "status");
  const res = await updateOrderStatus(orderId, status, actorOf(user));
  if (res.ok) touch();
  return { ok: res.ok, message: res.message };
}

export async function cancelOrderAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.orders);
  const orderId = str(fd, "orderId");
  const reason = str(fd, "reason") || "Cancelled by staff";
  const res = await cancelOrder(orderId, actorOf(user), reason);
  if (res.ok) touch();
  return { ok: res.ok, message: res.message };
}

export async function processRefundAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.finance);
  const refundId = str(fd, "refundId");
  const action = str(fd, "action");
  const reference = optStr(fd, "reference") ?? undefined;
  if (action !== "APPROVE" && action !== "REJECT" && action !== "PROCESS") return { ok: false, message: "Invalid refund action" };
  const res = await processRefund(refundId, action, actorOf(user), reference);
  if (res.ok) touch();
  return { ok: res.ok, message: res.message };
}

/** Form-action variant used to record the refund payout reference when marking a refund PROCESSED. */
export async function processRefundFormAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.finance);
  const refundId = str(fd, "refundId");
  const reference = optStr(fd, "reference") ?? undefined;
  const res = await processRefund(refundId, "PROCESS", actorOf(user), reference);
  if (res.ok) touch();
  return { ok: res.ok, message: res.message };
}

// ─── Suppliers, resellers & payouts ──────────────────────────────────────────

export async function setSupplierStatusAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.partners);
  const supplierId = str(fd, "supplierId");
  const status = str(fd, "status");
  if (!["PENDING", "APPROVED", "SUSPENDED", "REJECTED"].includes(status)) return { ok: false, message: "Invalid supplier status" };
  const supplier = await db.supplier.findUnique({ where: { id: supplierId } });
  if (!supplier) return { ok: false, message: "Supplier not found" };
  await db.supplier.update({
    where: { id: supplierId },
    data: { status: status as "PENDING" | "APPROVED" | "SUSPENDED" | "REJECTED", ...(status === "APPROVED" ? { verifiedAt: new Date() } : {}) },
  });
  if (status === "APPROVED" && supplier.userId) {
    const u = await db.user.findUnique({ where: { id: supplier.userId }, select: { role: true } });
    if (u?.role === "CUSTOMER") await db.user.update({ where: { id: supplier.userId }, data: { role: "SUPPLIER" } });
  }
  await logAudit({ actor: actorOf(user), action: "supplier.status", entity: "Supplier", entityId: supplierId, meta: { from: supplier.status, to: status } });
  await notify({
    channel: "EMAIL",
    to: supplier.email,
    userId: supplier.userId,
    template: "supplier_status",
    subject:
      status === "APPROVED"
        ? "Your CHAP supplier account is approved"
        : status === "REJECTED"
          ? "Update on your CHAP supplier application"
          : status === "SUSPENDED"
            ? "Your CHAP supplier account has been suspended"
            : "Your CHAP supplier account status",
    body:
      status === "APPROVED"
        ? `Hello ${supplier.contactPerson},\n\nGreat news — ${supplier.businessName} has been approved as a CHAP marketplace supplier. Sign in to your supplier portal to list products and start receiving orders.\n\nCHAP Partnerships Team`
        : status === "REJECTED"
          ? `Hello ${supplier.contactPerson},\n\nThank you for applying to sell on CHAP. After reviewing your application for ${supplier.businessName}, we are unable to approve it at this time. You may reply to this email for feedback.\n\nCHAP Partnerships Team`
          : status === "SUSPENDED"
            ? `Hello ${supplier.contactPerson},\n\nYour supplier account for ${supplier.businessName} has been suspended. Please contact support@chap.co.ke to resolve this.\n\nCHAP Partnerships Team`
            : `Hello ${supplier.contactPerson},\n\nYour supplier account status has been updated to ${status.toLowerCase()}.\n\nCHAP Partnerships Team`,
  });
  touch();
  return { ok: true, message: `${supplier.businessName} is now ${status.toLowerCase()}` };
}

export async function updateSupplierCommissionAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.partners);
  const supplierId = str(fd, "supplierId");
  const pct = numOrNull(fd, "commissionPct");
  if (pct !== null && (pct < 0 || pct > 30)) return { ok: false, message: "Commission must be between 0 and 30%" };
  const supplier = await db.supplier.findUnique({ where: { id: supplierId }, select: { id: true, businessName: true, commissionPct: true } });
  if (!supplier) return { ok: false, message: "Supplier not found" };
  await db.supplier.update({ where: { id: supplierId }, data: { commissionPct: pct } });
  await logAudit({ actor: actorOf(user), action: "supplier.commission", entity: "Supplier", entityId: supplierId, meta: { from: supplier.commissionPct, to: pct } });
  touch();
  return { ok: true, message: pct === null ? "Platform fee cleared" : `Platform fee set to ${pct}%` };
}

export async function setResellerStatusAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.partners);
  const resellerId = str(fd, "resellerId");
  const status = str(fd, "status");
  if (!["PENDING", "APPROVED", "SUSPENDED", "REJECTED"].includes(status)) return { ok: false, message: "Invalid reseller status" };
  const reseller = await db.reseller.findUnique({ where: { id: resellerId }, include: { user: { select: { id: true, email: true, name: true, role: true } } } });
  if (!reseller) return { ok: false, message: "Reseller not found" };
  await db.reseller.update({ where: { id: resellerId }, data: { status: status as "PENDING" | "APPROVED" | "SUSPENDED" | "REJECTED" } });
  if (status === "APPROVED" && reseller.user.role === "CUSTOMER") {
    await db.user.update({ where: { id: reseller.user.id }, data: { role: "RESELLER" } });
  }
  await logAudit({ actor: actorOf(user), action: "reseller.status", entity: "Reseller", entityId: resellerId, meta: { from: reseller.status, to: status, code: reseller.code } });
  await notify({
    channel: "EMAIL",
    to: reseller.user.email,
    userId: reseller.user.id,
    template: "reseller_status",
    subject:
      status === "APPROVED"
        ? "You're approved — start earning with CHAP"
        : status === "REJECTED"
          ? "Update on your CHAP reseller application"
          : status === "SUSPENDED"
            ? "Your CHAP reseller account has been suspended"
            : "Your CHAP reseller account status",
    body:
      status === "APPROVED"
        ? `Hello ${reseller.user.name},\n\nYour CHAP reseller application (${reseller.code}) has been approved. Share your link and start earning commission on every delivered order.\n\nCHAP Reseller Team`
        : status === "SUSPENDED"
          ? `Hello ${reseller.user.name},\n\nYour reseller account (${reseller.code}) has been suspended. Please contact support@chap.co.ke.\n\nCHAP Reseller Team`
          : `Hello ${reseller.user.name},\n\nYour reseller account status is now ${status.toLowerCase()}.\n\nCHAP Reseller Team`,
  });
  touch();
  return { ok: true, message: `${reseller.code} is now ${status.toLowerCase()}` };
}

export async function updatePayoutAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.finance);
  const actor = actorOf(user);
  const payoutId = str(fd, "payoutId");
  const action = str(fd, "action");
  const reference = optStr(fd, "reference");
  const note = optStr(fd, "note");

  const payout = await db.payout.findUnique({
    where: { id: payoutId },
    include: { reseller: { include: { user: { select: { id: true, email: true, name: true } } } }, supplier: { select: { id: true, email: true, businessName: true, userId: true } } },
  });
  if (!payout) return { ok: false, message: "Payout not found" };
  if (payout.status === "PAID" || payout.status === "REJECTED") return { ok: false, message: `Payout is already ${payout.status.toLowerCase()}` };

  if (action === "APPROVE" || action === "PROCESS") {
    const status = action === "APPROVE" ? "APPROVED" : "PROCESSING";
    await db.payout.update({ where: { id: payoutId }, data: { status, processedById: actor.id } });
    await logAudit({ actor, action: `payout.${status.toLowerCase()}`, entity: "Payout", entityId: payoutId, meta: { amountCents: payout.amountCents } });
    touch();
    return { ok: true, message: `Payout marked ${status.toLowerCase()}` };
  }

  if (action === "REJECT") {
    await db.payout.update({ where: { id: payoutId }, data: { status: "REJECTED", processedAt: new Date(), processedById: actor.id, notes: note ?? payout.notes } });
    await logAudit({ actor, action: "payout.rejected", entity: "Payout", entityId: payoutId, meta: { amountCents: payout.amountCents, note } });
    touch();
    return { ok: true, message: "Payout rejected and funds released back" };
  }

  if (action === "PAID") {
    if (!reference || reference.length < 3) return { ok: false, message: "Enter the payment reference (M-Pesa code or bank transaction reference)" };
    await db.payout.update({
      where: { id: payoutId },
      data: { status: "PAID", reference, processedAt: new Date(), processedById: actor.id, notes: note ?? payout.notes },
    });
    if (payout.payeeType === "reseller") await settleCommissionsForPayout(payoutId);
    else await settleSupplierPayout(payoutId);
    await logAudit({ actor, action: "payout.paid", entity: "Payout", entityId: payoutId, meta: { amountCents: payout.amountCents, reference } });
    if (payout.reseller) {
      await notify({
        channel: "EMAIL",
        to: payout.reseller.user.email,
        userId: payout.reseller.user.id,
        template: "payout_paid",
        subject: `Payout of ${formatKES(payout.amountCents)} sent — CHAP Reseller`,
        body: `Hello ${payout.reseller.user.name},\n\nYour payout of ${formatKES(payout.amountCents)} has been sent via ${payout.method}. Reference: ${reference}.\n\nThank you for selling with CHAP!\nCHAP Reseller Team`,
      });
    } else if (payout.supplier) {
      await notify({
        channel: "EMAIL",
        to: payout.supplier.email,
        userId: payout.supplier.userId,
        template: "payout_paid",
        subject: `Settlement payout of ${formatKES(payout.amountCents)} sent — CHAP Marketplace`,
        body: `Hello ${payout.supplier.businessName},\n\nYour payout of ${formatKES(payout.amountCents)} has been sent via ${payout.method}. Reference: ${reference}.\n\nCHAP Supplier Finance Team`,
      });
    }
    touch();
    return { ok: true, message: `Payout marked paid (ref ${reference})` };
  }

  return { ok: false, message: "Unknown payout action" };
}

/** Form-action variant of updatePayoutAction so finance can type the payment reference / note. */
export async function updatePayoutFormAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return updatePayoutAction(fd);
}

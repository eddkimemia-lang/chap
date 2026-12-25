"use server";

import { revalidatePath } from "next/cache";
import type { Prisma, Role } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole, type SessionUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getSettings } from "@/lib/settings";
import { invalidateTtl } from "@/lib/ttl-cache";
import { formatKES } from "@/lib/money";
import { slugify, randomCode } from "@/lib/utils";
import type { ActionState } from "@/lib/form";
import { computePricing } from "@/modules/pricing/engine";
import { recalcStockFromInventory } from "@/modules/inventory/service";

// ─── Helpers ─────────────────────────────────────────────────────────────────

type StaffRole = "SUPER_ADMIN" | "OPS_MANAGER" | "PRODUCT_MANAGER" | "FINANCE_MANAGER" | "SUPPORT";
type StaffActor = { id: string; name: string; role: StaffRole };

const ROLES = {
  catalog: ["SUPER_ADMIN", "PRODUCT_MANAGER", "OPS_MANAGER"] as Role[],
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

function touch() {
  revalidatePath("/admin", "layout");
  revalidatePath("/", "layout");
  // Drop TTL-cached storefront categories/deals/facets so edits show immediately.
  invalidateTtl("catalog:");
}

function parseOptions(raw: string): { name: string; value: string }[] {
  return raw
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const idx = line.search(/[:|]/);
      if (idx <= 0) return null;
      const name = line.slice(0, idx).trim();
      const value = line.slice(idx + 1).trim();
      return name && value ? { name, value } : null;
    })
    .filter((x): x is { name: string; value: string } => x !== null);
}

// ─── Categories ──────────────────────────────────────────────────────────────

export async function saveCategoryAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.catalog);
  const actor = actorOf(user);
  const id = optStr(fd, "id");
  const name = str(fd, "name");
  if (name.length < 2 || name.length > 80) return { ok: false, message: "Enter a category name between 2 and 80 characters" };

  const slug = slugify(str(fd, "slug") || name);
  if (!slug) return { ok: false, message: "Enter a valid URL slug using letters and numbers" };

  const slugClash = await db.category.findUnique({ where: { slug }, select: { id: true, name: true } });
  if (slugClash && slugClash.id !== id) return { ok: false, message: `The slug "${slug}" is already used by "${slugClash.name}"` };

  const minMarginRaw = numOrNull(fd, "minMarginPct");
  const minMarginPct = minMarginRaw ?? 0;
  if (minMarginPct < 0 || minMarginPct > 80) return { ok: false, message: "Minimum margin must be between 0 and 80%" };

  const parentId = optStr(fd, "parentId");
  if (parentId) {
    if (parentId === id) return { ok: false, message: "A category cannot be its own parent" };
    const parent = await db.category.findUnique({ where: { id: parentId }, select: { id: true, parentId: true, name: true } });
    if (!parent) return { ok: false, message: "Parent category not found" };
    if (parent.parentId) return { ok: false, message: "Categories support two levels — choose a top-level category as the parent" };
    if (id) {
      const childCount = await db.category.count({ where: { parentId: id } });
      if (childCount > 0) return { ok: false, message: "This category has subcategories. Move or delete them before nesting it under another category." };
    }
  }

  const data = {
    name,
    slug,
    parentId,
    description: optStr(fd, "description"),
    imageUrl: optStr(fd, "imageUrl"),
    icon: optStr(fd, "icon"),
    minMarginPct,
    sortOrder: Math.floor(numOrNull(fd, "sortOrder") ?? 0),
    active: bool(fd, "active"),
    seoTitle: optStr(fd, "seoTitle"),
    seoDescription: optStr(fd, "seoDescription"),
  };

  if (id) {
    const existing = await db.category.findUnique({ where: { id }, select: { id: true, name: true, slug: true } });
    if (!existing) return { ok: false, message: "Category not found" };
    await db.category.update({ where: { id }, data });
    await logAudit({ actor, action: "category.updated", entity: "Category", entityId: id, meta: { name, slug, parentId, minMarginPct, active: data.active } });
    touch();
    return { ok: true, message: `Category "${name}" saved` };
  }

  const created = await db.category.create({ data });
  await logAudit({ actor, action: "category.created", entity: "Category", entityId: created.id, meta: { name, slug, parentId, minMarginPct } });
  touch();
  return { ok: true, message: `Category "${name}" created` };
}

export async function deleteCategoryAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.catalog);
  const categoryId = str(fd, "categoryId");
  const category = await db.category.findUnique({
    where: { id: categoryId },
    include: { _count: { select: { products: true, children: true } } },
  });
  if (!category) return { ok: false, message: "Category not found" };
  if (category._count.products > 0) {
    return { ok: false, message: `"${category.name}" still has ${category._count.products} product${category._count.products === 1 ? "" : "s"}. Reassign them before deleting, or mark the category inactive.` };
  }
  if (category._count.children > 0) {
    return { ok: false, message: `"${category.name}" has ${category._count.children} subcategor${category._count.children === 1 ? "y" : "ies"}. Move or delete them first.` };
  }
  await db.category.delete({ where: { id: categoryId } });
  await logAudit({ actor: actorOf(user), action: "category.deleted", entity: "Category", entityId: categoryId, meta: { name: category.name, slug: category.slug } });
  touch();
  return { ok: true, message: `Deleted category "${category.name}"` };
}

// ─── Brands ──────────────────────────────────────────────────────────────────

export async function saveBrandAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.catalog);
  const actor = actorOf(user);
  const id = optStr(fd, "id");
  const name = str(fd, "name");
  if (name.length < 2 || name.length > 80) return { ok: false, message: "Enter a brand name between 2 and 80 characters" };

  const slug = slugify(str(fd, "slug") || name);
  if (!slug) return { ok: false, message: "Enter a valid URL slug using letters and numbers" };

  const slugClash = await db.brand.findUnique({ where: { slug }, select: { id: true, name: true } });
  if (slugClash && slugClash.id !== id) return { ok: false, message: `The slug "${slug}" is already used by "${slugClash.name}"` };

  const categoryId = optStr(fd, "categoryId");
  if (categoryId) {
    const category = await db.category.findUnique({ where: { id: categoryId }, select: { id: true } });
    if (!category) return { ok: false, message: "Category not found" };
  }

  const data = {
    name,
    slug,
    logoUrl: optStr(fd, "logoUrl"),
    description: optStr(fd, "description"),
    categoryId,
  };

  if (id) {
    const existing = await db.brand.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return { ok: false, message: "Brand not found" };
    await db.brand.update({ where: { id }, data });
    await logAudit({ actor, action: "brand.updated", entity: "Brand", entityId: id, meta: { name, slug, categoryId } });
    touch();
    return { ok: true, message: `Brand "${name}" saved` };
  }

  const created = await db.brand.create({ data });
  await logAudit({ actor, action: "brand.created", entity: "Brand", entityId: created.id, meta: { name, slug, categoryId } });
  touch();
  return { ok: true, message: `Brand "${name}" created` };
}

export async function deleteBrandAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.catalog);
  const brandId = str(fd, "brandId");
  const brand = await db.brand.findUnique({ where: { id: brandId }, include: { _count: { select: { products: true } } } });
  if (!brand) return { ok: false, message: "Brand not found" };
  if (brand._count.products > 0) {
    return { ok: false, message: `"${brand.name}" is linked to ${brand._count.products} product${brand._count.products === 1 ? "" : "s"}. Remove the brand from those products before deleting it.` };
  }
  await db.brand.delete({ where: { id: brandId } });
  await logAudit({ actor: actorOf(user), action: "brand.deleted", entity: "Brand", entityId: brandId, meta: { name: brand.name, slug: brand.slug } });
  touch();
  return { ok: true, message: `Deleted brand "${brand.name}"` };
}

// ─── Product variants ────────────────────────────────────────────────────────

/**
 * Keep the parent product's stock in sync after a variant changes.
 * When warehouse rows exist they are the source of truth; otherwise the product
 * stock is the sum of its variant stock (matching adjustProductStock).
 */
async function syncProductStockFromVariants(productId: string): Promise<void> {
  const warehouseRows = await db.inventoryItem.count({ where: { productId } });
  if (warehouseRows > 0) {
    await recalcStockFromInventory(productId);
    return;
  }
  const agg = await db.productVariant.aggregate({ where: { productId }, _sum: { stock: true } });
  await db.product.update({ where: { id: productId }, data: { stock: agg._sum.stock ?? 0 } });
}

export async function saveVariantAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.catalog);
  const actor = actorOf(user);
  const id = optStr(fd, "id");
  const productId = str(fd, "productId");
  if (!productId) return { ok: false, message: "Product is required" };

  const product = await db.product.findUnique({
    where: { id: productId },
    select: {
      id: true,
      name: true,
      costCents: true,
      resellerCommissionPct: true,
      minMarginPct: true,
      category: { select: { minMarginPct: true } },
      offers: { where: { status: "ACTIVE" }, orderBy: { isPrimary: "desc" }, take: 1, select: { wholesaleCents: true } },
    },
  });
  if (!product) return { ok: false, message: "Product not found" };

  const name = str(fd, "name");
  if (name.length < 2 || name.length > 120) return { ok: false, message: "Enter an option name between 2 and 120 characters (e.g. 16GB / 512GB)" };

  const existing = id ? await db.productVariant.findFirst({ where: { id, productId } }) : null;
  if (id && !existing) return { ok: false, message: "Variant not found on this product" };

  let sku = str(fd, "sku");
  if (!sku) sku = existing?.sku ?? `VAR-${randomCode(8)}`;
  const skuClash = await db.productVariant.findUnique({ where: { sku }, select: { id: true } });
  if (skuClash && skuClash.id !== id) return { ok: false, message: `SKU "${sku}" is already used by another variant` };

  const priceRaw = str(fd, "priceKes");
  const priceCents = kesToCents(fd, "priceKes");
  if (priceRaw && (priceCents === null || priceCents <= 0)) {
    return { ok: false, message: "Enter a valid variant price in KES, or leave it blank to use the product's base price" };
  }

  const compareRaw = str(fd, "compareAtKes");
  const compareParsed = kesToCents(fd, "compareAtKes");
  if (compareRaw && (compareParsed === null || compareParsed <= 0)) {
    return { ok: false, message: "Enter a valid compare-at price in KES, or leave it blank" };
  }
  const compareAtCents = priceCents && compareParsed && compareParsed > priceCents ? compareParsed : null;

  const costRaw = str(fd, "costKes");
  const costCents = kesToCents(fd, "costKes");
  if (costRaw && (costCents === null || costCents < 0)) return { ok: false, message: "Enter a valid private cost price in KES, or leave it blank" };

  // Profitability floor guard: option prices replace the base price at checkout, so they must clear the floor too.
  const approveBelowFloor = bool(fd, "approveBelowFloor");
  let belowFloor = false;
  let floorMinCents = 0;
  let floorSuggestedCents = 0;
  if (priceCents !== null) {
    const optionCost = costCents ?? product.costCents ?? product.offers[0]?.wholesaleCents ?? 0;
    if (optionCost > 0) {
      const settings = await getSettings();
      const pricing = computePricing({
        costCents: optionCost,
        sellingPriceCents: priceCents,
        paymentFeePct: settings.paymentFeePct,
        resellerCommissionPct: product.resellerCommissionPct ?? settings.defaultResellerCommissionPct,
        deliverySubsidyCents: settings.deliverySubsidyCents,
        minMarginPct: product.minMarginPct ?? product.category.minMarginPct,
      });
      belowFloor = pricing.flags.lossMaking || pricing.flags.belowMinMargin;
      floorMinCents = pricing.minPriceCents;
      floorSuggestedCents = pricing.suggestedPriceCents;
      if (belowFloor && !(user.role === "SUPER_ADMIN" && approveBelowFloor)) {
        return {
          ok: false,
          message: `Option price ${formatKES(priceCents)} is below the profitability floor for this product. Minimum viable price for this option: ${formatKES(floorMinCents)} (suggested ${formatKES(floorSuggestedCents)}). A Super Admin can explicitly approve a below-floor option price.`,
        };
      }
    }
  }

  const stockRaw = numOrNull(fd, "stock");
  if (stockRaw === null || stockRaw < 0 || !Number.isFinite(stockRaw)) return { ok: false, message: "Enter the variant stock quantity (0 or more)" };
  const stock = Math.floor(stockRaw);

  const options = parseOptions(str(fd, "optionsText")) as unknown as Prisma.InputJsonValue;
  const active = bool(fd, "active");
  const sortOrder = Math.floor(numOrNull(fd, "sortOrder") ?? 0);

  let variantId: string;
  if (existing) {
    await db.productVariant.update({
      where: { id: existing.id },
      data: { name, sku, options, priceCents, compareAtCents, costCents, stock, active, sortOrder },
    });
    variantId = existing.id;
    await logAudit({ actor, action: "variant.updated", entity: "Product", entityId: productId, meta: { variantId, name, sku, priceCents, stock, active } });
  } else {
    const created = await db.productVariant.create({
      data: { productId, name, sku, options, priceCents, compareAtCents, costCents, stock, active, sortOrder },
    });
    variantId = created.id;
    await logAudit({ actor, action: "variant.created", entity: "Product", entityId: productId, meta: { variantId, name, sku, priceCents, stock, active } });
  }

  if (belowFloor) {
    await logAudit({
      actor,
      action: "pricing.floor_override",
      entity: "Product",
      entityId: productId,
      meta: { variantId, priceCents, minPriceCents: floorMinCents, suggestedPriceCents: floorSuggestedCents, context: "variant" },
    });
  }

  await syncProductStockFromVariants(productId);
  touch();
  return { ok: true, message: existing ? `Option "${name}" saved` : `Option "${name}" added to ${product.name}` };
}

export async function deleteVariantAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.catalog);
  const id = str(fd, "variantId");
  const variant = await db.productVariant.findUnique({ where: { id }, select: { id: true, name: true, sku: true, productId: true } });
  if (!variant) return { ok: false, message: "Variant not found" };

  await db.productVariant.delete({ where: { id } });
  await syncProductStockFromVariants(variant.productId);
  await logAudit({
    actor: actorOf(user),
    action: "variant.deleted",
    entity: "Product",
    entityId: variant.productId,
    meta: { variantId: variant.id, name: variant.name, sku: variant.sku },
  });
  touch();
  return { ok: true, message: `Deleted option "${variant.name}"` };
}

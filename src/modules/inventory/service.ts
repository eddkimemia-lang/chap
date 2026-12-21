import "server-only";
import { db } from "@/lib/db";
import { logAudit } from "@/lib/audit";

type Actor = { id: string; name: string; role: "SUPER_ADMIN" | "OPS_MANAGER" | "PRODUCT_MANAGER" | "FINANCE_MANAGER" | "SUPPORT" } | null;

/**
 * Recalculate a product's (and optionally a variant's) aggregate stock from
 * warehouse inventory rows. Products with no inventory rows keep their manual stock.
 */
export async function recalcStockFromInventory(productId: string): Promise<void> {
  const items = await db.inventoryItem.findMany({ where: { productId }, select: { variantId: true, quantity: true } });
  if (items.length === 0) return;
  const variants = await db.productVariant.findMany({ where: { productId }, select: { id: true } });
  if (variants.length === 0) {
    const total = items.reduce((s, i) => s + i.quantity, 0);
    await db.product.update({ where: { id: productId }, data: { stock: total } });
    return;
  }
  let productTotal = 0;
  for (const v of variants) {
    const total = items.filter((i) => i.variantId === v.id).reduce((s, i) => s + i.quantity, 0);
    await db.productVariant.update({ where: { id: v.id }, data: { stock: total } });
    productTotal += total;
  }
  await db.product.update({ where: { id: productId }, data: { stock: productTotal } });
}

/** Set the stock level of a product (or variant) in a warehouse and sync aggregates. */
export async function setWarehouseStock(input: {
  productId: string;
  variantId?: string | null;
  warehouseId: string;
  quantity: number;
  reorderLevel?: number;
}): Promise<{ ok: boolean; message: string }> {
  const quantity = Math.max(0, Math.floor(input.quantity));
  const existing = await db.inventoryItem.findFirst({
    where: { productId: input.productId, variantId: input.variantId ?? null, warehouseId: input.warehouseId },
  });
  if (existing) {
    await db.inventoryItem.update({
      where: { id: existing.id },
      data: { quantity, ...(input.reorderLevel !== undefined ? { reorderLevel: Math.max(0, input.reorderLevel) } : {}) },
    });
  } else {
    await db.inventoryItem.create({
      data: {
        productId: input.productId,
        variantId: input.variantId ?? null,
        warehouseId: input.warehouseId,
        quantity,
        reorderLevel: Math.max(0, input.reorderLevel ?? 3),
      },
    });
  }
  await recalcStockFromInventory(input.productId);
  return { ok: true, message: "Stock updated" };
}

/** Direct stock adjustment for products without warehouse records (or supplier-owned listings). */
export async function adjustProductStock(
  productId: string,
  quantity: number,
  opts: { variantId?: string | null; reason?: string } = {},
  actor: Actor = null,
): Promise<{ ok: boolean; message: string }> {
  const qty = Math.max(0, Math.floor(quantity));
  const product = await db.product.findUnique({ where: { id: productId }, include: { variants: { select: { id: true } } } });
  if (!product) return { ok: false, message: "Product not found" };
  if (opts.variantId) {
    await db.productVariant.update({ where: { id: opts.variantId }, data: { stock: qty } });
    if (product.variants.length > 0) {
      const variants = await db.productVariant.findMany({ where: { productId }, select: { stock: true } });
      await db.product.update({ where: { id: productId }, data: { stock: variants.reduce((s, v) => s + v.stock, 0) } });
    }
  } else {
    await db.product.update({ where: { id: productId }, data: { stock: qty } });
  }
  await logAudit({ actor, action: "inventory.adjusted", entity: "Product", entityId: productId, meta: { quantity: qty, variantId: opts.variantId ?? null, reason: opts.reason ?? null } });
  return { ok: true, message: "Stock updated" };
}

export async function listLowStock(limit = 20) {
  return db.product.findMany({
    where: { status: "ACTIVE", stock: { lte: db.product.fields.lowStockAt } },
    orderBy: { stock: "asc" },
    take: limit,
    select: { id: true, name: true, slug: true, sku: true, stock: true, lowStockAt: true, source: true, supplier: { select: { businessName: true } } },
  });
}

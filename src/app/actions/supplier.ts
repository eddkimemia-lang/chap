"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { invalidateTtl } from "@/lib/ttl-cache";
import type { ActionState } from "@/lib/form";
import {
  submitSupplierProduct,
  updateSupplierProduct,
  supplierConfirmSubOrder,
  supplierDispatchSubOrder,
  supplierMarkSubOrderDelivered,
  supplierFailSubOrder,
  requestSupplierPayout,
} from "@/modules/suppliers/service";

// ─── Helpers ─────────────────────────────────────────────────────────────────

async function requireSupplier(nextPath = "/supplier") {
  const user = await requireRole(["SUPPLIER"], nextPath);
  const supplier = await db.supplier.findUnique({ where: { userId: user.id } });
  if (!supplier) redirect("/suppliers/register");
  return { user, supplier };
}

function approvalError(supplier: { status: string }): string | null {
  return supplier.status === "APPROVED" ? null : "Your supplier account is pending approval. You'll be able to do this once CHAP approves your application.";
}

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const optStr = (fd: FormData, k: string) => {
  const v = str(fd, k);
  return v.length ? v : null;
};
const numOrNull = (fd: FormData, k: string) => {
  const v = str(fd, k).replace(/[, ]/g, "");
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const kesToCents = (fd: FormData, k: string) => {
  const n = numOrNull(fd, k);
  return n === null ? null : Math.round(n * 100);
};
const lines = (fd: FormData, k: string) =>
  str(fd, k)
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

function parseSpecs(raw: string): { label: string; value: string }[] {
  return raw
    .split(/\r?\n/)
    .map((line) => {
      const idx = line.search(/[:|]/);
      if (idx <= 0) return null;
      const label = line.slice(0, idx).trim();
      const value = line.slice(idx + 1).trim();
      return label && value ? { label, value } : null;
    })
    .filter((x): x is { label: string; value: string } => x !== null);
}

function parseProductForm(fd: FormData) {
  const conditionRaw = str(fd, "condition") || "NEW";
  const condition = (["NEW", "REFURBISHED", "USED"].includes(conditionRaw) ? conditionRaw : "NEW") as "NEW" | "REFURBISHED" | "USED";
  return {
    name: str(fd, "name"),
    categoryId: str(fd, "categoryId"),
    brandName: optStr(fd, "brandName") ?? undefined,
    description: str(fd, "description"),
    highlights: lines(fd, "highlights"),
    specs: parseSpecs(str(fd, "specs")),
    condition,
    warrantyMonths: Math.max(0, Math.floor(numOrNull(fd, "warrantyMonths") ?? 0)),
    warrantyInfo: optStr(fd, "warrantyInfo") ?? undefined,
    weightGrams: Math.max(0, Math.floor(numOrNull(fd, "weightGrams") ?? 500)),
    wholesaleCents: kesToCents(fd, "wholesaleKes") ?? 0,
    suggestedRetailCents: kesToCents(fd, "suggestedRetailKes") ?? 0,
    stock: Math.max(0, Math.floor(numOrNull(fd, "stock") ?? 0)),
    leadTimeDays: Math.max(1, Math.floor(numOrNull(fd, "leadTimeDays") ?? 2)),
    imageUrl: optStr(fd, "imageUrl") ?? undefined,
  };
}

function revalidateSupplier() {
  revalidatePath("/supplier", "layout");
  revalidatePath("/admin", "layout");
  revalidatePath("/products");
  revalidatePath("/");
  invalidateTtl("catalog:");
}

// ─── Product submission & editing ────────────────────────────────────────────

export async function submitSupplierProductAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { user, supplier } = await requireSupplier("/supplier/products/new");
  if (supplier.status !== "APPROVED") return { ok: false, message: "Your supplier account is pending approval. You can submit products once approved." };
  const input = parseProductForm(fd);
  const res = await submitSupplierProduct(supplier.id, input);
  if (!res.ok) return { ok: false, message: res.error ?? "Could not submit product" };
  await logAudit({ actor: user, action: "supplier.product_submitted", entity: "Product", entityId: res.productId ?? null, meta: { name: input.name, wholesaleCents: input.wholesaleCents } });
  revalidateSupplier();
  redirect("/supplier/products?submitted=1");
}

export async function updateSupplierProductAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { user, supplier } = await requireSupplier("/supplier/products");
  const productId = str(fd, "id");
  if (!productId) return { ok: false, message: "Missing product" };
  const before = await db.product.findFirst({ where: { id: productId, supplierId: supplier.id }, select: { status: true } });
  if (!before) return { ok: false, message: "Product not found" };
  const input = parseProductForm(fd);
  const res = await updateSupplierProduct(supplier.id, productId, {
    name: input.name,
    description: input.description,
    highlights: input.highlights,
    specs: input.specs,
    warrantyMonths: input.warrantyMonths,
    warrantyInfo: input.warrantyInfo,
    weightGrams: input.weightGrams,
    wholesaleCents: input.wholesaleCents,
    stock: input.stock,
    leadTimeDays: input.leadTimeDays,
    imageUrl: input.imageUrl,
  });
  if (!res.ok) return { ok: false, message: res.error ?? "Could not update product" };
  let resubmitted = false;
  if (before.status === "DISABLED") {
    await db.product.update({ where: { id: productId }, data: { status: "PENDING_REVIEW" } });
    resubmitted = true;
  }
  await logAudit({ actor: user, action: "supplier.product_updated", entity: "Product", entityId: productId, meta: { wholesaleCents: input.wholesaleCents, stock: input.stock, resubmitted } });
  revalidateSupplier();
  return {
    ok: true,
    message: resubmitted
      ? "Product updated and resubmitted to CHAP for review."
      : "Product updated. If you changed the name of a live product, it will be re-reviewed by CHAP.",
  };
}

export async function withdrawSupplierProductAction(fd: FormData): Promise<ActionState> {
  const { user, supplier } = await requireSupplier("/supplier/products");
  const productId = str(fd, "productId");
  const product = await db.product.findFirst({ where: { id: productId, supplierId: supplier.id }, select: { id: true, name: true, status: true } });
  if (!product) return { ok: false, message: "Product not found" };
  if (product.status === "DISABLED") return { ok: true, message: "Product is already withdrawn" };
  await db.product.update({ where: { id: productId }, data: { status: "DISABLED" } });
  await logAudit({ actor: user, action: "supplier.product_withdrawn", entity: "Product", entityId: productId, meta: { name: product.name } });
  revalidateSupplier();
  return { ok: true, message: `${product.name} withdrawn from sale` };
}

// ─── Sub-order fulfilment ────────────────────────────────────────────────────

export async function supplierConfirmSubOrderAction(fd: FormData): Promise<ActionState> {
  const { user, supplier } = await requireSupplier("/supplier/orders");
  const err = approvalError(supplier);
  if (err) return { ok: false, message: err };
  const subOrderId = str(fd, "subOrderId");
  const res = await supplierConfirmSubOrder(subOrderId, supplier.id);
  if (res.ok) {
    await logAudit({ actor: user, action: "supplier.suborder_confirmed", entity: "SubOrder", entityId: subOrderId });
    revalidateSupplier();
  }
  return { ok: res.ok, message: res.message };
}

export async function supplierDispatchSubOrderAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { user, supplier } = await requireSupplier("/supplier/orders");
  const err = approvalError(supplier);
  if (err) return { ok: false, message: err };
  const subOrderId = str(fd, "subOrderId");
  const courierName = str(fd, "courierName");
  const trackingNumber = optStr(fd, "trackingNumber") ?? undefined;
  const res = await supplierDispatchSubOrder(subOrderId, supplier.id, { courierName, trackingNumber });
  if (res.ok) {
    await logAudit({ actor: user, action: "supplier.suborder_dispatched", entity: "SubOrder", entityId: subOrderId, meta: { courierName, trackingNumber } });
    revalidateSupplier();
  }
  return { ok: res.ok, message: res.message };
}

export async function supplierMarkDeliveredAction(fd: FormData): Promise<ActionState> {
  const { user, supplier } = await requireSupplier("/supplier/orders");
  const err = approvalError(supplier);
  if (err) return { ok: false, message: err };
  const subOrderId = str(fd, "subOrderId");
  const proofUrl = optStr(fd, "proofUrl") ?? undefined;
  const res = await supplierMarkSubOrderDelivered(subOrderId, supplier.id, { proofUrl });
  if (res.ok) {
    await logAudit({ actor: user, action: "supplier.suborder_delivered", entity: "SubOrder", entityId: subOrderId });
    revalidateSupplier();
  }
  return { ok: res.ok, message: res.message };
}

export async function supplierFailSubOrderAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { user, supplier } = await requireSupplier("/supplier/orders");
  const err = approvalError(supplier);
  if (err) return { ok: false, message: err };
  const subOrderId = str(fd, "subOrderId");
  const reason = str(fd, "reason");
  if (reason.length < 5) return { ok: false, message: "Tell us briefly why you can't fulfil this order" };
  const res = await supplierFailSubOrder(subOrderId, supplier.id, reason);
  if (res.ok) {
    await logAudit({ actor: user, action: "supplier.suborder_failed", entity: "SubOrder", entityId: subOrderId, meta: { reason } });
    revalidateSupplier();
  }
  return { ok: res.ok, message: res.message };
}

// ─── Payouts ─────────────────────────────────────────────────────────────────

export async function supplierRequestPayoutAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { user, supplier } = await requireSupplier("/supplier/payouts");
  const err = approvalError(supplier);
  if (err) return { ok: false, message: err };
  const amountCents = kesToCents(fd, "amountKes");
  if (!amountCents || amountCents <= 0) return { ok: false, message: "Enter a valid payout amount in KES" };
  const res = await requestSupplierPayout(supplier.id, amountCents);
  if (res.ok) {
    await logAudit({ actor: user, action: "supplier.payout_requested", entity: "Payout", meta: { amountCents } });
    revalidateSupplier();
  }
  return { ok: res.ok, message: res.message };
}

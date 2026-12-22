"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { hashPassword, requireUser, verifyPassword } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { normalizeKenyanPhone } from "@/lib/utils";
import type { ActionState } from "@/lib/form";
import { cancelOrder } from "@/modules/orders/service";
import { requestReturn } from "@/modules/payments/service";
import { addTicketMessage, createSupportTicket } from "@/modules/support/service";

// ─── Profile ─────────────────────────────────────────────────────────────────

export async function updateProfileAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser("/account/profile");
  const name = String(formData.get("name") ?? "").replace(/\s+/g, " ").trim();
  const rawPhone = String(formData.get("phone") ?? "").trim();
  if (name.length < 2 || name.length > 80) return { ok: false, message: "Enter your profile name (2–80 characters)" };
  let phone: string | null = null;
  if (rawPhone) {
    phone = normalizeKenyanPhone(rawPhone);
    if (!phone) return { ok: false, message: "Enter a valid Kenyan phone number, e.g. 0712 345 678" };
    const clash = await db.user.findFirst({ where: { phone, id: { not: user.id } }, select: { id: true } });
    if (clash) return { ok: false, message: "That phone number is already used by another account" };
  }
  await db.user.update({ where: { id: user.id }, data: { name, phone } });
  revalidatePath("/account", "layout");
  revalidatePath("/", "layout");
  return { ok: true, message: "Profile updated" };
}

export async function changePasswordAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser("/account/profile");
  const current = String(formData.get("currentPassword") ?? "");
  const next = String(formData.get("newPassword") ?? "");
  const confirm = String(formData.get("confirmPassword") ?? "");
  if (!current || !next) return { ok: false, message: "Fill in all password fields" };
  if (next.length < 8) return { ok: false, message: "New password must be at least 8 characters" };
  if (!/[A-Za-z]/.test(next) || !/[0-9]/.test(next)) return { ok: false, message: "New password must include both letters and numbers" };
  if (next !== confirm) return { ok: false, message: "New passwords do not match" };
  const row = await db.user.findUnique({ where: { id: user.id }, select: { passwordHash: true } });
  if (!row || !(await verifyPassword(current, row.passwordHash).catch(() => false))) {
    return { ok: false, message: "Your current password is incorrect" };
  }
  await db.user.update({ where: { id: user.id }, data: { passwordHash: await hashPassword(next) } });
  await logAudit({ actor: user, action: "account.password_changed", entity: "User", entityId: user.id });
  return { ok: true, message: "Password changed successfully" };
}

// ─── Addresses ───────────────────────────────────────────────────────────────

export async function saveAddressAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser("/account/addresses");
  const id = String(formData.get("id") ?? "").trim();
  const label = String(formData.get("label") ?? "").trim() || "Home";
  const county = String(formData.get("county") ?? "").trim();
  const town = String(formData.get("town") ?? "").trim();
  const estate = String(formData.get("estate") ?? "").trim() || null;
  const building = String(formData.get("building") ?? "").trim() || null;
  const directions = String(formData.get("directions") ?? "").trim() || null;
  const rawPhone = String(formData.get("phone") ?? "").trim();
  const isDefault = formData.get("isDefault") === "on";

  if (!county) return { ok: false, message: "Select your county" };
  if (!town) return { ok: false, message: "Enter your town or area" };
  const phone = normalizeKenyanPhone(rawPhone);
  if (!phone) return { ok: false, message: "Enter a valid Kenyan phone number" };

  const count = await db.address.count({ where: { userId: user.id } });
  const makeDefault = isDefault || count === 0;

  if (id) {
    const existing = await db.address.findFirst({ where: { id, userId: user.id } });
    if (!existing) return { ok: false, message: "Address not found" };
    await db.$transaction(async (tx) => {
      if (makeDefault) await tx.address.updateMany({ where: { userId: user.id, id: { not: id } }, data: { isDefault: false } });
      await tx.address.update({ where: { id }, data: { label, county, town, estate, building, directions, phone, isDefault: makeDefault } });
    });
  } else {
    await db.$transaction(async (tx) => {
      if (makeDefault) await tx.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } });
      await tx.address.create({ data: { userId: user.id, label, county, town, estate, building, directions, phone, isDefault: makeDefault } });
    });
  }
  revalidatePath("/account/addresses");
  return { ok: true, message: id ? "Address updated" : "Address saved" };
}

export async function deleteAddressAction(id: string): Promise<ActionState> {
  const user = await requireUser("/account/addresses");
  await db.address.deleteMany({ where: { id, userId: user.id } });
  revalidatePath("/account/addresses");
  return { ok: true, message: "Address removed" };
}

export async function setDefaultAddressAction(id: string): Promise<ActionState> {
  const user = await requireUser("/account/addresses");
  const existing = await db.address.findFirst({ where: { id, userId: user.id } });
  if (!existing) return { ok: false, message: "Address not found" };
  await db.$transaction([
    db.address.updateMany({ where: { userId: user.id }, data: { isDefault: false } }),
    db.address.update({ where: { id }, data: { isDefault: true } }),
  ]);
  revalidatePath("/account/addresses");
  return { ok: true, message: "Default address updated" };
}

// ─── Support tickets ─────────────────────────────────────────────────────────

export async function createTicketAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser("/account/support");
  const subject = String(formData.get("subject") ?? "").trim();
  const category = String(formData.get("category") ?? "").trim() || null;
  const message = String(formData.get("message") ?? "").trim();
  const orderNumber = String(formData.get("orderNumber") ?? "").trim().toUpperCase();

  let orderId: string | null = null;
  if (orderNumber) {
    const order = await db.order.findFirst({ where: { orderNumber, userId: user.id }, select: { id: true } });
    if (!order) return { ok: false, message: "We couldn't find that order in your account. Check the order number and try again." };
    orderId = order.id;
  }

  const res = await createSupportTicket({
    userId: user.id,
    name: user.name,
    email: user.email,
    phone: user.phone,
    subject,
    category,
    orderId,
    message,
  });
  if (!res.ok) return { ok: false, message: res.error ?? "Could not create ticket" };

  const ticket = await db.supportTicket.findUnique({ where: { number: res.ticketNumber! }, select: { id: true } });
  revalidatePath("/account/support");
  redirect(`/account/support/${ticket?.id ?? ""}`);
}

export async function replyTicketAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser("/account/support");
  const ticketId = String(formData.get("ticketId") ?? "");
  const body = String(formData.get("body") ?? "").trim();
  const ticket = await db.supportTicket.findFirst({ where: { id: ticketId, userId: user.id }, select: { id: true } });
  if (!ticket) return { ok: false, message: "Ticket not found" };
  if (!body) return { ok: false, message: "Write a message first" };
  const res = await addTicketMessage(ticket.id, { body, authorId: user.id, authorRole: "customer" });
  revalidatePath(`/account/support/${ticket.id}`);
  return res.ok ? { ok: true, message: "Reply sent" } : { ok: false, message: res.error ?? "Could not send reply" };
}

// ─── Orders ──────────────────────────────────────────────────────────────────

export async function cancelMyOrderAction(orderId: string): Promise<ActionState> {
  const user = await requireUser("/account/orders");
  const order = await db.order.findFirst({ where: { id: orderId, userId: user.id }, select: { id: true, status: true, paymentStatus: true, orderNumber: true } });
  if (!order) return { ok: false, message: "Order not found" };
  if (!["ORDER_RECEIVED", "PAYMENT_CONFIRMED"].includes(order.status)) {
    return { ok: false, message: "This order is already being processed and can no longer be cancelled online. Please contact support." };
  }
  if (order.paymentStatus === "PAID") {
    return { ok: false, message: "This order has already been paid. Please contact support to request a cancellation and refund." };
  }
  const res = await cancelOrder(order.id, null, "Cancelled by customer from account");
  revalidatePath("/account/orders");
  revalidatePath(`/account/orders/${order.orderNumber}`);
  return { ok: res.ok, message: res.message };
}

export async function requestReturnAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser("/account/orders");
  const orderId = String(formData.get("orderId") ?? "");
  const reason = String(formData.get("reason") ?? "").trim();
  const res = await requestReturn(orderId, user.id, reason);
  revalidatePath("/account/orders");
  return { ok: res.ok, message: res.message };
}

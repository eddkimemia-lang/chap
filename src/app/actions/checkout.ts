"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getClientIp, getSessionUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { ORDER_ACCESS_COOKIE } from "@/lib/order-access";
import { createOrderFromCart, type DeliveryMethodChoice, type PaymentMethodChoice } from "@/modules/orders/service";
import { initiateInstallmentPayment, initiateMpesaPayment, simulateMpesaOutcome } from "@/modules/payments/service";

export type PlaceOrderInput = {
  name: string;
  email: string;
  phone: string;
  county: string;
  town: string;
  estate?: string;
  addressText: string;
  deliveryMethod: DeliveryMethodChoice;
  paymentMethod: PaymentMethodChoice;
  notes?: string;
  pointsToRedeem?: number;
  installmentWeeks?: number;
};

export type PlaceOrderResult =
  | { ok: true; orderNumber: string; paymentMethod: PaymentMethodChoice; totalCents: number }
  | { ok: false; error: string; field?: string };

export async function placeOrderAction(input: PlaceOrderInput): Promise<PlaceOrderResult> {
  const h = await headers();
  const ip = getClientIp(h);
  const limit = rateLimit(`checkout:${ip}`, 12, 10 * 60_000);
  if (!limit.ok) return { ok: false, error: "Too many checkout attempts. Please wait a few minutes and try again." };

  const user = await getSessionUser();
  const deliveryMethod: DeliveryMethodChoice =
    input.deliveryMethod === "COURIER" || input.deliveryMethod === "PICKUP" ? input.deliveryMethod : "DOORSTEP";
  const paymentMethod: PaymentMethodChoice =
    input.paymentMethod === "COD" || input.paymentMethod === "MANUAL" || input.paymentMethod === "INSTALLMENTS" ? input.paymentMethod : "MPESA";

  const res = await createOrderFromCart({
    userId: user?.id ?? null,
    customerName: String(input.name ?? ""),
    email: String(input.email ?? ""),
    phone: String(input.phone ?? ""),
    county: String(input.county ?? ""),
    town: String(input.town ?? ""),
    estate: input.estate ? String(input.estate) : null,
    addressText: String(input.addressText ?? ""),
    deliveryMethod,
    paymentMethod,
    notes: input.notes ? String(input.notes) : null,
    pointsToRedeem: Math.max(0, Math.floor(Number(input.pointsToRedeem ?? 0) || 0)),
    installmentWeeks: input.installmentWeeks != null ? Math.floor(Number(input.installmentWeeks) || 0) : null,
    ip,
  });

  if (!res.ok) return { ok: false, error: res.error, field: res.field };

  // Remember guest order access in this browser (httpOnly order numbers only).
  // Installment plans can run for months, so their access cookie lives much longer.
  const store = await cookies();
  const existing = store.get(ORDER_ACCESS_COOKIE)?.value?.split(",").filter(Boolean) ?? [];
  const next = [res.orderNumber, ...existing.filter((n) => n !== res.orderNumber)].slice(0, 10);
  store.set(ORDER_ACCESS_COOKIE, next.join(","), {
    httpOnly: true,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: paymentMethod === "INSTALLMENTS" ? 60 * 60 * 24 * 200 : 60 * 60 * 24 * 14,
  });

  revalidatePath("/", "layout");
  return { ok: true, orderNumber: res.orderNumber, paymentMethod: res.paymentMethod, totalCents: res.totalCents };
}

async function loadAccessibleOrder(orderNumber: string) {
  const order = await db.order.findUnique({
    where: { orderNumber: orderNumber.trim().toUpperCase() },
    select: { id: true, orderNumber: true, userId: true, paymentStatus: true, status: true, totalCents: true, phone: true },
  });
  if (!order) return null;
  const user = await getSessionUser();
  const store = await cookies();
  const list = store.get(ORDER_ACCESS_COOKIE)?.value?.split(",").filter(Boolean) ?? [];
  const allowed = (user && order.userId && user.id === order.userId) || list.includes(order.orderNumber);
  return allowed ? order : null;
}

export async function initiateMpesaAction(
  orderNumber: string,
  phone: string,
): Promise<{ ok: boolean; message: string; simulated?: boolean }> {
  const h = await headers();
  const ip = getClientIp(h);
  const limit = rateLimit(`mpesa-init:${ip}`, 6, 60_000);
  if (!limit.ok) return { ok: false, message: "Too many payment attempts. Please wait a minute and try again." };

  const order = await loadAccessibleOrder(orderNumber);
  if (!order) return { ok: false, message: "Order not found for this session" };

  const res = await initiateMpesaPayment(order.id, phone);
  revalidatePath(`/checkout/pay/${order.orderNumber}`);
  return res;
}

/** Lipa Mdogo Mdogo: send an STK Push for the next unpaid installment. */
export async function initiateInstallmentPaymentAction(
  orderNumber: string,
  phone: string,
): Promise<{ ok: boolean; message: string; simulated?: boolean; amountCents?: number; label?: string }> {
  const h = await headers();
  const ip = getClientIp(h);
  const limit = rateLimit(`mpesa-installment:${ip}`, 10, 60_000);
  if (!limit.ok) return { ok: false, message: "Too many payment attempts. Please wait a minute and try again." };

  const order = await loadAccessibleOrder(orderNumber);
  if (!order) return { ok: false, message: "Order not found for this session" };

  const res = await initiateInstallmentPayment(order.id, phone);
  revalidatePath(`/checkout/pay/${order.orderNumber}`);
  return res;
}

/**
 * Local simulator only: approve or decline the pending demo STK prompt.
 * Feeds a Daraja-shaped callback through the real verification pipeline.
 */
export async function simulateMpesaOutcomeAction(
  orderNumber: string,
  outcome: "approve" | "decline",
): Promise<{ ok: boolean; paid?: boolean; message: string; installmentPaid?: boolean }> {
  const h = await headers();
  const ip = getClientIp(h);
  const limit = rateLimit(`mpesa-sim:${ip}`, 30, 60_000);
  if (!limit.ok) return { ok: false, paid: false, message: "Too many attempts. Please wait a minute and try again." };

  const order = await loadAccessibleOrder(orderNumber);
  if (!order) return { ok: false, paid: false, message: "Order not found for this session" };

  const res = await simulateMpesaOutcome(order.id, outcome === "decline" ? "decline" : "approve");
  revalidatePath(`/checkout/pay/${order.orderNumber}`);
  revalidatePath(`/checkout/success/${order.orderNumber}`);
  revalidatePath("/track");
  return res;
}

export async function checkPaymentStatusAction(orderNumber: string): Promise<{
  ok: boolean;
  paymentStatus?: string;
  orderStatus?: string;
  paid?: boolean;
  planPaidCents?: number | null;
  planStatus?: string | null;
  lastAttemptStatus?: string | null;
  lastAttemptProvider?: string | null;
}> {
  const order = await loadAccessibleOrder(orderNumber);
  if (!order) return { ok: false };
  const [plan, lastAttempt] = await Promise.all([
    db.installmentPlan.findUnique({ where: { orderId: order.id }, select: { paidCents: true, status: true } }),
    db.payment.findFirst({
      where: { orderId: order.id, provider: { in: ["MPESA", "INSTALLMENT"] } },
      orderBy: { initiatedAt: "desc" },
      select: { status: true, provider: true },
    }),
  ]);
  return {
    ok: true,
    paymentStatus: order.paymentStatus,
    orderStatus: order.status,
    paid: order.paymentStatus === "PAID",
    planPaidCents: plan?.paidCents ?? null,
    planStatus: plan?.status ?? null,
    lastAttemptStatus: lastAttempt?.status ?? null,
    lastAttemptProvider: lastAttempt?.provider ?? null,
  };
}

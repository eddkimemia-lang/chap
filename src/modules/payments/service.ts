import "server-only";
import { randomBytes } from "node:crypto";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { centsToMpesaAmount, formatKES } from "@/lib/money";
import { logAudit } from "@/lib/audit";
import { startFulfilment } from "@/modules/orders/fulfilment";
import { sendInstallmentPaidNotification, sendOrderStatusNotifications, sendPaymentConfirmedNotifications, sendRefundUpdateNotification } from "@/modules/notifications/service";
import {
  MPESA_SIM_PREFIX,
  getMpesaAvailability,
  isSimulatedCheckoutId,
  mpesaTimestamp,
  normalizeMpesaPhone,
  parseStkCallback,
  stkPush,
  stkQuery,
} from "./mpesa";

type Actor = { id: string; name: string; role: "SUPER_ADMIN" | "OPS_MANAGER" | "PRODUCT_MANAGER" | "FINANCE_MANAGER" | "SUPPORT" } | null;

// ─── STK Push initiation ─────────────────────────────────────────────────────

/**
 * Initiate an M-Pesa STK Push for an order. This NEVER marks the order paid —
 * confirmation only happens when Safaricom calls back /api/mpesa/callback.
 *
 * When the local simulator is active (see getMpesaAvailability()) the request
 * is simulated instead and the customer approves/declines it on the pay page;
 * that flow feeds the exact same callback validation and order finalisation.
 */
export async function initiateMpesaPayment(orderId: string, phoneInput: string): Promise<{ ok: boolean; message: string; simulated?: boolean }> {
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order) return { ok: false, message: "Order not found" };
  if (["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.paymentStatus)) return { ok: false, message: "This order is already paid" };
  if (order.status === "CANCELLED" || order.status === "RETURNED") return { ok: false, message: "This order can no longer be paid" };
  const activePlan = await db.installmentPlan.findUnique({ where: { orderId }, select: { status: true } });
  if (activePlan?.status === "ACTIVE") return { ok: false, message: "This order is on a Lipa Mdogo Mdogo plan — pay the next installment instead." };

  const availability = getMpesaAvailability();
  if (!availability.enabled) {
    return { ok: false, message: "M-Pesa payments are not configured yet. Please choose another payment option or contact support." };
  }
  if (!availability.simulated && !availability.callbackBase) {
    return { ok: false, message: "M-Pesa callback URL is not configured. Please contact support." };
  }
  const phone = normalizeMpesaPhone(phoneInput);
  if (!phone) return { ok: false, message: "Enter a valid Safaricom number (07XX XXX XXX or 01XX XXX XXX)" };

  const amountKes = centsToMpesaAmount(order.totalCents);
  if (amountKes < 1) return { ok: false, message: "Order total is too low for M-Pesa" };

  // Supersede stale pending attempts for the same order
  await db.payment.updateMany({
    where: { orderId, provider: "MPESA", status: "INITIATED" },
    data: { status: "CANCELLED", resultDesc: "Superseded by a new STK push" },
  });

  const payment = await db.payment.create({
    data: { orderId, provider: "MPESA", status: "INITIATED", amountCents: amountKes * 100, phone },
  });

  if (availability.simulated) {
    await db.payment.update({
      where: { id: payment.id },
      data: {
        merchantRequestId: `${MPESA_SIM_PREFIX}M-${randomBytes(6).toString("hex")}`,
        checkoutRequestId: `${MPESA_SIM_PREFIX}C-${randomBytes(8).toString("hex")}`,
        resultDesc: "Simulated STK Push — awaiting the demo confirmation prompt",
      },
    });
    await db.order.update({ where: { id: orderId }, data: { paymentStatus: "INITIATED" } });
    return {
      ok: true,
      simulated: true,
      message: `Demo STK Push sent for ${formatKES(amountKes * 100)}. Confirm the simulated M-Pesa prompt below — no real money moves.`,
    };
  }

  const push = await stkPush({
    amountKes,
    phone,
    accountReference: order.orderNumber,
    description: `CHAP ${order.orderNumber}`,
  });

  if (!push.ok) {
    await db.payment.update({ where: { id: payment.id }, data: { status: "FAILED", resultDesc: push.error } });
    await markOrderPaymentFailedIfIdle(orderId, payment.id);
    return { ok: false, message: push.error };
  }

  await db.payment.update({
    where: { id: payment.id },
    data: { merchantRequestId: push.merchantRequestId, checkoutRequestId: push.checkoutRequestId },
  });
  await db.order.update({ where: { id: orderId }, data: { paymentStatus: "INITIATED" } });
  return { ok: true, message: push.customerMessage };
}

// ─── Lipa Mdogo Mdogo: installment STK pushes ────────────────────────────────

/**
 * Send an M-Pesa STK Push for the next unpaid installment on a Lipa Mdogo
 * Mdogo plan. Like full-order STK pushes this never marks anything paid by
 * itself — the callback (or simulator approval) settles the installment.
 */
export async function initiateInstallmentPayment(
  orderId: string,
  phoneInput: string,
): Promise<{ ok: boolean; message: string; simulated?: boolean; amountCents?: number; label?: string }> {
  const order = await db.order.findUnique({ where: { id: orderId }, select: { id: true, orderNumber: true, status: true, paymentStatus: true } });
  if (!order) return { ok: false, message: "Order not found" };
  if (order.status === "CANCELLED" || order.status === "RETURNED") return { ok: false, message: "This order can no longer be paid" };
  if (["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.paymentStatus)) return { ok: false, message: "This order is already fully paid" };

  const plan = await db.installmentPlan.findUnique({
    where: { orderId },
    include: { installments: { orderBy: { sequence: "asc" } } },
  });
  if (!plan || plan.status !== "ACTIVE") return { ok: false, message: "This installment plan is no longer active" };
  const next = plan.installments.find((i) => i.status === "PENDING");
  if (!next) return { ok: false, message: "Nothing is due — your plan may already be complete" };

  const availability = getMpesaAvailability();
  if (!availability.enabled) return { ok: false, message: "M-Pesa payments are not configured yet. Please contact support." };
  if (!availability.simulated && !availability.callbackBase) return { ok: false, message: "M-Pesa callback URL is not configured. Please contact support." };

  const phone = normalizeMpesaPhone(phoneInput);
  if (!phone) return { ok: false, message: "Enter a valid Safaricom number (07XX XXX XXX or 01XX XXX XXX)" };
  const amountKes = centsToMpesaAmount(next.amountCents);
  if (amountKes < 1) return { ok: false, message: "This installment amount is too low for M-Pesa" };

  // Supersede any stale pending attempt for this order
  await db.payment.updateMany({
    where: { orderId, provider: { in: ["MPESA", "INSTALLMENT"] }, status: "INITIATED" },
    data: { status: "CANCELLED", resultDesc: "Superseded by a new STK push" },
  });

  const payment = await db.payment.create({
    data: {
      orderId,
      provider: "INSTALLMENT",
      status: "INITIATED",
      amountCents: amountKes * 100,
      phone,
      installmentPaymentId: next.id,
    },
  });

  if (availability.simulated) {
    await db.payment.update({
      where: { id: payment.id },
      data: {
        merchantRequestId: `${MPESA_SIM_PREFIX}M-${randomBytes(6).toString("hex")}`,
        checkoutRequestId: `${MPESA_SIM_PREFIX}C-${randomBytes(8).toString("hex")}`,
        resultDesc: "Simulated STK Push — awaiting the demo confirmation prompt",
      },
    });
    return {
      ok: true,
      simulated: true,
      amountCents: payment.amountCents,
      label: next.label,
      message: `Demo STK Push sent for ${formatKES(payment.amountCents)} (${next.label}). Confirm the simulated M-Pesa prompt below — no real money moves.`,
    };
  }

  const push = await stkPush({
    amountKes,
    phone,
    accountReference: order.orderNumber,
    description: `CHAP ${next.label}`.slice(0, 60),
  });
  if (!push.ok) {
    await db.payment.update({ where: { id: payment.id }, data: { status: "FAILED", resultDesc: push.error } });
    return { ok: false, message: push.error };
  }
  await db.payment.update({
    where: { id: payment.id },
    data: { merchantRequestId: push.merchantRequestId, checkoutRequestId: push.checkoutRequestId },
  });
  return { ok: true, amountCents: payment.amountCents, label: next.label, message: `M-Pesa request sent for ${formatKES(payment.amountCents)} (${next.label}). ${push.customerMessage}` };
}

/**
 * Resolve the latest pending simulated STK request as approved or declined.
 * Builds a Daraja-shaped callback payload and runs it through the same
 * verification pipeline as a real Safaricom callback.
 */
export async function simulateMpesaOutcome(
  orderId: string,
  outcome: "approve" | "decline",
): Promise<{ ok: boolean; paid: boolean; message: string; installmentPaid?: boolean }> {
  const availability = getMpesaAvailability();
  if (!availability.simulated) return { ok: false, paid: false, message: "The M-Pesa simulator is not enabled" };

  const order = await db.order.findUnique({
    where: { id: orderId },
    select: { id: true, orderNumber: true, phone: true, paymentStatus: true, status: true },
  });
  if (!order) return { ok: false, paid: false, message: "Order not found" };
  if (order.status === "CANCELLED" || order.status === "RETURNED") return { ok: false, paid: false, message: "This order can no longer be paid" };
  if (order.paymentStatus === "PAID" || order.paymentStatus === "PARTIALLY_REFUNDED" || order.paymentStatus === "REFUNDED") {
    return { ok: true, paid: true, message: "This order is already paid" };
  }

  const pending = await db.payment.findFirst({
    where: { orderId, provider: { in: ["MPESA", "INSTALLMENT"] }, status: "INITIATED", checkoutRequestId: { startsWith: MPESA_SIM_PREFIX } },
    orderBy: { initiatedAt: "desc" },
  });
  if (!pending || !pending.checkoutRequestId) {
    return { ok: false, paid: false, message: "No pending M-Pesa request. Tap Send payment request first." };
  }

  const approved = outcome === "approve";
  const receipt = `SIM${randomBytes(4).toString("hex").toUpperCase().slice(0, 7)}`;
  const payload = {
    Body: {
      stkCallback: {
        MerchantRequestID: pending.merchantRequestId ?? `${MPESA_SIM_PREFIX}M-${randomBytes(6).toString("hex")}`,
        CheckoutRequestID: pending.checkoutRequestId,
        ResultCode: approved ? 0 : 1032,
        ResultDesc: approved ? "The service request is processed successfully." : "Request cancelled by user",
        ...(approved
          ? {
              CallbackMetadata: {
                Item: [
                  { Name: "Amount", Value: Math.round(pending.amountCents / 100) },
                  { Name: "MpesaReceiptNumber", Value: receipt },
                  { Name: "TransactionDate", Value: Number(mpesaTimestamp()) },
                  { Name: "PhoneNumber", Value: Number(pending.phone ?? order.phone) },
                ],
              },
            }
          : {}),
      },
    },
  };

  const res = await handleMpesaCallback(payload);
  if (!res.ok) return { ok: false, paid: false, message: res.message };
  const updated = await db.order.findUnique({ where: { id: orderId }, select: { paymentStatus: true } });
  const paid = updated?.paymentStatus === "PAID";
  if (!approved) {
    return {
      ok: true,
      paid: false,
      installmentPaid: false,
      message: pending.provider === "INSTALLMENT" ? "Payment declined at the simulated prompt. You can retry the installment below." : "Payment declined at the simulated prompt. You can send a new request.",
    };
  }
  const installmentPaid = pending.provider === "INSTALLMENT";
  return {
    ok: true,
    paid,
    installmentPaid,
    message: paid ? `Payment approved — demo receipt ${receipt}.` : res.message,
  };
}

// ─── Server-side callback ────────────────────────────────────────────────────

/**
 * Process a Daraja STK callback. The order is marked paid ONLY when:
 *   ResultCode === 0, a valid M-Pesa receipt is present and the amount matches
 *   the amount we requested. Idempotent for repeated callbacks, and late
 *   callbacks for superseded attempts never overwrite a newer attempt's state.
 */
export async function handleMpesaCallback(payload: unknown): Promise<{ ok: boolean; message: string }> {
  const parsed = parseStkCallback(payload);
  if (!parsed) return { ok: false, message: "Malformed callback payload" };

  const payment = await db.payment.findUnique({ where: { checkoutRequestId: parsed.checkoutRequestId } });
  if (!payment) {
    console.warn("[mpesa] callback for unknown checkoutRequestId", parsed.checkoutRequestId);
    return { ok: true, message: "Ignored: unknown checkout" };
  }
  if (payment.provider !== "MPESA" && payment.provider !== "INSTALLMENT") return { ok: true, message: "Ignored: not an M-Pesa payment" };
  if (payment.status === "PAID") return { ok: true, message: "Already processed" };
  const isInstallment = payment.provider === "INSTALLMENT";

  const rawPayload = JSON.parse(JSON.stringify(payload)) as Prisma.InputJsonValue;
  const baseUpdate = {
    rawPayload,
    resultCode: parsed.resultCode,
    resultDesc: parsed.resultDesc,
    ...(parsed.receipt ? { reference: parsed.receipt } : {}),
    ...(parsed.phone ? { phone: parsed.phone } : {}),
  };

  if (parsed.resultCode !== 0) {
    // A superseded/closed attempt: keep its audit trail, never touch the order —
    // a newer attempt may already be pending or paid.
    if (payment.status !== "INITIATED") {
      await db.payment.update({
        where: { id: payment.id },
        data: {
          rawPayload,
          resultCode: parsed.resultCode,
          resultDesc: `Ignored (${payment.status.toLowerCase()}): ${parsed.resultDesc}`.slice(0, 180),
        },
      });
      return { ok: true, message: "Ignored: superseded payment attempt" };
    }
    await db.payment.update({ where: { id: payment.id }, data: { ...baseUpdate, status: "FAILED" } });
    if (!isInstallment) await markOrderPaymentFailedIfIdle(payment.orderId, payment.id);
    return { ok: true, message: isInstallment ? "Installment payment attempt failed at M-Pesa" : "Payment failed at M-Pesa" };
  }

  // ResultCode 0 → verify amount & receipt before trusting the callback
  const expectedKes = Math.round(payment.amountCents / 100);
  const amountMismatch = parsed.amount === null || Math.round(parsed.amount) !== expectedKes;
  if (amountMismatch || !parsed.receipt) {
    const desc = amountMismatch
      ? `Amount mismatch: expected KES ${expectedKes}, received ${parsed.amount ?? "unknown"}`
      : "Missing M-Pesa receipt in callback";
    if (payment.status === "INITIATED") {
      await db.payment.update({ where: { id: payment.id }, data: { ...baseUpdate, status: "FAILED", resultDesc: desc } });
      if (!isInstallment) await markOrderPaymentFailedIfIdle(payment.orderId, payment.id);
    } else {
      await db.payment.update({
        where: { id: payment.id },
        data: { rawPayload, resultCode: parsed.resultCode, resultDesc: `Ignored (${payment.status.toLowerCase()}): ${desc}`.slice(0, 180) },
      });
    }
    await logAudit({
      action: amountMismatch ? "payment.amount_mismatch" : "payment.missing_receipt",
      entity: "Payment",
      entityId: payment.id,
      meta: { orderId: payment.orderId, expectedKes, received: parsed.amount, paymentStatus: payment.status, provider: payment.provider },
    });
    return { ok: true, message: desc };
  }

  if (isInstallment) return settleInstallmentPayment(payment, parsed.receipt, baseUpdate);
  return finalizePaidOrder(payment.id, payment.orderId, parsed.receipt, baseUpdate);
}

/** Mark the order payment failed only when it is still waiting on this attempt. */
async function markOrderPaymentFailedIfIdle(orderId: string, failedPaymentId: string): Promise<void> {
  const [order, otherPending] = await Promise.all([
    db.order.findUnique({ where: { id: orderId }, select: { paymentStatus: true } }),
    db.payment.count({ where: { orderId, provider: "MPESA", status: "INITIATED", id: { not: failedPaymentId } } }),
  ]);
  if (!order || otherPending > 0) return;
  if (order.paymentStatus === "INITIATED" || order.paymentStatus === "AWAITING_CONFIRMATION") {
    await db.order.update({ where: { id: orderId }, data: { paymentStatus: "FAILED" } });
  }
}

/** Open (or extend) a refund request when money lands on a closed order. */
async function ensureRefundForClosedOrder(orderId: string, amountCents: number, reason: string): Promise<void> {
  const openRequested = await db.refund.findFirst({ where: { orderId, status: "REQUESTED" }, select: { id: true, reason: true } });
  if (openRequested) {
    await db.refund.update({
      where: { id: openRequested.id },
      data: { amountCents: { increment: amountCents }, reason: `${openRequested.reason}; additional payment received — refund due`.slice(0, 400) },
    });
    return;
  }
  await db.refund.create({ data: { orderId, amountCents, reason, status: "REQUESTED" } });
}

/**
 * Record a verified payment against its order (M-Pesa callback or manual
 * confirmation). Claims the payment row atomically so concurrent callbacks
 * cannot double-process; a duplicate payment for an already-paid order is
 * kept for finance review, and a payment for a closed order opens a refund.
 */
async function finalizePaidOrder(
  paymentId: string,
  orderId: string,
  reference: string,
  extra: Prisma.PaymentUpdateManyMutationInput = {},
): Promise<{ ok: boolean; message: string }> {
  const now = new Date();
  const [order, payment] = await Promise.all([
    db.order.findUnique({ where: { id: orderId }, select: { status: true, paymentStatus: true, orderNumber: true } }),
    db.payment.findUnique({ where: { id: paymentId }, select: { amountCents: true } }),
  ]);
  if (!order || !payment) return { ok: false, message: "Order not found" };

  const claimed = await db.payment.updateMany({
    where: { id: paymentId, status: { not: "PAID" } },
    data: { ...extra, status: "PAID", reference, confirmedAt: now },
  });
  if (claimed.count === 0) return { ok: true, message: "Already processed" };

  const orderClosed = order.status === "CANCELLED" || order.status === "RETURNED";
  const alreadyPaid = ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.paymentStatus);

  if (orderClosed || alreadyPaid) {
    await logAudit({
      action: alreadyPaid ? "payment.duplicate_received" : "payment.received_after_close",
      entity: "Payment",
      entityId: paymentId,
      meta: { orderId, orderNumber: order.orderNumber, reference, amountCents: payment.amountCents },
    });
    if (!alreadyPaid) {
      await ensureRefundForClosedOrder(orderId, payment.amountCents, `Payment ${reference} received after the order was ${order.status.toLowerCase()} — refund due`);
    }
    return {
      ok: true,
      message: alreadyPaid ? "Duplicate payment recorded for finance review" : "Payment recorded — order was closed, refund requested",
    };
  }

  await db.$transaction([
    db.order.update({
      where: { id: orderId },
      data: {
        paymentStatus: "PAID",
        confirmedPaymentAt: now,
        ...(order.status === "ORDER_RECEIVED" ? { status: "PAYMENT_CONFIRMED" as const } : {}),
      },
    }),
    // Any other pending STK attempts for this order are now moot.
    db.payment.updateMany({
      where: { orderId, provider: "MPESA", status: "INITIATED", id: { not: paymentId } },
      data: { status: "CANCELLED", resultDesc: "Settled by another payment" },
    }),
  ]);
  await startFulfilment(orderId);
  await sendPaymentConfirmedNotifications(orderId);
  return { ok: true, message: "Payment confirmed" };
}

// ─── Lipa Mdogo Mdogo: installment settlement ────────────────────────────────

/**
 * Settle one verified installment payment. Marks the attempt paid, claims the
 * scheduled installment, increments the plan's paid total and — only once every
 * installment is settled — marks the order paid, starts fulfilment and emails
 * the customer. A payment landing on a cancelled/completed plan is recorded
 * and flagged for finance/refund instead of changing the plan.
 */
async function settleInstallmentPayment(
  payment: { id: string; orderId: string; amountCents: number; installmentPaymentId: string | null },
  receipt: string,
  baseUpdate: Prisma.PaymentUpdateManyMutationInput,
): Promise<{ ok: boolean; message: string }> {
  const now = new Date();
  const [order, inst] = await Promise.all([
    db.order.findUnique({ where: { id: payment.orderId }, select: { id: true, orderNumber: true, status: true, paymentStatus: true } }),
    payment.installmentPaymentId
      ? db.installmentPayment.findUnique({ where: { id: payment.installmentPaymentId }, include: { plan: true } })
      : Promise.resolve(null),
  ]);
  if (!order) return { ok: false, message: "Order not found" };
  if (!inst) {
    // Receipt cannot be matched to an installment — record it and flag finance.
    await db.payment.updateMany({ where: { id: payment.id, status: { not: "PAID" } }, data: { ...baseUpdate, status: "PAID", reference: receipt, confirmedAt: now } });
    await logAudit({ action: "payment.unmatched_installment", entity: "Payment", entityId: payment.id, meta: { orderId: order.id, reference: receipt } });
    return { ok: true, message: `Payment ${receipt} recorded but could not be matched to an installment — finance will review` };
  }
  const plan = inst.plan;
  const planClosed = order.status === "CANCELLED" || order.status === "RETURNED" || plan.status !== "ACTIVE" || inst.status === "CANCELLED";
  const alreadySettled = inst.status === "PAID" || plan.status === "COMPLETED";

  if (planClosed || alreadySettled) {
    const claimed = await db.payment.updateMany({
      where: { id: payment.id, status: { not: "PAID" } },
      data: { ...baseUpdate, status: "PAID", reference: receipt, confirmedAt: now },
    });
    if (claimed.count === 0) return { ok: true, message: "Already processed" };
    const duplicate = alreadySettled && !planClosed;
    await logAudit({
      action: duplicate ? "payment.duplicate_received" : "payment.received_after_close",
      entity: "Payment",
      entityId: payment.id,
      meta: { orderId: order.id, orderNumber: order.orderNumber, reference: receipt, amountCents: payment.amountCents, installment: inst.label },
    });
    if (!duplicate) {
      await ensureRefundForClosedOrder(
        order.id,
        payment.amountCents,
        `Installment payment ${receipt} (${inst.label}) received after the plan was closed — refund due`,
      );
    }
    return {
      ok: true,
      message: duplicate ? "Duplicate installment payment recorded for finance review" : "Payment recorded — the plan was closed, refund requested",
    };
  }

  const txResult = await db.$transaction(async (tx) => {
    const claimed = await tx.payment.updateMany({
      where: { id: payment.id, status: { not: "PAID" } },
      data: { ...baseUpdate, status: "PAID", reference: receipt, confirmedAt: now },
    });
    if (claimed.count === 0) return { kind: "already" as const };
    const instClaimed = await tx.installmentPayment.updateMany({
      where: { id: inst.id, status: "PENDING" },
      data: { status: "PAID", paidAt: now, reference: receipt },
    });
    if (instClaimed.count === 0) return { kind: "duplicate" as const };

    const updatedPlan = await tx.installmentPlan.update({
      where: { id: plan.id },
      data: { paidCents: { increment: inst.amountCents } },
    });
    const totalDue = updatedPlan.depositCents + updatedPlan.financedCents;
    const completed = updatedPlan.paidCents >= totalDue;
    if (completed) {
      await tx.installmentPlan.update({ where: { id: plan.id }, data: { status: "COMPLETED", completedAt: now } });
      await tx.order.update({
        where: { id: order.id },
        data: {
          paymentStatus: "PAID",
          confirmedPaymentAt: now,
          ...(order.status === "ORDER_RECEIVED" ? { status: "PAYMENT_CONFIRMED" as const } : {}),
        },
      });
    } else {
      await tx.order.update({ where: { id: order.id }, data: { paymentStatus: "PARTIALLY_PAID" } });
    }
    // Any other pending attempts for this order are now moot.
    await tx.payment.updateMany({
      where: { orderId: order.id, provider: { in: ["MPESA", "INSTALLMENT"] }, status: "INITIATED", id: { not: payment.id } },
      data: { status: "CANCELLED", resultDesc: "Settled by another payment" },
    });
    const next = await tx.installmentPayment.findFirst({ where: { planId: plan.id, status: "PENDING" }, orderBy: { sequence: "asc" } });
    return {
      kind: "paid" as const,
      completed,
      paidCents: updatedPlan.paidCents,
      totalDue,
      nextAmountCents: next?.amountCents ?? null,
      nextDueAt: next?.dueAt ?? null,
    };
  });

  if (txResult.kind === "already") return { ok: true, message: "Already processed" };
  if (txResult.kind === "duplicate") {
    await logAudit({ action: "payment.duplicate_received", entity: "Payment", entityId: payment.id, meta: { orderId: order.id, reference: receipt, installment: inst.label } });
    return { ok: true, message: "Duplicate installment payment recorded for finance review" };
  }

  if (txResult.completed) {
    await startFulfilment(order.id);
    await sendPaymentConfirmedNotifications(order.id);
  }
  await sendInstallmentPaidNotification(order.id, {
    label: inst.label,
    amountCents: inst.amountCents,
    completed: txResult.completed,
    nextAmountCents: txResult.nextAmountCents,
    nextDueAt: txResult.nextDueAt,
  });

  const remaining = Math.max(0, txResult.totalDue - txResult.paidCents);
  return {
    ok: true,
    message: txResult.completed
      ? `Final installment received (${inst.label}) — order fully paid and now processing`
      : `${inst.label} paid — ${formatKES(remaining)} remaining on your plan`,
  };
}

// ─── Manual confirmation (bank transfer / reconciled M-Pesa receipt) ─────────

/**
 * Finance/ops records an externally verified payment (bank transfer, or an
 * M-Pesa receipt confirmed on the M-Pesa statement). Requires a unique reference.
 */
export async function confirmManualPayment(
  orderId: string,
  input: { reference: string; note?: string },
  actor: Actor,
): Promise<{ ok: boolean; message: string }> {
  const reference = input.reference.trim();
  if (reference.length < 4) return { ok: false, message: "Enter a valid transaction reference" };
  const order = await db.order.findUnique({ where: { id: orderId }, include: { installmentPlan: { select: { id: true } } } });
  if (!order) return { ok: false, message: "Order not found" };
  if (["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.paymentStatus)) return { ok: false, message: "Order is already paid" };
  if (order.status === "CANCELLED" || order.status === "RETURNED") return { ok: false, message: "Order is closed" };
  if (order.installmentPlan) {
    return { ok: false, message: "This order is on a Lipa Mdogo Mdogo plan — record the next installment payment instead." };
  }

  // Fraud control: the same transaction reference cannot settle two orders.
  const duplicate = await db.payment.findFirst({ where: { reference, status: "PAID", orderId: { not: orderId } } });
  if (duplicate) return { ok: false, message: `Reference ${reference} is already used on another order` };

  // If an INITIATED M-Pesa payment exists, reconcile it instead of creating a new row.
  const pendingMpesa = await db.payment.findFirst({ where: { orderId, provider: "MPESA", status: { in: ["INITIATED", "FAILED"] } }, orderBy: { initiatedAt: "desc" } });
  let paymentId: string;
  if (pendingMpesa) {
    paymentId = pendingMpesa.id;
  } else {
    const created = await db.payment.create({
      data: {
        orderId,
        provider: "MANUAL",
        status: "INITIATED",
        amountCents: order.totalCents,
        reference,
      },
    });
    paymentId = created.id;
  }

  const settled = await finalizePaidOrder(paymentId, orderId, reference);
  if (!settled.ok) return { ok: false, message: settled.message };
  await logAudit({
    actor,
    action: "payment.manual_confirmed",
    entity: "Order",
    entityId: orderId,
    meta: { reference, note: input.note ?? null, amountCents: order.totalCents },
  });
  return { ok: true, message: "Payment confirmed and fulfilment started" };
}

/** Finance/ops records the next unpaid installment received via bank/cash/verified M-Pesa receipt. */
export async function recordInstallmentPaymentManually(
  orderId: string,
  input: { reference: string; note?: string },
  actor: Actor,
): Promise<{ ok: boolean; message: string }> {
  const reference = input.reference.trim();
  if (reference.length < 4) return { ok: false, message: "Enter a valid transaction reference" };
  const order = await db.order.findUnique({ where: { id: orderId }, select: { id: true, orderNumber: true, status: true } });
  if (!order) return { ok: false, message: "Order not found" };
  if (order.status === "CANCELLED" || order.status === "RETURNED") return { ok: false, message: "Order is closed" };
  const plan = await db.installmentPlan.findUnique({ where: { orderId }, include: { installments: { orderBy: { sequence: "asc" } } } });
  if (!plan) return { ok: false, message: "This order has no installment plan" };
  if (plan.status !== "ACTIVE") return { ok: false, message: "This installment plan is not active" };
  const next = plan.installments.find((i) => i.status === "PENDING");
  if (!next) return { ok: false, message: "No unpaid installment remains" };

  // Fraud control: the same transaction reference cannot settle two orders.
  const duplicate = await db.payment.findFirst({ where: { reference, status: "PAID", orderId: { not: orderId } } });
  if (duplicate) return { ok: false, message: `Reference ${reference} is already used on another order` };

  const payment = await db.payment.create({
    data: { orderId, provider: "MANUAL", status: "INITIATED", amountCents: next.amountCents, reference, installmentPaymentId: next.id },
  });
  const res = await settleInstallmentPayment(payment, reference, {});
  if (!res.ok) return res;
  await logAudit({
    actor,
    action: "payment.installment_manual",
    entity: "Order",
    entityId: orderId,
    meta: { reference, note: input.note ?? null, amountCents: next.amountCents, installment: next.label, orderNumber: order.orderNumber },
  });
  return res;
}

/** Called when an order is cancelled: closes any active installment plan and pending attempts. */
export async function cancelInstallmentPlanForOrder(orderId: string, reason: string): Promise<{ hadPlan: boolean; wasActive: boolean; paidCents: number }> {
  const plan = await db.installmentPlan.findUnique({ where: { orderId }, select: { id: true, status: true, paidCents: true } });
  if (!plan) return { hadPlan: false, wasActive: false, paidCents: 0 };
  const wasActive = plan.status === "ACTIVE";
  await db.payment.updateMany({
    where: { orderId, provider: { in: ["MPESA", "INSTALLMENT"] }, status: "INITIATED" },
    data: { status: "CANCELLED", resultDesc: reason ? `Order cancelled: ${reason}`.slice(0, 180) : "Order cancelled" },
  });
  if (wasActive) {
    await db.installmentPayment.updateMany({ where: { planId: plan.id, status: "PENDING" }, data: { status: "CANCELLED" } });
    await db.installmentPlan.update({ where: { id: plan.id }, data: { status: "CANCELLED" } });
  }
  return { hadPlan: true, wasActive, paidCents: plan.paidCents };
}

/** Ops confirms a high-risk cash-on-delivery order by phone/WhatsApp, releasing it for fulfilment. */
export async function confirmCodOrder(orderId: string, actor: Actor): Promise<{ ok: boolean; message: string }> {
  const order = await db.order.findUnique({ where: { id: orderId }, include: { payments: true } });
  if (!order) return { ok: false, message: "Order not found" };
  if (order.status === "CANCELLED" || order.status === "RETURNED") return { ok: false, message: "Order is closed" };
  if (!order.payments.some((p) => p.provider === "COD")) return { ok: false, message: "Not a cash-on-delivery order" };
  if (order.requiresConfirmation) {
    await db.order.update({ where: { id: orderId }, data: { requiresConfirmation: false } });
  }
  const res = await startFulfilment(orderId);
  if (!res.ok) return { ok: false, message: "Could not start fulfilment" };
  await logAudit({ actor, action: "order.cod_confirmed", entity: "Order", entityId: orderId, meta: { orderNumber: order.orderNumber } });
  await sendOrderStatusNotifications(orderId, res.status ?? "PROCESSING");
  return { ok: true, message: "COD order confirmed and released for fulfilment" };
}

// ─── Reconciliation ──────────────────────────────────────────────────────────

/**
 * Query Daraja for the live status of an STK request. A successful query does
 * NOT mark the order paid — finance must confirm the receipt reference via
 * manual confirmation so every payment has a verifiable M-Pesa code.
 */
export async function queryMpesaPaymentStatus(paymentId: string, actor: Actor): Promise<{ ok: boolean; message: string }> {
  const payment = await db.payment.findUnique({ where: { id: paymentId } });
  if (!payment || !payment.checkoutRequestId) return { ok: false, message: "No STK request found for this payment" };
  if (payment.status === "PAID") return { ok: false, message: "Payment already confirmed" };
  if (isSimulatedCheckoutId(payment.checkoutRequestId)) {
    return {
      ok: false,
      message: "This is a simulated M-Pesa payment. Approve or decline it on the customer's payment page, or settle it with Confirm payment.",
    };
  }
  const res = await stkQuery(payment.checkoutRequestId);
  if (!res.ok) return { ok: false, message: res.error };
  await logAudit({ actor, action: "payment.stk_query", entity: "Payment", entityId: payment.id, meta: { resultCode: res.resultCode, resultDesc: res.resultDesc } });
  if (res.resultCode === 0) {
    return { ok: true, message: "Daraja reports the customer paid. Confirm the M-Pesa receipt code under 'Confirm payment' to reconcile." };
  }
  await db.payment.update({ where: { id: payment.id }, data: { status: "FAILED", resultCode: res.resultCode, resultDesc: res.resultDesc } });
  if (payment.provider === "MPESA") {
    await markOrderPaymentFailedIfIdle(payment.orderId, payment.id);
    return { ok: true, message: `M-Pesa reports: ${res.resultDesc || `ResultCode ${res.resultCode}`}. Payment marked failed.` };
  }
  return { ok: true, message: `M-Pesa reports: ${res.resultDesc || `ResultCode ${res.resultCode}`}. This installment attempt was marked failed — the plan stays active and the customer can retry.` };
}

// ─── Refunds ─────────────────────────────────────────────────────────────────

export async function requestReturn(orderId: string, userId: string, reason: string): Promise<{ ok: boolean; message: string }> {
  if (reason.trim().length < 10) return { ok: false, message: "Please describe the reason (at least 10 characters)" };
  const order = await db.order.findUnique({ where: { id: orderId } });
  if (!order || order.userId !== userId) return { ok: false, message: "Order not found" };
  if (order.status !== "DELIVERED") return { ok: false, message: "Only delivered orders can be returned" };
  const existing = await db.refund.findFirst({ where: { orderId, status: { in: ["REQUESTED", "APPROVED"] } } });
  if (existing) return { ok: false, message: "A return request for this order is already in progress" };
  await db.refund.create({ data: { orderId, amountCents: order.totalCents, reason: reason.trim(), status: "REQUESTED" } });
  return { ok: true, message: "Return request submitted. Our team will contact you within 24 hours." };
}

export async function processRefund(
  refundId: string,
  action: "APPROVE" | "REJECT" | "PROCESS",
  actor: Actor,
  reference?: string,
): Promise<{ ok: boolean; message: string }> {
  const refund = await db.refund.findUnique({ where: { id: refundId }, include: { order: true } });
  if (!refund) return { ok: false, message: "Refund not found" };
  if (refund.status === "PROCESSED" || refund.status === "REJECTED") return { ok: false, message: "Refund already closed" };
  const now = new Date();

  if (action === "APPROVE") {
    await db.refund.update({ where: { id: refundId }, data: { status: "APPROVED" } });
    await sendRefundUpdateNotification(refund.orderId, refund.amountCents, "approved and awaiting processing");
    await logAudit({ actor, action: "refund.approved", entity: "Refund", entityId: refundId, meta: { amountCents: refund.amountCents } });
    return { ok: true, message: "Refund approved" };
  }
  if (action === "REJECT") {
    await db.refund.update({ where: { id: refundId }, data: { status: "REJECTED", processedAt: now, processedById: actor?.id ?? null } });
    await sendRefundUpdateNotification(refund.orderId, refund.amountCents, "rejected");
    await logAudit({ actor, action: "refund.rejected", entity: "Refund", entityId: refundId });
    return { ok: true, message: "Refund rejected" };
  }

  // PROCESS: money has been sent back (M-Pesa reversal / bank / cash) — record it.
  const processed = await db.refund.aggregate({ where: { orderId: refund.orderId, status: "PROCESSED" }, _sum: { amountCents: true } });
  const alreadyRefunded = processed._sum.amountCents ?? 0;
  const totalRefunded = alreadyRefunded + refund.amountCents;
  const fullRefund = totalRefunded >= refund.order.totalCents;

  await db.$transaction([
    db.refund.update({ where: { id: refundId }, data: { status: "PROCESSED", processedAt: now, processedById: actor?.id ?? null } }),
    db.order.update({
      where: { id: refund.orderId },
      data: {
        paymentStatus: fullRefund ? "REFUNDED" : "PARTIALLY_REFUNDED",
        ...(fullRefund ? { status: "RETURNED" as const } : {}),
      },
    }),
  ]);
  if (fullRefund) {
    const { reverseCommissionsForOrder } = await import("@/modules/commissions/service");
    await reverseCommissionsForOrder(refund.orderId);
  }
  await sendRefundUpdateNotification(refund.orderId, refund.amountCents, `processed${reference ? ` (ref ${reference})` : ""}`);
  await logAudit({ actor, action: "refund.processed", entity: "Refund", entityId: refundId, meta: { amountCents: refund.amountCents, reference: reference ?? null, fullRefund } });
  return { ok: true, message: "Refund marked as processed" };
}

export function refundSummaryText(orderNumber: string, amountCents: number): string {
  return `Refund of ${formatKES(amountCents)} for order ${orderNumber}`;
}

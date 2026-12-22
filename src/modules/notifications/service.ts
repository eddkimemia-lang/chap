import "server-only";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { BRAND_SIGNATURE, notify, type NotifyAttachment } from "@/lib/notify";
import { siteUrl } from "@/lib/seo";
import { orderStatusLabel } from "@/lib/status";
import { buildOrderDocumentAttachment } from "@/modules/documents/service";

async function loadOrder(orderId: string) {
  return db.order.findUnique({
    where: { id: orderId },
    include: { items: true, installmentPlan: true, subOrders: { include: { supplier: { select: { businessName: true, email: true, phone: true } } } } },
  });
}

type OrderForNotify = NonNullable<Awaited<ReturnType<typeof loadOrder>>>;

async function sendToCustomer(
  order: { id: string; userId: string | null; email: string; phone: string },
  template: string,
  subject: string,
  body: string,
  opts: { sms?: string; whatsapp?: string; attachments?: NotifyAttachment[] } = {},
) {
  await notify({
    channel: "EMAIL",
    to: order.email,
    subject,
    body: body + BRAND_SIGNATURE,
    template,
    userId: order.userId,
    orderId: order.id,
    ...(opts.attachments?.length ? { attachments: opts.attachments } : {}),
  });
  if (opts.sms) {
    await notify({ channel: "SMS", to: order.phone, body: opts.sms, template: `${template}_sms`, userId: order.userId, orderId: order.id });
  }
  if (opts.whatsapp) {
    await notify({ channel: "WHATSAPP", to: order.phone, body: opts.whatsapp, template: `${template}_wa`, userId: order.userId, orderId: order.id });
  }
}

async function documentAttachments(orderId: string, type: "invoice" | "receipt"): Promise<NotifyAttachment[]> {
  const attachment = await buildOrderDocumentAttachment(orderId, type);
  return attachment ? [attachment] : [];
}

function itemLines(order: OrderForNotify): string {
  return order.items.map((i) => `• ${i.quantity} × ${i.name} — ${formatKES(i.totalCents)}`).join("\n");
}

export async function sendOrderPlacedNotifications(orderId: string): Promise<void> {
  const order = await loadOrder(orderId);
  if (!order) return;
  const trackUrl = `${siteUrl()}/track?order=${order.orderNumber}`;
  const attachments = await documentAttachments(order.id, "invoice");
  await sendToCustomer(
    order,
    "order_placed",
    `Order ${order.orderNumber} received — CHAP`,
    `Hi,\n\nThank you for shopping with CHAP! We have received your order ${order.orderNumber}.\n\n${itemLines(order)}\n\nSubtotal: ${formatKES(order.subtotalCents)}\nDiscount: ${formatKES(order.discountCents + order.pointsRedeemedCents)}\nDelivery: ${formatKES(order.deliveryFeeCents)}\nTotal: ${formatKES(order.totalCents)}\n\nDeliver to: ${order.customerName ? `${order.customerName}, ` : ""}${order.addressText}, ${order.town}, ${order.county}\nTrack your order: ${trackUrl}\n\nWe will notify you as soon as your payment is confirmed. Your PDF invoice is attached.`,
    {
      sms: `CHAP: Order ${order.orderNumber} received. Total ${formatKES(order.totalCents)}. Track: ${trackUrl}`,
      attachments,
    },
  );
}

export async function sendPaymentConfirmedNotifications(orderId: string): Promise<void> {
  const order = await loadOrder(orderId);
  if (!order) return;
  const hasSupplier = order.subOrders.length > 0;
  // Lipa Mdogo Mdogo orders include plan interest on top of the cash price.
  const paidCents = order.installmentPlan ? order.installmentPlan.depositCents + order.installmentPlan.financedCents : order.totalCents;
  const attachments = await documentAttachments(order.id, "receipt");
  await sendToCustomer(
    order,
    "payment_confirmed",
    `Payment confirmed for order ${order.orderNumber} — CHAP`,
    `Hi,\n\nWe have confirmed your payment of ${formatKES(paidCents)} for order ${order.orderNumber}.\n\nYour order is now being processed. ${hasSupplier ? "Some items are fulfilled by our verified supplier partners and may arrive in separate deliveries." : "Our team is preparing your items for dispatch."}\n\nTrack your order: ${siteUrl()}/track?order=${order.orderNumber}\n\nYour paid PDF receipt is attached.`,
    { sms: `CHAP: Payment for order ${order.orderNumber} confirmed. We are processing your order.`, attachments },
  );
}

export async function sendSupplierOrderNotifications(orderId: string): Promise<void> {
  const order = await loadOrder(orderId);
  if (!order) return;
  for (const sub of order.subOrders) {
    const items = order.items.filter((i) => i.subOrderId === sub.id);
    const lines = items.map((i) => `• ${i.quantity} × ${i.name} (SKU ${i.sku})`).join("\n");
    await notify({
      channel: "EMAIL",
      to: sub.supplier.email,
      subject: `New CHAP order ${order.orderNumber} — action required`,
      template: "supplier_new_order",
      orderId: order.id,
      body: `Hello ${sub.supplier.businessName},\n\nYou have a new paid order to fulfil.\n\nOrder: ${order.orderNumber}\nItems:\n${lines}\n\nDeliver to: ${order.customerName ? `${order.customerName}, ` : ""}${order.addressText}, ${order.town}, ${order.county}\nCustomer phone: ${order.phone}\nDeadline: ${sub.deadlineAt ? sub.deadlineAt.toUTCString() : "within 48 hours"}\n\nPlease log in to your supplier portal to confirm availability and dispatch: ${siteUrl()}/supplier/orders\n\nNote: Do not include prices or invoices in the parcel. CHAP is the seller of record.${BRAND_SIGNATURE}`,
    });
    await notify({
      channel: "WHATSAPP",
      to: sub.supplier.phone,
      template: "supplier_new_order_wa",
      orderId: order.id,
      body: `CHAP: New paid order ${order.orderNumber} awaits fulfilment. Confirm in your supplier portal: ${siteUrl()}/supplier/orders`,
    });
  }
}

export async function sendOrderStatusNotifications(orderId: string, status: string, extra?: { tracking?: string; courier?: string }): Promise<void> {
  const order = await loadOrder(orderId);
  if (!order) return;
  const trackUrl = `${siteUrl()}/track?order=${order.orderNumber}`;
  const label = orderStatusLabel[status as keyof typeof orderStatusLabel] ?? status;

  if (status === "SHIPPED") {
    await sendToCustomer(
      order,
      "order_shipped",
      `Your CHAP order ${order.orderNumber} has been shipped`,
      `Hi,\n\nGood news — order ${order.orderNumber} is on its way.\n\n${extra?.courier ? `Courier: ${extra.courier}\n` : ""}${extra?.tracking ? `Tracking number: ${extra.tracking}\n` : ""}\nTrack your order: ${trackUrl}`,
      { sms: `CHAP: Order ${order.orderNumber} has been shipped${extra?.tracking ? ` (${extra.tracking})` : ""}. Track: ${trackUrl}` },
    );
  } else if (status === "OUT_FOR_DELIVERY") {
    await sendToCustomer(
      order,
      "order_out_for_delivery",
      `Order ${order.orderNumber} is out for delivery`,
      `Hi,\n\nYour order ${order.orderNumber} is out for delivery. Please keep your phone reachable.`,
      { sms: `CHAP: Order ${order.orderNumber} is out for delivery. Please keep your phone reachable.` },
    );
  } else if (status === "CANCELLED") {
    await sendToCustomer(
      order,
      "order_cancelled",
      `Order ${order.orderNumber} has been cancelled`,
      `Hi,\n\nYour order ${order.orderNumber} has been cancelled. If you already paid, a refund will be processed to your original payment method.\n\nQuestions? Reply to this email or WhatsApp us.`,
      { sms: `CHAP: Order ${order.orderNumber} has been cancelled.` },
    );
  } else {
    await sendToCustomer(
      order,
      `order_${status.toLowerCase()}`,
      `Order ${order.orderNumber}: ${label}`,
      `Hi,\n\nYour order ${order.orderNumber} status has been updated to: ${label}.\n\nTrack your order: ${trackUrl}`,
    );
  }
}

export async function sendDeliveredNotifications(orderId: string): Promise<void> {
  const order = await loadOrder(orderId);
  if (!order) return;
  const pointsLine = order.loyaltyPointsEarned > 0 ? `\nYou earned ${order.loyaltyPointsEarned} CHAP loyalty points on this order.` : "";
  await sendToCustomer(
    order,
    "order_delivered",
    `Order ${order.orderNumber} delivered — enjoy!`,
    `Hi,\n\nYour CHAP order ${order.orderNumber} has been delivered. We hope you love your purchase!${pointsLine}\n\nNeed help or want to return an item? Visit ${siteUrl()}/account/orders or WhatsApp us within the return window.\n\nThanks for shopping CHAP Super Deals.`,
    { sms: `CHAP: Order ${order.orderNumber} delivered. Thank you for shopping with CHAP!` },
  );
}

export async function sendRefundUpdateNotification(orderId: string, refundAmountCents: number, status: string): Promise<void> {
  const order = await loadOrder(orderId);
  if (!order) return;
  await sendToCustomer(
    order,
    "refund_update",
    `Refund update for order ${order.orderNumber}`,
    `Hi,\n\nYour refund of ${formatKES(refundAmountCents)} for order ${order.orderNumber} is now: ${status}.\n\nIf you have questions, contact our support team.`,
    { sms: `CHAP: Refund of ${formatKES(refundAmountCents)} for order ${order.orderNumber}: ${status}.` },
  );
}

export async function sendInstallmentPlanOpenedNotification(orderId: string): Promise<void> {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: { installmentPlan: { include: { installments: { orderBy: { sequence: "asc" } } } } },
  });
  if (!order?.installmentPlan) return;
  const plan = order.installmentPlan;
  const payUrl = `${siteUrl()}/checkout/pay/${order.orderNumber}`;
  const totalPayableCents = plan.depositCents + plan.financedCents;
  const interestLine =
    plan.interestCents > 0
      ? `Includes interest: ${formatKES(plan.interestCents)} (${plan.interestPct}% on the financed balance)\n`
      : "";
  const fmtDay = (d: Date) => d.toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" });
  const schedule = plan.installments
    .map((i) => `• ${i.label}: ${formatKES(i.amountCents)} — due ${fmtDay(i.dueAt)}`)
    .join("\n");
  await sendToCustomer(
    order,
    "installment_plan_opened",
    `Your Lipa Mdogo Mdogo plan for order ${order.orderNumber} — CHAP`,
    `Hi,\n\nGreat choice! Order ${order.orderNumber} (${formatKES(totalPayableCents)} total payable on your plan) is now on Lipa Mdogo Mdogo — pay small small.\n\nDeposit due today: ${formatKES(plan.depositCents)} (${plan.depositPct}%)\n${interestLine}Balance over ${plan.installmentCount} weekly payments: ${formatKES(plan.financedCents)} (about ${formatKES(plan.installmentCents)}/week).\n\nYour plan:\n${schedule}\n\nPay your deposit / next installment anytime: ${payUrl}\n\nYour items are reserved and will be packed and dispatched as soon as the plan is fully paid. Keep your phone reachable for M-Pesa prompts.\n\nTrack your order: ${siteUrl()}/track?order=${order.orderNumber}`,
    { sms: `CHAP: Order ${order.orderNumber} (${formatKES(totalPayableCents)}) is on Lipa Mdogo Mdogo. Pay ${formatKES(plan.depositCents)} deposit today: ${payUrl}` },
  );
}

export async function sendInstallmentPaidNotification(
  orderId: string,
  input: { label: string; amountCents: number; completed: boolean; nextAmountCents?: number | null; nextDueAt?: Date | null },
): Promise<void> {
  const order = await db.order.findUnique({ where: { id: orderId }, include: { installmentPlan: true } });
  if (!order?.installmentPlan) return;
  const plan = order.installmentPlan;
  const remaining = Math.max(0, plan.depositCents + plan.financedCents - plan.paidCents);
  const payUrl = `${siteUrl()}/checkout/pay/${order.orderNumber}`;
  const attachments = await documentAttachments(order.id, "receipt");
  const nextLine = input.completed
    ? "Your plan is now fully paid — we're preparing your order for dispatch!"
    : `Next payment: ${formatKES(input.nextAmountCents ?? 0)}${input.nextDueAt ? ` due ${input.nextDueAt.toLocaleDateString("en-KE", { day: "numeric", month: "short", year: "numeric" })}` : ""}. Remaining balance: ${formatKES(remaining)}. Pay anytime: ${payUrl}`;
  await sendToCustomer(
    order,
    input.completed ? "installment_plan_completed" : "installment_paid",
    input.completed
      ? `Lipa Mdogo Mdogo complete — order ${order.orderNumber} is fully paid`
      : `Payment received for order ${order.orderNumber} — ${input.label}`,
    `Hi,\n\nWe've received ${formatKES(input.amountCents)} for ${input.label} on order ${order.orderNumber}.\n\n${nextLine}\n\nYour updated PDF receipt is attached.\n\nThank you for shopping with CHAP!`,
    { sms: `CHAP: Received ${formatKES(input.amountCents)} for ${input.label} on order ${order.orderNumber}. ${input.completed ? "Fully paid — processing now!" : `Next: ${formatKES(input.nextAmountCents ?? 0)}. Pay: ${payUrl}`}`, attachments },
  );
}

export async function sendSubOrderDeliveredSupplierNotification(subOrderId: string): Promise<void> {
  const sub = await db.subOrder.findUnique({
    where: { id: subOrderId },
    include: { supplier: { select: { email: true, businessName: true } }, order: { select: { orderNumber: true } } },
  });
  if (!sub) return;
  await notify({
    channel: "EMAIL",
    to: sub.supplier.email,
    template: "supplier_delivered",
    orderId: sub.orderId,
    subject: `Sub-order delivered — ${sub.order.orderNumber}`,
    body: `Hello ${sub.supplier.businessName},\n\nSub-order for ${sub.order.orderNumber} is marked delivered. Your payable of ${formatKES(sub.payoutCents)} has been added to your settlement report.${BRAND_SIGNATURE}`,
  });
}

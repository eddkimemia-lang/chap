import "server-only";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { isStaff, getSessionUser } from "@/lib/auth";
import { hasOrderAccess, verifyOrderDocumentToken } from "@/lib/order-access";
import { siteUrl } from "@/lib/seo";
import { getSettings } from "@/lib/settings";
import {
  buildOrderDocumentPdf,
  orderDocumentFilename,
  resolveOrderDocumentSummary,
  type OrderDocumentOrder,
  type OrderDocumentType,
} from "./order-pdf";

const documentInclude = {
  items: { orderBy: { id: "asc" }, include: { variant: { select: { name: true } } } },
  payments: { orderBy: { initiatedAt: "desc" } },
  installmentPlan: { include: { installments: { orderBy: { sequence: "asc" } } } },
} satisfies Prisma.OrderInclude;

type OrderDocumentRow = Prisma.OrderGetPayload<{ include: typeof documentInclude }>;

function mapOrderDocument(row: OrderDocumentRow): OrderDocumentOrder {
  return {
    id: row.id,
    orderNumber: row.orderNumber,
    userId: row.userId,
    customerName: row.customerName,
    email: row.email,
    phone: row.phone,
    county: row.county,
    town: row.town,
    estate: row.estate,
    addressText: row.addressText,
    deliveryMethod: row.deliveryMethod,
    notes: row.notes,
    subtotalCents: row.subtotalCents,
    discountCents: row.discountCents,
    couponCode: row.couponCode,
    pointsRedeemedCents: row.pointsRedeemedCents,
    pointsRedeemed: row.pointsRedeemed,
    deliveryFeeCents: row.deliveryFeeCents,
    totalCents: row.totalCents,
    status: row.status,
    paymentStatus: row.paymentStatus,
    placedAt: row.placedAt,
    createdAt: row.createdAt,
    confirmedPaymentAt: row.confirmedPaymentAt,
    items: row.items.map((item) => ({
      id: item.id,
      name: item.name,
      sku: item.sku,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      totalCents: item.totalCents,
      variantName: item.variant?.name ?? null,
    })),
    payments: row.payments.map((payment) => ({
      provider: payment.provider,
      status: payment.status,
      amountCents: payment.amountCents,
      reference: payment.reference,
      initiatedAt: payment.initiatedAt,
      confirmedAt: payment.confirmedAt,
      resultDesc: payment.resultDesc,
    })),
    installmentPlan: row.installmentPlan
      ? {
          status: row.installmentPlan.status,
          termWeeks: row.installmentPlan.termWeeks,
          depositPct: row.installmentPlan.depositPct,
          depositCents: row.installmentPlan.depositCents,
          financedCents: row.installmentPlan.financedCents,
          interestPct: row.installmentPlan.interestPct,
          interestCents: row.installmentPlan.interestCents,
          installmentCount: row.installmentPlan.installmentCount,
          installmentCents: row.installmentPlan.installmentCents,
          paidCents: row.installmentPlan.paidCents,
          startedAt: row.installmentPlan.startedAt,
          completedAt: row.installmentPlan.completedAt,
          installments: row.installmentPlan.installments.map((inst) => ({
            sequence: inst.sequence,
            label: inst.label,
            amountCents: inst.amountCents,
            dueAt: inst.dueAt,
            status: inst.status,
          })),
        }
      : null,
  };
}

export async function loadOrderDocumentData(orderNumber: string): Promise<OrderDocumentOrder | null> {
  const row = await db.order.findUnique({
    where: { orderNumber: orderNumber.trim().toUpperCase() },
    include: documentInclude,
  });
  return row ? mapOrderDocument(row) : null;
}

export async function loadOrderDocumentDataById(orderId: string): Promise<OrderDocumentOrder | null> {
  const row = await db.order.findUnique({ where: { id: orderId }, include: documentInclude });
  return row ? mapOrderDocument(row) : null;
}

export type OrderDocumentAccessResult =
  | { ok: true; order: OrderDocumentOrder }
  | { ok: false; status: 404 | 403; error: string };

/** Authorise document download/email for staff, the order owner, guest cookie access, or a /track signed token. */
export async function getAuthorizedOrderForDocument(
  orderNumber: string,
  opts: { token?: string | null } = {},
): Promise<OrderDocumentAccessResult> {
  const order = await loadOrderDocumentData(orderNumber);
  if (!order) return { ok: false, status: 404, error: "Order not found" };

  const user = await getSessionUser();
  if (user && (isStaff(user.role) || (order.userId && order.userId === user.id))) {
    return { ok: true, order };
  }
  if (await hasOrderAccess(order.orderNumber, user?.id ?? null, order.userId ?? null)) {
    return { ok: true, order };
  }
  if (opts.token && verifyOrderDocumentToken(opts.token, order.orderNumber, order.email, order.phone)) {
    return { ok: true, order };
  }
  return { ok: false, status: 403, error: "You do not have access to this order's documents" };
}

export async function generateOrderDocumentForOrder(order: OrderDocumentOrder, type: OrderDocumentType) {
  const settings = await getSettings();
  const pdf = await buildOrderDocumentPdf({ order, settings, type, siteUrl: siteUrl() });
  const summary = resolveOrderDocumentSummary(order);
  return {
    pdf: Buffer.from(pdf),
    filename: orderDocumentFilename(order.orderNumber, type, summary.paidInFull),
    summary,
  };
}

/** Build a PDF attachment for transactional emails; never throws so emails still go out. */
export async function buildOrderDocumentAttachment(orderId: string, type: OrderDocumentType) {
  try {
    const order = await loadOrderDocumentDataById(orderId);
    if (!order) return null;
    const doc = await generateOrderDocumentForOrder(order, type);
    return { filename: doc.filename, content: doc.pdf, contentType: "application/pdf" };
  } catch (err) {
    console.error("[documents] attachment generation failed", err);
    return null;
  }
}

"use server";

import { headers } from "next/headers";
import { getClientIp } from "@/lib/auth";
import { notify } from "@/lib/notify";
import { rateLimit } from "@/lib/rate-limit";
import { siteUrl } from "@/lib/seo";
import { documentEmailContent } from "@/modules/documents/email";
import { generateOrderDocumentForOrder, getAuthorizedOrderForDocument } from "@/modules/documents/service";
import type { OrderDocumentType } from "@/modules/documents/order-pdf";

export type EmailOrderDocumentResult = { ok: boolean; message: string };

/** Email an invoice or receipt PDF to the address on the order. */
export async function emailOrderDocumentAction(
  orderNumber: string,
  type: OrderDocumentType,
  accessToken?: string | null,
): Promise<EmailOrderDocumentResult> {
  const docType: OrderDocumentType = type === "receipt" ? "receipt" : "invoice";
  const label = docType === "receipt" ? "Receipt" : "Invoice";

  const h = await headers();
  const ip = getClientIp(h);
  const limit = rateLimit(`order-document-email:${ip}`, 8, 10 * 60_000);
  if (!limit.ok) {
    return { ok: false, message: `Too many email requests. Try again in ${limit.retryAfterSec}s.` };
  }

  const auth = await getAuthorizedOrderForDocument(orderNumber, { token: accessToken ?? null });
  if (!auth.ok) {
    return { ok: false, message: auth.status === 404 ? "Order not found." : "You don't have access to this order's documents." };
  }

  try {
    const doc = await generateOrderDocumentForOrder(auth.order, docType);
    const content = documentEmailContent({
      order: auth.order,
      type: docType,
      summary: doc.summary,
      siteUrl: siteUrl(),
      filename: doc.filename,
    });
    const result = await notify({
      channel: "EMAIL",
      to: auth.order.email,
      subject: content.subject,
      body: content.text,
      html: content.html,
      attachments: [{ filename: doc.filename, content: doc.pdf, contentType: "application/pdf" }],
      template: `order_${docType}_email`,
      userId: auth.order.userId ?? null,
      orderId: auth.order.id,
    });
    if (!result.ok) {
      return { ok: false, message: `We couldn't send the ${docType}. Please try downloading the PDF instead.` };
    }
    if (result.provider === "console") {
      return {
        ok: false,
        message: `${label} is ready, but email delivery is not configured on this server yet (SMTP missing) — use Download PDF instead.`,
      };
    }
    return { ok: true, message: `${label} (${doc.summary.paidInFull ? "PAID" : "NOT PAID"}) sent to ${auth.order.email}.` };
  } catch (err) {
    console.error("[documents] email failed", err);
    return { ok: false, message: `We couldn't prepare the ${docType}. Please try again.` };
  }
}

import { formatKES } from "@/lib/money";
import type { OrderDocumentOrder, OrderDocumentSummary, OrderDocumentType } from "./order-pdf";

function esc(value: unknown): string {
  return String(value ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function docDate(value: Date | null): string {
  if (!value) return "-";
  return value.toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Nairobi",
  });
}

export function documentEmailContent(input: {
  order: OrderDocumentOrder;
  type: OrderDocumentType;
  summary: OrderDocumentSummary;
  siteUrl: string;
  filename: string;
}): { subject: string; text: string; html: string } {
  const { order, type, summary, filename } = input;
  const site = input.siteUrl.replace(/\/$/, "");
  const label = type === "invoice" ? "Invoice" : "Receipt";
  const paid = summary.paidInFull;
  const status = paid ? "PAID" : "NOT PAID";
  const subject = `Your CHAP ${label.toLowerCase()} for order ${order.orderNumber} — ${status}`;
  const name = order.customerName?.trim() || "there";
  const paymentLine = paid
    ? `Payment received in full${summary.mpesaTransactionCode ? ` · M-Pesa transaction code ${summary.mpesaTransactionCode}` : summary.reference ? ` (Ref ${summary.reference})` : ""}.`
    : `Balance due: ${formatKES(summary.balanceCents)}.${
        type === "invoice"
          ? ` Pay securely via M-Pesa STK Push at ${site}/checkout/pay/${order.orderNumber}.`
          : " This document is not valid as proof of payment until the balance is paid in full."
      }`;

  const text = [
    `Hello ${name},`,
    "",
    `Please find your CHAP ${label.toLowerCase()} for order ${order.orderNumber} attached as a PDF.`,
    "",
    `Status: ${status}`,
    `Order total: ${formatKES(order.totalCents)}`,
    ...(summary.planTotalCents !== null
      ? [
          `Lipa Mdogo Mdogo interest (${summary.interestPct}%): ${formatKES(summary.interestCents)}`,
          `Plan total payable: ${formatKES(summary.totalPayableCents)}`,
        ]
      : []),
    `Amount paid: ${formatKES(summary.paidCents)}`,
    `Balance due: ${formatKES(summary.balanceCents)}`,
    ...(summary.mpesaTransactionCode ? [`M-Pesa transaction code: ${summary.mpesaTransactionCode}`] : []),
    paymentLine,
    "",
    `Attachment: ${filename}`,
    `Track your order: ${site}/track?order=${encodeURIComponent(order.orderNumber)}`,
    "",
    "Thank you for shopping with CHAP.",
    "CHAP Kenya · Super Deals. Smart Shopping.",
    `Support: support@chap.co.ke · +254 729 396 174 · ${site.replace(/^https?:\/\//, "")}`,
  ].join("\n");

  const accent = paid ? "#057A55" : "#B91C1C";
  const badgeBg = paid ? "#ECFDF3" : "#FEF2F2";
  const badgeBorder = paid ? "#A7F3D0" : "#FECACA";

  const summaryRow = (labelText: string, value: string, opts: { strong?: boolean; color?: string } = {}) => `
    <tr>
      <td style="padding:7px 0;font-size:13px;color:#64748b;${opts.strong ? "font-weight:700;color:#1e293b;" : ""}">${esc(labelText)}</td>
      <td align="right" style="padding:7px 0;font-size:13px;font-weight:700;color:${opts.color ?? "#101828"};">${esc(value)}</td>
    </tr>`;

  const html = `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <meta name="color-scheme" content="light" />
  <title>${esc(subject)}</title>
</head>
<body style="margin:0;padding:0;background:#f1f5f9;font-family:Inter,-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Arial,sans-serif;color:#101828;">
  <div style="display:none;max-height:0;overflow:hidden;opacity:0;">Your ${esc(label.toLowerCase())} for order ${esc(order.orderNumber)} is attached — status: ${status}.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9;padding:24px 12px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
          <tr>
            <td style="background:#0a0f1c;padding:22px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <span style="display:inline-block;background:#ffffff;padding:7px 11px;border-radius:6px;">
                      <img src="${esc(site)}/logo/chaplogo.png" height="26" alt="CHAP" style="display:block;height:26px;width:auto;border:0;outline:none;text-decoration:none;" />
                    </span>
                  </td>
                  <td align="right" style="font-size:11px;font-weight:800;letter-spacing:1.4px;text-transform:uppercase;color:#8aa9ff;">Super Deals. Smart Shopping.</td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="padding:28px 28px 6px 28px;">
              <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                <tr>
                  <td>
                    <p style="margin:0 0 4px 0;font-size:12px;font-weight:800;letter-spacing:1.2px;text-transform:uppercase;color:#0044d0;">${esc(label)}</p>
                    <h1 style="margin:0;font-size:22px;line-height:1.3;font-weight:800;color:#101828;">Your CHAP ${esc(label.toLowerCase())} is attached</h1>
                  </td>
                  <td align="right" valign="top">
                    <span style="display:inline-block;padding:6px 12px;border-radius:999px;background:${badgeBg};border:1px solid ${badgeBorder};color:${accent};font-size:12px;font-weight:800;letter-spacing:0.6px;">${status}</span>
                  </td>
                </tr>
              </table>
              <p style="margin:12px 0 0 0;font-size:14px;line-height:1.65;color:#475569;">
                Hello ${esc(name)}, your ${esc(label.toLowerCase())} for order <strong style="color:#1e293b;">${esc(order.orderNumber)}</strong> is attached as a PDF (${esc(filename)}).
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding:18px 28px 8px 28px;">
              <div style="border:1px solid #e2e8f0;border-radius:10px;padding:16px 18px;background:#f8fafc;">
                <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
                  ${summaryRow("Order total", formatKES(order.totalCents))}
                  ${
                    summary.planTotalCents !== null
                      ? summaryRow(`Lipa Mdogo Mdogo interest (${summary.interestPct}%)`, `+ ${formatKES(summary.interestCents)}`) +
                        summaryRow("Plan total payable", formatKES(summary.totalPayableCents), { strong: true })
                      : ""
                  }
                  ${summaryRow("Amount paid", formatKES(summary.paidCents), { color: summary.paidCents > 0 ? "#057A55" : "#64748b" })}
                  ${
                    paid
                      ? summaryRow("Balance due", formatKES(0), { color: "#057A55" })
                      : summaryRow("Balance due", formatKES(summary.balanceCents), { color: "#B91C1C", strong: true })
                  }
                  ${summary.mpesaTransactionCode ? summaryRow("M-Pesa transaction code", summary.mpesaTransactionCode, { color: "#057A55", strong: true }) : ""}
                </table>
              </div>
              <div style="margin-top:14px;padding:13px 16px;border-radius:10px;background:${badgeBg};border:1px solid ${badgeBorder};color:#334155;font-size:13px;line-height:1.6;">
                <strong style="color:${accent};">${status}.</strong> ${esc(paymentLine)}
                ${summary.paidAt ? `<br /><span style="color:#64748b;">Payment date: ${esc(docDate(summary.paidAt))} · Method: ${esc(summary.methodLabel)}</span>` : ""}
              </div>
            </td>
          </tr>
          <tr>
            <td style="padding:8px 28px 26px 28px;">
              <p style="margin:0;font-size:13px;line-height:1.65;color:#475569;">
                The attached PDF uses CHAP's logo letterhead and includes the itemised order, totals, payment status and support details. Download or print it anytime from your order page.
              </p>
              <table role="presentation" cellpadding="0" cellspacing="0" style="margin:18px 0 0 0;">
                <tr>
                  <td style="border-radius:8px;background:#0044d0;">
                    <a href="${esc(site)}/track?order=${encodeURIComponent(order.orderNumber)}" style="display:inline-block;padding:12px 22px;font-size:14px;font-weight:800;color:#ffffff;text-decoration:none;border-radius:8px;">Track this order</a>
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:18px 28px;font-size:12px;line-height:1.6;color:#64748b;">
              <p style="margin:0 0 6px 0;"><strong style="color:#334155;">CHAP Kenya</strong> · Super Deals. Smart Shopping.</p>
              <p style="margin:0;">Need help? Email <a href="mailto:support@chap.co.ke" style="color:#0044d0;text-decoration:none;font-weight:600;">support@chap.co.ke</a> or call +254 729 396 174 · <a href="${esc(site)}" style="color:#0044d0;text-decoration:none;font-weight:600;">chap.co.ke</a></p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;

  return { subject, text, html };
}

import {
  PDFDocument,
  StandardFonts,
  degrees,
  rgb,
  type PDFFont,
  type PDFImage,
  type PDFPage,
  type RGB,
} from "pdf-lib";
import { formatKES } from "@/lib/money";
import { CHAP_LOGO_PNG_BASE64 } from "./logo-data";

export type OrderDocumentType = "invoice" | "receipt";

export type OrderDocumentItem = {
  id: string;
  name: string;
  sku: string;
  quantity: number;
  unitPriceCents: number;
  totalCents: number;
  variantName?: string | null;
};

export type OrderDocumentPayment = {
  provider: string;
  status: string;
  amountCents: number;
  reference?: string | null;
  initiatedAt: Date;
  confirmedAt?: Date | null;
  resultDesc?: string | null;
};

export type OrderDocumentInstallment = {
  sequence: number;
  label: string;
  amountCents: number;
  dueAt: Date;
  status: string;
};

export type OrderDocumentPlan = {
  status: string;
  termWeeks: number;
  depositPct: number;
  depositCents: number;
  financedCents: number;
  interestPct: number;
  interestCents: number;
  installmentCount: number;
  installmentCents: number;
  paidCents: number;
  startedAt: Date;
  completedAt?: Date | null;
  installments?: OrderDocumentInstallment[];
};

export type OrderDocumentOrder = {
  id: string;
  orderNumber: string;
  userId?: string | null;
  customerName: string | null;
  email: string;
  phone: string;
  county: string;
  town: string;
  estate?: string | null;
  addressText: string;
  deliveryMethod: string;
  notes?: string | null;
  subtotalCents: number;
  discountCents: number;
  couponCode: string | null;
  pointsRedeemedCents: number;
  pointsRedeemed?: number;
  deliveryFeeCents: number;
  totalCents: number;
  status: string;
  paymentStatus: string;
  placedAt: Date;
  createdAt?: Date;
  confirmedPaymentAt?: Date | null;
  items: OrderDocumentItem[];
  payments: OrderDocumentPayment[];
  installmentPlan: OrderDocumentPlan | null;
};

export type OrderDocumentSettings = {
  supportEmail: string;
  supportPhone: string;
  whatsappNumber: string;
};

export type OrderDocumentSummary = {
  /** True only when the order is fully paid. */
  paidInFull: boolean;
  statusLabel: "PAID" | "NOT PAID";
  orderTotalCents: number;
  planTotalCents: number | null;
  totalPayableCents: number;
  paidCents: number;
  balanceCents: number;
  interestCents: number;
  interestPct: number;
  methodLabel: string;
  reference: string | null;
  /** M-Pesa / Lipa Mdogo Mdogo receipt number from the latest successful payment. */
  mpesaTransactionCode: string | null;
  paidAt: Date | null;
  nextInstallment: OrderDocumentInstallment | null;
};

// ─── Brand palette (pdf-lib RGB uses 0..1) ───────────────────────────────────

const C = {
  brand: rgb(0 / 255, 68 / 255, 208 / 255),
  brandDark: rgb(0 / 255, 43 / 255, 136 / 255),
  brandSoft: rgb(238 / 255, 243 / 255, 255 / 255),
  sun: rgb(252 / 255, 20 / 255, 36 / 255),
  ink: rgb(16 / 255, 24 / 255, 40 / 255),
  inkDeep: rgb(10 / 255, 15 / 255, 28 / 255),
  inkSoft: rgb(51 / 255, 65 / 255, 85 / 255),
  muted: rgb(100 / 255, 116 / 255, 139 / 255),
  line: rgb(226 / 255, 232 / 255, 240 / 255),
  panel: rgb(248 / 255, 250 / 255, 252 / 255),
  white: rgb(1, 1, 1),
  green: rgb(5 / 255, 122 / 255, 85 / 255),
  greenSoft: rgb(236 / 255, 253 / 255, 243 / 255),
  greenLine: rgb(167 / 255, 243 / 255, 208 / 255),
  red: rgb(185 / 255, 28 / 255, 28 / 255),
  redSoft: rgb(254 / 255, 242 / 255, 242 / 255),
  redLine: rgb(254 / 255, 202 / 255, 202 / 255),
};

const PAGE_W = 595.28;
const PAGE_H = 841.89;
const MARGIN = 40;
const CONTENT_W = PAGE_W - MARGIN * 2;
const MAX_CONTENT_TOP = PAGE_H - 76;
const FOOTER_LINE_TOP = PAGE_H - 56;

const DELIVERY_LABEL: Record<string, string> = {
  DOORSTEP: "Doorstep delivery",
  COURIER: "Courier delivery",
  PICKUP: "Pickup point",
};

const PROVIDER_LABEL: Record<string, string> = {
  MPESA: "M-Pesa",
  COD: "Pay on delivery",
  MANUAL: "Bank / manual transfer",
  CARD: "Card",
  INSTALLMENT: "Lipa Mdogo Mdogo installment",
};

// ─── Pure helpers (also unit-tested) ─────────────────────────────────────────

const CHAR_MAP: Record<string, string> = {
  "\u2014": "-",
  "\u2013": "-",
  "\u2212": "-",
  "\u2018": "'",
  "\u2019": "'",
  "\u201A": ",",
  "\u201C": '"',
  "\u201D": '"',
  "\u2026": "...",
  "\u2022": "-",
  "\u00A0": " ",
  "\t": " ",
  "\n": " ",
  "\r": " ",
};

/** Normalise text to characters that Helvetica's WinAnsi encoding can draw. */
export function pdfSafe(input: unknown): string {
  const value = String(input ?? "");
  let out = "";
  for (const ch of value) {
    const mapped = CHAR_MAP[ch];
    if (mapped !== undefined) {
      out += mapped;
      continue;
    }
    const code = ch.codePointAt(0) ?? 0;
    if ((code >= 0x20 && code <= 0x7e) || (code >= 0xa0 && code <= 0xff)) out += ch;
    // Emoji, arrows, checkmarks and other unsupported glyphs are dropped.
  }
  return out.replace(/\s+/g, " ").trim();
}

function pdfKes(cents: number): string {
  return pdfSafe(formatKES(cents));
}

function pdfDate(value: Date | string | null | undefined): string {
  if (!value) return "-";
  const date = typeof value === "string" ? new Date(value) : value;
  if (Number.isNaN(date.getTime())) return "-";
  return date.toLocaleDateString("en-KE", {
    day: "numeric",
    month: "short",
    year: "numeric",
    timeZone: "Africa/Nairobi",
  });
}

function providerLabel(provider: string): string {
  return PROVIDER_LABEL[provider] ?? provider;
}

function deliveryLabel(method: string): string {
  return DELIVERY_LABEL[method] ?? "Delivery";
}

export function isOrderDocumentPaid(order: {
  paymentStatus: string;
  installmentPlan?: { status: string } | null;
}): boolean {
  return (
    ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.paymentStatus) ||
    order.installmentPlan?.status === "COMPLETED"
  );
}

export function resolveOrderDocumentSummary(order: OrderDocumentOrder): OrderDocumentSummary {
  const plan = order.installmentPlan;
  const paidInFull = isOrderDocumentPaid(order);
  const planTotalCents = plan ? plan.depositCents + plan.financedCents : null;
  const totalPayableCents = planTotalCents ?? order.totalCents;
  const paidPayments = order.payments
    .filter((p) => p.status === "PAID")
    .slice()
    .sort((a, b) => {
      const at = (a.confirmedAt ?? a.initiatedAt).getTime();
      const bt = (b.confirmedAt ?? b.initiatedAt).getTime();
      return bt - at;
    });
  const latestPaid = paidPayments[0] ?? null;
  const paidFromPayments = paidPayments.reduce((sum, p) => sum + Math.max(0, p.amountCents), 0);

  let paidCents: number;
  if (plan) paidCents = Math.min(totalPayableCents, Math.max(0, plan.paidCents));
  else if (paidInFull) paidCents = totalPayableCents;
  else paidCents = Math.min(totalPayableCents, paidFromPayments);

  const balanceCents = Math.max(0, totalPayableCents - paidCents);
  const paidAt =
    latestPaid?.confirmedAt ??
    latestPaid?.initiatedAt ??
    plan?.completedAt ??
    order.confirmedPaymentAt ??
    (paidInFull ? order.placedAt : null);

  const methodLabel = plan
    ? "Lipa Mdogo Mdogo (M-Pesa)"
    : latestPaid
      ? providerLabel(latestPaid.provider)
      : order.payments[0]
        ? providerLabel(order.payments[0].provider)
        : "M-Pesa / online checkout";

  const nextInstallment = plan?.installments?.find((i) => i.status === "PENDING") ?? null;

  // The M-Pesa receipt number (transaction code) from the most recent successful M-Pesa payment.
  const latestMpesaPayment =
    paidPayments.find(
      (p) => (p.provider === "MPESA" || p.provider === "INSTALLMENT") && !!p.reference?.trim(),
    ) ?? null;
  const mpesaTransactionCode = latestMpesaPayment?.reference?.trim() ?? null;

  return {
    paidInFull,
    statusLabel: paidInFull ? "PAID" : "NOT PAID",
    orderTotalCents: order.totalCents,
    planTotalCents,
    totalPayableCents,
    paidCents,
    balanceCents,
    interestCents: plan?.interestCents ?? 0,
    interestPct: plan?.interestPct ?? 0,
    methodLabel,
    reference: latestPaid?.reference ?? null,
    mpesaTransactionCode,
    paidAt,
    nextInstallment,
  };
}

export function orderDocumentNumber(type: OrderDocumentType, orderNumber: string): string {
  return `${type === "invoice" ? "INV" : "RCP"}-${orderNumber.toUpperCase()}`;
}

export function orderDocumentFilename(orderNumber: string, type: OrderDocumentType, paidInFull: boolean): string {
  const safeOrder = orderNumber.toUpperCase().replace(/[^A-Z0-9-]/g, "");
  return `CHAP-${type === "invoice" ? "Invoice" : "Receipt"}-${safeOrder}-${paidInFull ? "PAID" : "NOT-PAID"}.pdf`;
}

// ─── Drawing helpers ─────────────────────────────────────────────────────────

type Fonts = { regular: PDFFont; bold: PDFFont; italic: PDFFont; mono: PDFFont };
type Ctx = {
  doc: PDFDocument;
  fonts: Fonts;
  logo: PDFImage;
  pages: PDFPage[];
};

type TextOpts = {
  size?: number;
  font?: PDFFont;
  color?: RGB;
  align?: "left" | "center" | "right";
  opacity?: number;
};

function text(page: PDFPage, fonts: Fonts, value: string, x: number, baselineTop: number, opts: TextOpts = {}): number {
  const size = opts.size ?? 9;
  const font = opts.font ?? fonts.regular;
  const str = pdfSafe(value);
  if (!str) return 0;
  const width = font.widthOfTextAtSize(str, size);
  let drawX = x;
  if (opts.align === "right") drawX = x - width;
  else if (opts.align === "center") drawX = x - width / 2;
  page.drawText(str, {
    x: drawX,
    y: PAGE_H - baselineTop,
    size,
    font,
    color: opts.color ?? C.ink,
    ...(opts.opacity !== undefined ? { opacity: opts.opacity } : {}),
  });
  return width;
}

function rect(
  page: PDFPage,
  x: number,
  top: number,
  w: number,
  h: number,
  color: RGB,
  opts: { borderColor?: RGB; borderWidth?: number; opacity?: number } = {},
) {
  page.drawRectangle({
    x,
    y: PAGE_H - top - h,
    width: w,
    height: h,
    color,
    ...(opts.borderColor ? { borderColor: opts.borderColor, borderWidth: opts.borderWidth ?? 0.75 } : {}),
    ...(opts.opacity !== undefined ? { opacity: opts.opacity } : {}),
  });
}

function card(page: PDFPage, x: number, top: number, w: number, h: number, fill: RGB, border: RGB) {
  rect(page, x, top, w, h, fill, { borderColor: border, borderWidth: 0.75 });
}

function drawPill(page: PDFPage, x: number, top: number, w: number, h: number, fill: RGB) {
  const y = PAGE_H - top - h;
  const r = h / 2;
  page.drawRectangle({ x: x + r, y, width: Math.max(0, w - 2 * r), height: h, color: fill });
  page.drawCircle({ x: x + r, y: y + r, size: r, color: fill });
  page.drawCircle({ x: x + w - r, y: y + r, size: r, color: fill });
}

function fitText(value: string, font: PDFFont, size: number, maxWidth: number): string {
  const str = pdfSafe(value);
  if (!str || font.widthOfTextAtSize(str, size) <= maxWidth) return str;
  let out = str;
  while (out.length > 1 && font.widthOfTextAtSize(`${out}...`, size) > maxWidth) out = out.slice(0, -1);
  return `${out.trimEnd()}...`;
}

function wrapText(value: string, font: PDFFont, size: number, maxWidth: number, maxLines: number): string[] {
  const str = pdfSafe(value);
  if (!str) return [];
  const words = str.split(" ").filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const candidate = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(candidate, size) <= maxWidth) {
      current = candidate;
      continue;
    }
    if (current) lines.push(current);
    current = "";
    if (font.widthOfTextAtSize(word, size) > maxWidth) {
      let chunk = "";
      for (const ch of word) {
        if (chunk && font.widthOfTextAtSize(chunk + ch, size) > maxWidth) {
          lines.push(chunk);
          chunk = ch;
        } else {
          chunk += ch;
        }
      }
      current = chunk;
    } else {
      current = word;
    }
  }
  if (current) lines.push(current);
  if (lines.length <= maxLines) return lines;
  const clipped = lines.slice(0, maxLines);
  clipped[maxLines - 1] = fitText(lines.slice(maxLines - 1).join(" "), font, size, maxWidth);
  return clipped;
}

function drawWatermark(page: PDFPage, fonts: Fonts, label: "PAID" | "NOT PAID", color: RGB) {
  const size = label === "PAID" ? 100 : 78;
  const width = fonts.bold.widthOfTextAtSize(label, size);
  page.drawText(label, {
    x: (PAGE_W - width) / 2 - (label === "PAID" ? 28 : 34),
    y: label === "PAID" ? 315 : 295,
    size,
    font: fonts.bold,
    color,
    opacity: 0.055,
    rotate: degrees(28),
  });
}

function drawTopStrip(page: PDFPage) {
  rect(page, 0, 0, PAGE_W, 5, C.brand);
  rect(page, PAGE_W - 112, 0, 112, 5, C.sun);
}

function drawFirstPageHeader(
  ctx: Ctx,
  page: PDFPage,
  order: OrderDocumentOrder,
  type: OrderDocumentType,
  summary: OrderDocumentSummary,
  issuedAt: Date,
) {
  const { fonts } = ctx;
  drawTopStrip(page);

  const logoH = 42;
  const logoW = logoH * (ctx.logo.width / ctx.logo.height);
  page.drawImage(ctx.logo, { x: MARGIN, y: PAGE_H - 16 - logoH, width: logoW, height: logoH });

  const right = PAGE_W - MARGIN;
  text(page, fonts, "CHAP Kenya · chap.co.ke", right, 29, { size: 8.6, font: fonts.bold, color: C.ink, align: "right" });
  text(page, fonts, "support@chap.co.ke · +254 729 396 174", right, 41.5, { size: 8, color: C.inkSoft, align: "right" });
  text(page, fonts, "Nairobi, Kenya · Delivery across all 47 counties", right, 53.5, { size: 8, color: C.muted, align: "right" });

  rect(page, MARGIN, 70, CONTENT_W, 0.8, C.line);
  rect(page, MARGIN, 68.9, 64, 2.6, C.brand);
  rect(page, MARGIN + 64, 68.9, 26, 2.6, C.sun);

  const title = type === "invoice" ? "INVOICE" : "PAYMENT RECEIPT";
  text(page, fonts, title, MARGIN, 106, { size: 25, font: fonts.bold, color: C.ink });
  text(page, fonts, `Order ${order.orderNumber} · Issued ${pdfDate(issuedAt)}`, MARGIN, 123.5, { size: 8.5, color: C.muted });

  const statusText = summary.statusLabel;
  const statusWidth = fonts.bold.widthOfTextAtSize(statusText, 10);
  const pillW = statusWidth + 34;
  const pillH = 24;
  const pillTop = 82;
  const pillColor = summary.paidInFull ? C.green : C.red;
  drawPill(page, right - pillW, pillTop, pillW, pillH, pillColor);
  text(page, fonts, statusText, right - pillW / 2, pillTop + 16, {
    size: 10,
    font: fonts.bold,
    color: C.white,
    align: "center",
  });
  text(
    page,
    fonts,
    summary.paidInFull ? `Paid ${pdfDate(summary.paidAt)}` : `Balance due ${pdfKes(summary.balanceCents)}`,
    right,
    123.5,
    { size: 8.5, font: fonts.bold, color: summary.paidInFull ? C.green : C.red, align: "right" },
  );
}

function drawInfoCards(
  ctx: Ctx,
  page: PDFPage,
  order: OrderDocumentOrder,
  type: OrderDocumentType,
  summary: OrderDocumentSummary,
  issuedAt: Date,
): number {
  const { fonts } = ctx;
  const top = 146;
  const hasMpesaCode = !!summary.mpesaTransactionCode;
  const h = 122 + (hasMpesaCode ? 16 : 0);
  const rightW = 216;
  const leftW = CONTENT_W - rightW - 14;

  // Bill-to card
  card(page, MARGIN, top, leftW, h, C.white, C.line);
  rect(page, MARGIN, top, 3, h, C.brand);
  text(page, fonts, "BILL TO", MARGIN + 14, top + 17, { size: 7.2, font: fonts.bold, color: C.brand });
  const customer = order.customerName?.trim() || "CHAP customer";
  text(page, fonts, fitText(customer, fonts.bold, 11, leftW - 28), MARGIN + 14, top + 38, { size: 11, font: fonts.bold, color: C.ink });
  text(page, fonts, fitText(order.email, fonts.regular, 8.2, leftW - 28), MARGIN + 14, top + 53, { size: 8.2, color: C.inkSoft });
  text(page, fonts, fitText(order.phone, fonts.regular, 8.2, leftW - 28), MARGIN + 14, top + 66, { size: 8.2, color: C.inkSoft });

  const addressLines = wrapText(order.addressText, fonts.regular, 8, leftW - 28, 2);
  addressLines.forEach((line, i) => {
    text(page, fonts, line, MARGIN + 14, top + 81 + i * 11, { size: 8, color: C.inkSoft });
  });
  const cityLine = fitText(`${order.town}, ${order.county} · ${deliveryLabel(order.deliveryMethod)}`, fonts.regular, 7.5, leftW - 28);
  text(page, fonts, cityLine, MARGIN + 14, Math.min(top + 81 + addressLines.length * 11, top + h - 10), {
    size: 7.5,
    color: C.muted,
  });

  // Document details card
  const rx = MARGIN + leftW + 14;
  card(page, rx, top, rightW, h, C.panel, C.line);
  text(page, fonts, "DOCUMENT DETAILS", rx + 12, top + 17, { size: 7.2, font: fonts.bold, color: C.brand });
  const rows: [string, string, RGB?][] = [
    ["Document no.", orderDocumentNumber(type, order.orderNumber)],
    ["Order no.", order.orderNumber],
    ["Issue date", pdfDate(issuedAt)],
    ["Status", summary.statusLabel, summary.paidInFull ? C.green : C.red],
    ["Payment method", summary.methodLabel],
    ...(hasMpesaCode
      ? ([["M-Pesa transaction code", summary.mpesaTransactionCode!, C.green]] as [string, string, RGB?][])
      : []),
    [summary.paidInFull ? "Paid on" : "Payment due", summary.paidInFull ? pdfDate(summary.paidAt) : pdfKes(summary.balanceCents)],
  ];
  const valueMaxW = rightW - 98;
  rows.forEach((row, i) => {
    const base = top + 37 + i * 15;
    text(page, fonts, row[0], rx + 12, base, { size: 7.5, color: C.muted });
    text(page, fonts, fitText(row[1], fonts.bold, 7.8, valueMaxW), rx + rightW - 12, base, {
      size: 7.8,
      font: fonts.bold,
      color: row[2] ?? C.ink,
      align: "right",
    });
  });
  return top + h;
}

const COL = {
  index: MARGIN + 10,
  desc: MARGIN + 30,
  descMaxW: 244,
  qtyRight: MARGIN + 326,
  unitRight: MARGIN + 424,
  amountRight: MARGIN + CONTENT_W - 10,
};

function drawTableHeader(ctx: Ctx, page: PDFPage, top: number): number {
  const { fonts } = ctx;
  rect(page, MARGIN, top, CONTENT_W, 26, C.inkDeep);
  rect(page, MARGIN, top, CONTENT_W, 2, C.brand);
  const base = top + 17;
  text(page, fonts, "#", COL.index, base, { size: 7.1, font: fonts.bold, color: C.white });
  text(page, fonts, "DESCRIPTION", COL.desc, base, { size: 7.1, font: fonts.bold, color: C.white });
  text(page, fonts, "QTY", COL.qtyRight, base, { size: 7.1, font: fonts.bold, color: C.white, align: "right" });
  text(page, fonts, "UNIT PRICE", COL.unitRight, base, { size: 7.1, font: fonts.bold, color: C.white, align: "right" });
  text(page, fonts, "AMOUNT", COL.amountRight, base, { size: 7.1, font: fonts.bold, color: C.white, align: "right" });
  return top + 26;
}

function drawContinuationHeader(
  ctx: Ctx,
  page: PDFPage,
  order: OrderDocumentOrder,
  type: OrderDocumentType,
  summary: OrderDocumentSummary,
): number {
  const { fonts } = ctx;
  drawTopStrip(page);
  const logoH = 25;
  const logoW = logoH * (ctx.logo.width / ctx.logo.height);
  page.drawImage(ctx.logo, { x: MARGIN, y: PAGE_H - 15 - logoH, width: logoW, height: logoH });
  const right = PAGE_W - MARGIN;
  const title = type === "invoice" ? "INVOICE" : "PAYMENT RECEIPT";
  text(page, fonts, `${title} · ${orderDocumentNumber(type, order.orderNumber)}`, right, 27, {
    size: 8.5,
    font: fonts.bold,
    color: C.ink,
    align: "right",
  });
  text(page, fonts, `Order ${order.orderNumber} · ${summary.statusLabel}`, right, 39, {
    size: 8,
    font: fonts.bold,
    color: summary.paidInFull ? C.green : C.red,
    align: "right",
  });
  rect(page, MARGIN, 50, CONTENT_W, 0.8, C.line);
  rect(page, MARGIN, 48.9, 46, 2.2, C.brand);
  return 64;
}

function addContinuationPage(
  ctx: Ctx,
  order: OrderDocumentOrder,
  type: OrderDocumentType,
  summary: OrderDocumentSummary,
): { page: PDFPage; top: number } {
  const page = ctx.doc.addPage([PAGE_W, PAGE_H]);
  ctx.pages.push(page);
  drawWatermark(page, ctx.fonts, summary.statusLabel, summary.paidInFull ? C.green : C.red);
  const top = drawContinuationHeader(ctx, page, order, type, summary);
  return { page, top };
}

function drawTotalsColumn(
  ctx: Ctx,
  page: PDFPage,
  order: OrderDocumentOrder,
  summary: OrderDocumentSummary,
  top: number,
): number {
  const { fonts } = ctx;
  const width = 236;
  const x = MARGIN + CONTENT_W - width;
  const right = x + width;
  const labelCol = width - 92;

  type Row = { label: string; value: string; bold?: boolean; color?: RGB; valueColor?: RGB; rule?: boolean };
  const rows: Row[] = [
    { label: "Subtotal", value: pdfKes(order.subtotalCents), color: C.inkSoft },
  ];
  if (order.discountCents > 0) {
    rows.push({
      label: `Coupon${order.couponCode ? ` (${order.couponCode})` : ""}`,
      value: `- ${pdfKes(order.discountCents)}`,
      color: C.green,
      valueColor: C.green,
    });
  }
  if (order.pointsRedeemedCents > 0) {
    rows.push({
      label: `Loyalty points${order.pointsRedeemed ? ` (${order.pointsRedeemed.toLocaleString("en-KE")})` : ""}`,
      value: `- ${pdfKes(order.pointsRedeemedCents)}`,
      color: C.green,
      valueColor: C.green,
    });
  }
  rows.push({
    label: deliveryLabel(order.deliveryMethod),
    value: order.deliveryFeeCents === 0 ? "FREE" : pdfKes(order.deliveryFeeCents),
    color: C.inkSoft,
    valueColor: order.deliveryFeeCents === 0 ? C.green : C.ink,
  });
  rows.push({
    label: "Order total",
    value: pdfKes(order.totalCents),
    bold: true,
    color: C.ink,
    rule: true,
  });

  if (summary.planTotalCents !== null) {
    rows.push({
      label: `Lipa interest (${summary.interestPct}%)`,
      value: `+ ${pdfKes(summary.interestCents)}`,
      color: C.inkSoft,
    });
    rows.push({
      label: "Plan total",
      value: pdfKes(summary.totalPayableCents),
      bold: true,
      color: C.ink,
      rule: true,
    });
  }
  rows.push({
    label: "Amount paid",
    value: pdfKes(summary.paidCents),
    color: summary.paidCents > 0 ? C.green : C.muted,
    valueColor: summary.paidCents > 0 ? C.green : C.muted,
  });

  let cursor = top;
  for (let i = 0; i < rows.length; i++) {
    const row = rows[i];
    if (row.rule) {
      // Leave clear air below the previous row's descenders before drawing the divider.
      cursor += 4;
      rect(page, x, cursor, width, 0.7, C.line);
      cursor += 8;
    } else if (i > 0) {
      cursor += 4;
    }
    const baseline = cursor + 12;
    text(page, fonts, fitText(row.label, row.bold ? fonts.bold : fonts.regular, 8.3, labelCol), x, baseline, {
      size: 8.3,
      font: row.bold ? fonts.bold : fonts.regular,
      color: row.color ?? C.inkSoft,
    });
    text(page, fonts, row.value, right, baseline, {
      size: 8.3,
      font: row.bold ? fonts.bold : fonts.regular,
      color: row.valueColor ?? C.ink,
      align: "right",
    });
    cursor = baseline + 2;
  }

  cursor += 7;
  const barH = 31;
  const hasBalance = summary.balanceCents > 0;
  const barColor = hasBalance ? C.red : C.green;
  rect(page, x, cursor, width, barH, barColor);
  const barLabel = hasBalance ? "BALANCE DUE" : "PAID IN FULL";
  const barValue = hasBalance ? pdfKes(summary.balanceCents) : pdfKes(summary.paidCents);
  text(page, fonts, barLabel, x + 11, cursor + 19.5, { size: 7.6, font: fonts.bold, color: C.white });
  text(page, fonts, barValue, right - 11, cursor + 20, { size: 11.5, font: fonts.bold, color: C.white, align: "right" });
  return cursor + barH;
}

function drawStatusBox(
  ctx: Ctx,
  page: PDFPage,
  order: OrderDocumentOrder,
  type: OrderDocumentType,
  summary: OrderDocumentSummary,
  top: number,
  siteBase: string,
): number {
  const { fonts } = ctx;
  const width = 248;
  const x = MARGIN;
  const innerW = width - 28;
  const paid = summary.paidInFull;
  const color = paid ? C.green : C.red;
  const bg = paid ? C.greenSoft : C.redSoft;
  const border = paid ? C.greenLine : C.redLine;

  const details: string[] = [];
  if (paid) {
    details.push(
      type === "receipt"
        ? "Payment received in full. Thank you for shopping with CHAP!"
        : "This order has been paid in full. Thank you for shopping with CHAP!",
    );
    if (summary.paidAt || summary.methodLabel) {
      const refSuffix =
        !summary.mpesaTransactionCode && summary.reference ? ` · Ref ${summary.reference}` : "";
      details.push(`Paid ${pdfDate(summary.paidAt)} via ${summary.methodLabel}${refSuffix}.`);
    }
    if (order.paymentStatus === "PARTIALLY_REFUNDED") details.push("Note: this order was partially refunded.");
    if (order.paymentStatus === "REFUNDED") details.push("Note: this order was refunded.");
  } else {
    details.push(`Balance due: ${pdfKes(summary.balanceCents)}.`);
    if (summary.paidCents > 0) details.push(`Received so far: ${pdfKes(summary.paidCents)}.`);
    if (order.installmentPlan) {
      const plan = order.installmentPlan;
      details.push(`Lipa Mdogo Mdogo: ${plan.termWeeks} weeks, ${summary.interestPct}% interest on the financed balance.`);
      if (summary.nextInstallment) {
        details.push(
          `Next: ${summary.nextInstallment.label} - ${pdfKes(summary.nextInstallment.amountCents)} due ${pdfDate(summary.nextInstallment.dueAt)}.`,
        );
      }
    }
    if (type === "invoice") {
      details.push(`Pay securely via M-Pesa STK Push: ${siteBase}/checkout/pay/${order.orderNumber}`);
    } else {
      details.push("Payment has not been confirmed yet. This receipt is not valid as proof of payment until the balance is paid in full.");
    }
  }

  const detailLines = details.flatMap((d) => wrapText(d, fonts.regular, 8, innerW, 3));
  const plan = order.installmentPlan;
  const showProgress = !!plan;
  const showCode = !!summary.mpesaTransactionCode;
  const progressPct =
    plan && summary.totalPayableCents > 0 ? Math.min(100, Math.round((summary.paidCents / summary.totalPayableCents) * 100)) : 0;
  const baseTop = top + 54 + detailLines.length * 11.5;
  const codeTop = baseTop + 4;
  const codeH = 30;
  const barTop = showCode ? codeTop + codeH + 9 : baseTop + 5;
  const boxH = 54 + detailLines.length * 11.5 + (showCode ? 38 : 0) + (showProgress ? 21 : 0) + 10;

  card(page, x, top, width, boxH, bg, border);
  rect(page, x, top, 4, boxH, color);
  text(page, fonts, "PAYMENT STATUS", x + 14, top + 17, { size: 7.2, font: fonts.bold, color });
  text(page, fonts, summary.statusLabel, x + 14, top + 38, { size: 15, font: fonts.bold, color });

  detailLines.forEach((line, i) => {
    const isUrl = /checkout\/pay\//.test(line);
    text(page, fonts, line, x + 14, top + 54 + i * 11.5, {
      size: 8,
      color: isUrl ? C.brandDark : C.inkSoft,
    });
  });

  if (showCode) {
    card(page, x + 14, codeTop, innerW, codeH, C.white, border);
    text(
      page,
      fonts,
      paid ? "M-PESA TRANSACTION CODE" : "LATEST M-PESA TRANSACTION CODE",
      x + 22,
      codeTop + 11,
      { size: 6.5, font: fonts.bold, color: C.muted },
    );
    text(page, fonts, summary.mpesaTransactionCode!, x + 22, codeTop + 24, {
      size: 11.5,
      font: fonts.mono,
      color: C.ink,
    });
  }

  if (showProgress) {
    rect(page, x + 14, barTop, innerW, 5, C.white, { borderColor: border, borderWidth: 0.5 });
    const fillW = Math.max(0, (innerW * progressPct) / 100);
    if (fillW > 0) rect(page, x + 14, barTop, fillW, 5, color);
    text(page, fonts, `${progressPct}% paid`, x + width - 14, barTop + 14, {
      size: 7.1,
      font: fonts.bold,
      color,
      align: "right",
    });
  }
  return top + boxH;
}

function drawFooters(
  ctx: Ctx,
  pages: PDFPage[],
  settings: OrderDocumentSettings,
  siteBase: string,
  generatedAt: Date,
) {
  const { fonts } = ctx;
  const siteLabel = siteBase.replace(/^https?:\/\//, "");
  pages.forEach((page, index) => {
    rect(page, MARGIN, FOOTER_LINE_TOP, CONTENT_W, 0.7, C.line);
    rect(page, MARGIN, FOOTER_LINE_TOP - 1, 34, 2.2, C.brand);
    rect(page, MARGIN + 34, FOOTER_LINE_TOP - 1, 12, 2.2, C.sun);
    text(page, fonts, "CHAP Kenya · Super Deals. Smart Shopping.", MARGIN, PAGE_H - 37, {
      size: 7.4,
      font: fonts.bold,
      color: C.inkSoft,
    });
    text(
      page,
      fonts,
      `${settings.supportEmail} · ${settings.supportPhone} · ${siteLabel}`,
      MARGIN,
      PAGE_H - 24,
      { size: 7.1, color: C.muted },
    );
    text(page, fonts, `Page ${index + 1} of ${pages.length}`, PAGE_W - MARGIN, PAGE_H - 37, {
      size: 7.4,
      font: fonts.bold,
      color: C.muted,
      align: "right",
    });
    text(page, fonts, `Generated ${pdfDate(generatedAt)} · Computer-generated document`, PAGE_W - MARGIN, PAGE_H - 24, {
      size: 7.1,
      color: C.muted,
      align: "right",
    });
  });
}

// ─── Main generator ──────────────────────────────────────────────────────────

export async function buildOrderDocumentPdf(input: {
  order: OrderDocumentOrder;
  settings: OrderDocumentSettings;
  type: OrderDocumentType;
  siteUrl?: string;
  generatedAt?: Date;
}): Promise<Uint8Array> {
  const { order, settings, type } = input;
  const generatedAt = input.generatedAt ?? new Date();
  const siteBase = (input.siteUrl || "https://chap.co.ke").replace(/\/$/, "");
  const summary = resolveOrderDocumentSummary(order);

  const doc = await PDFDocument.create();
  const fonts: Fonts = {
    regular: await doc.embedFont(StandardFonts.Helvetica),
    bold: await doc.embedFont(StandardFonts.HelveticaBold),
    italic: await doc.embedFont(StandardFonts.HelveticaOblique),
    mono: await doc.embedFont(StandardFonts.CourierBold),
  };
  const logo = await doc.embedPng(Buffer.from(CHAP_LOGO_PNG_BASE64, "base64"));
  const ctx: Ctx = { doc, fonts, logo, pages: [] };

  const docNumber = orderDocumentNumber(type, order.orderNumber);
  doc.setTitle(`${type === "invoice" ? "Invoice" : "Payment Receipt"} ${docNumber}`);
  doc.setAuthor("CHAP Kenya");
  doc.setSubject(`Order ${order.orderNumber} — ${summary.statusLabel}`);
  doc.setCreator("CHAP Kenya — chap.co.ke");
  doc.setProducer("CHAP");
  doc.setKeywords([order.orderNumber, docNumber, summary.statusLabel, "CHAP", "Kenya"]);
  doc.setCreationDate(generatedAt);
  doc.setModificationDate(generatedAt);

  const firstPage = doc.addPage([PAGE_W, PAGE_H]);
  ctx.pages.push(firstPage);
  drawWatermark(firstPage, fonts, summary.statusLabel, summary.paidInFull ? C.green : C.red);
  drawFirstPageHeader(ctx, firstPage, order, type, summary, generatedAt);
  const infoBottom = drawInfoCards(ctx, firstPage, order, type, summary, generatedAt);

  let page = firstPage;
  let rowTop = drawTableHeader(ctx, firstPage, infoBottom + 18);

  for (let index = 0; index < order.items.length; index++) {
    const item = order.items[index];
    const nameLines = wrapText(item.name, fonts.bold, 8.6, COL.descMaxW, 2);
    if (nameLines.length === 0) nameLines.push("Item");
    const rowH = 34 + (nameLines.length - 1) * 10.5;

    if (rowTop + rowH > MAX_CONTENT_TOP) {
      const next = addContinuationPage(ctx, order, type, summary);
      page = next.page;
      rowTop = drawTableHeader(ctx, page, next.top);
    }

    if (index % 2 === 1) rect(page, MARGIN, rowTop, CONTENT_W, rowH, C.panel);
    rect(page, MARGIN, rowTop + rowH - 0.6, CONTENT_W, 0.6, C.line);

    text(page, fonts, String(index + 1).padStart(2, "0"), COL.index, rowTop + 15, {
      size: 8,
      font: fonts.bold,
      color: C.muted,
    });
    nameLines.forEach((line, i) => {
      text(page, fonts, line, COL.desc, rowTop + 15 + i * 10.5, {
        size: 8.6,
        font: fonts.bold,
        color: C.ink,
      });
    });
    const meta = fitText(
      `SKU ${item.sku}${item.variantName ? ` · ${item.variantName}` : ""}`,
      fonts.regular,
      7.2,
      COL.descMaxW,
    );
    text(page, fonts, meta, COL.desc, rowTop + 26 + (nameLines.length - 1) * 10.5, {
      size: 7.2,
      color: C.muted,
    });
    text(page, fonts, String(item.quantity), COL.qtyRight, rowTop + 15, {
      size: 8.6,
      font: fonts.bold,
      color: C.inkSoft,
      align: "right",
    });
    text(page, fonts, pdfKes(item.unitPriceCents), COL.unitRight, rowTop + 15, {
      size: 8.4,
      color: C.inkSoft,
      align: "right",
    });
    text(page, fonts, pdfKes(item.totalCents), COL.amountRight, rowTop + 15, {
      size: 8.6,
      font: fonts.bold,
      color: C.ink,
      align: "right",
    });
    rowTop += rowH;
  }

  // Summary, payment status and balance
  let summaryTop = rowTop + 18;
  if (summaryTop + 270 > MAX_CONTENT_TOP) {
    const next = addContinuationPage(ctx, order, type, summary);
    page = next.page;
    summaryTop = next.top + 16;
  }
  const totalsBottom = drawTotalsColumn(ctx, page, order, summary, summaryTop);
  const statusBottom = drawStatusBox(ctx, page, order, type, summary, summaryTop, siteBase);
  const contentBottom = Math.max(totalsBottom, statusBottom);

  // Closing note when there is room above the footer.
  if (contentBottom + 38 <= MAX_CONTENT_TOP) {
    const center = PAGE_W / 2;
    text(page, fonts, "Thank you for shopping with CHAP.", center, contentBottom + 22, {
      size: 10,
      font: fonts.bold,
      color: C.brandDark,
      align: "center",
    });
    text(
      page,
      fonts,
      `Questions about this document? ${settings.supportEmail} · ${settings.supportPhone} · ${siteBase.replace(/^https?:\/\//, "")}`,
      center,
      contentBottom + 35,
      { size: 7.6, color: C.muted, align: "center" },
    );
  }

  drawFooters(ctx, ctx.pages, settings, siteBase, generatedAt);
  return doc.save();
}

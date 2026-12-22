import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import {
  isOrderDocumentPaid,
  orderDocumentFilename,
  orderDocumentNumber,
  pdfSafe,
  resolveOrderDocumentSummary,
  type OrderDocumentOrder,
} from "@/modules/documents/order-pdf";
import { buildOrderDocumentPdf } from "@/modules/documents/order-pdf";
import { documentEmailContent } from "@/modules/documents/email";

function sampleOrder(overrides: Partial<OrderDocumentOrder> = {}): OrderDocumentOrder {
  return {
    id: "order_1",
    orderNumber: "CHP-261222-ABC123",
    userId: "user_1",
    customerName: "Jane Wanjiku",
    email: "jane@example.com",
    phone: "0712345678",
    county: "Nairobi",
    town: "Kilimani",
    estate: "Rose Avenue",
    addressText: "Sunset Apartments, Block B, House 4, near Yaya Centre",
    deliveryMethod: "DOORSTEP",
    subtotalCents: 2_899_900,
    discountCents: 0,
    couponCode: null,
    pointsRedeemedCents: 0,
    deliveryFeeCents: 0,
    totalCents: 2_899_900,
    status: "ORDER_RECEIVED",
    paymentStatus: "AWAITING_CONFIRMATION",
    placedAt: new Date("2026-12-22T10:00:00Z"),
    confirmedPaymentAt: null,
    items: [
      {
        id: "item_1",
        name: "Samsung Galaxy A55 5G 256GB — Awesome Iceblue",
        sku: "SAM-A55-256",
        quantity: 1,
        unitPriceCents: 2_899_900,
        totalCents: 2_899_900,
        variantName: "256GB / 8GB RAM",
      },
    ],
    payments: [],
    installmentPlan: null,
    ...overrides,
  };
}

const settings = { supportEmail: "support@chap.co.ke", supportPhone: "+254 729 396 174", whatsappNumber: "254729396174" };

describe("order document helpers", () => {
  it("resolves PAID / NOT PAID status and balances for plain and Lipa Mdogo Mdogo orders", () => {
    const unpaid = resolveOrderDocumentSummary(sampleOrder());
    expect(unpaid.paidInFull).toBe(false);
    expect(unpaid.statusLabel).toBe("NOT PAID");
    expect(unpaid.balanceCents).toBe(2_899_900);
    expect(unpaid.mpesaTransactionCode).toBeNull();

    const paid = resolveOrderDocumentSummary(
      sampleOrder({
        paymentStatus: "PAID",
        confirmedPaymentAt: new Date("2026-12-22T10:05:00Z"),
        payments: [
          {
            provider: "MPESA",
            status: "PAID",
            amountCents: 2_899_900,
            reference: "SJK1AB2CD3",
            initiatedAt: new Date("2026-12-22T10:04:00Z"),
            confirmedAt: new Date("2026-12-22T10:05:00Z"),
          },
        ],
      }),
    );
    expect(paid.paidInFull).toBe(true);
    expect(paid.statusLabel).toBe("PAID");
    expect(paid.paidCents).toBe(2_899_900);
    expect(paid.balanceCents).toBe(0);
    expect(paid.reference).toBe("SJK1AB2CD3");
    expect(paid.mpesaTransactionCode).toBe("SJK1AB2CD3");
    expect(paid.methodLabel).toBe("M-Pesa");

    const plan = sampleOrder({
      paymentStatus: "PARTIALLY_PAID",
      installmentPlan: {
        status: "ACTIVE",
        termWeeks: 8,
        depositPct: 30,
        depositCents: 870_000,
        financedCents: 2_232_900,
        interestPct: 10,
        interestCents: 203_000,
        installmentCount: 8,
        installmentCents: 279_200,
        paidCents: 870_000,
        startedAt: new Date("2026-12-22T10:00:00Z"),
        completedAt: null,
        installments: [
          { sequence: 0, label: "Deposit (pay today)", amountCents: 870_000, dueAt: new Date("2026-12-22T10:00:00Z"), status: "PAID" },
          { sequence: 1, label: "Week 1 of 8", amountCents: 279_200, dueAt: new Date("2026-12-29T10:00:00Z"), status: "PENDING" },
        ],
      },
    });
    const planSummary = resolveOrderDocumentSummary(plan);
    expect(planSummary.paidInFull).toBe(false);
    expect(planSummary.statusLabel).toBe("NOT PAID");
    expect(planSummary.totalPayableCents).toBe(3_102_900);
    expect(planSummary.paidCents).toBe(870_000);
    expect(planSummary.balanceCents).toBe(2_232_900);
    expect(planSummary.nextInstallment?.label).toBe("Week 1 of 8");
    expect(isOrderDocumentPaid({ paymentStatus: "PARTIALLY_PAID", installmentPlan: { status: "COMPLETED" } })).toBe(true);
  });

  it("builds document numbers, filenames and safe text", () => {
    expect(orderDocumentNumber("invoice", "chp-261222-abc123")).toBe("INV-CHP-261222-ABC123");
    expect(orderDocumentNumber("receipt", "CHP-261222-ABC123")).toBe("RCP-CHP-261222-ABC123");
    expect(orderDocumentFilename("CHP-261222-ABC123", "invoice", false)).toBe("CHAP-Invoice-CHP-261222-ABC123-NOT-PAID.pdf");
    expect(orderDocumentFilename("CHP-261222-ABC123", "receipt", true)).toBe("CHAP-Receipt-CHP-261222-ABC123-PAID.pdf");
    expect(pdfSafe("CHAP — “Super” Deals ✅ · KES 1,000")).toBe('CHAP - "Super" Deals · KES 1,000');
  });
});

describe("order document PDF", () => {
  it("generates a branded multi-item invoice marked NOT PAID", async () => {
    const order = sampleOrder({
      items: [
        ...sampleOrder().items,
        {
          id: "item_2",
          name: "Anker PowerCore 20,000mAh Power Bank with a very long product name that should wrap nicely across lines",
          sku: "ANK-PB-20K",
          quantity: 2,
          unitPriceCents: 349_900,
          totalCents: 699_800,
        },
      ],
      subtotalCents: 3_599_700,
      deliveryFeeCents: 25_000,
      totalCents: 3_624_700,
      discountCents: 50_000,
      couponCode: "WELCOME10",
    });
    const bytes = await buildOrderDocumentPdf({ order, settings, type: "invoice", siteUrl: "https://chap-3ckk.vercel.app", generatedAt: new Date("2026-12-22T12:00:00Z") });
    expect(Buffer.from(bytes).subarray(0, 5).toString()).toBe("%PDF-");
    const doc = await PDFDocument.load(bytes);
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(1);
    expect(doc.getTitle()).toContain("INV-CHP-261222-ABC123");
    expect(doc.getSubject()).toBe("Order CHP-261222-ABC123 — NOT PAID");
    expect(doc.getCreator()).toContain("CHAP Kenya");
    expect(Buffer.from(bytes).subarray(0, 5).toString()).toBe("%PDF-");
    expect(bytes.byteLength).toBeGreaterThan(150_000); // includes the embedded logo letterhead
  });

  it("generates a PAID receipt with payment details and paginates long orders", async () => {
    const manyItems = Array.from({ length: 34 }, (_, i) => ({
      id: `item_${i}`,
      name: `Test product ${i + 1} with a descriptive name for wrapping`,
      sku: `SKU-${i + 1}`,
      quantity: 1,
      unitPriceCents: 150_000,
      totalCents: 150_000,
    }));
    const order = sampleOrder({
      items: manyItems,
      subtotalCents: 5_100_000,
      deliveryFeeCents: 0,
      totalCents: 5_100_000,
      paymentStatus: "PAID",
      confirmedPaymentAt: new Date("2026-12-22T11:30:00Z"),
      payments: [
        {
          provider: "MPESA",
          status: "PAID",
          amountCents: 5_100_000,
          reference: "SJK9ZY8XY7",
          initiatedAt: new Date("2026-12-22T11:29:00Z"),
          confirmedAt: new Date("2026-12-22T11:30:00Z"),
        },
      ],
    });
    const bytes = await buildOrderDocumentPdf({ order, settings, type: "receipt", siteUrl: "https://chap-3ckk.vercel.app", generatedAt: new Date("2026-12-22T12:00:00Z") });
    const doc = await PDFDocument.load(bytes);
    expect(doc.getTitle()).toContain("Payment Receipt RCP-CHP-261222-ABC123");
    expect(doc.getSubject()).toBe("Order CHP-261222-ABC123 — PAID");
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(2);
  });
});

describe("document email content", () => {
  it("builds branded email text and HTML with PAID / NOT PAID status", () => {
    const order = sampleOrder({
      paymentStatus: "PAID",
      confirmedPaymentAt: new Date("2026-12-22T10:05:00Z"),
      payments: [
        {
          provider: "MPESA",
          status: "PAID",
          amountCents: 2_899_900,
          reference: "SJK1AB2CD3",
          initiatedAt: new Date("2026-12-22T10:04:00Z"),
          confirmedAt: new Date("2026-12-22T10:05:00Z"),
        },
      ],
    });
    const summary = resolveOrderDocumentSummary(order);
    const email = documentEmailContent({
      order,
      type: "receipt",
      summary,
      siteUrl: "https://chap-3ckk.vercel.app",
      filename: "CHAP-Receipt-CHP-261222-ABC123-PAID.pdf",
    });
    expect(email.subject).toContain("receipt");
    expect(email.subject).toContain("PAID");
    expect(email.text).toContain("CHAP-Receipt-CHP-261222-ABC123-PAID.pdf");
    expect(email.text).toContain("M-Pesa transaction code: SJK1AB2CD3");
    expect(email.html).toContain("https://chap-3ckk.vercel.app/logo/chaplogo.png");
    expect(email.html).toContain("SJK1AB2CD3");
    const unpaid = documentEmailContent({
      order: sampleOrder(),
      type: "invoice",
      summary: resolveOrderDocumentSummary(sampleOrder()),
      siteUrl: "https://chap-3ckk.vercel.app",
      filename: "CHAP-Invoice-CHP-261222-ABC123-NOT-PAID.pdf",
    });
    expect(unpaid.subject).toContain("NOT PAID");
    expect(unpaid.html).toContain("NOT PAID");
  });
});

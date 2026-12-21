import "server-only";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { notify } from "@/lib/notify";
import { getSettings } from "@/lib/settings";
import { generateQuoteNumber } from "@/lib/utils";
import { siteUrl } from "@/lib/seo";

export type QuoteItemInput = { productId?: string | null; name: string; quantity: number; notes?: string };

export async function createQuoteRequest(input: {
  businessName: string;
  contactName: string;
  email: string;
  phone: string;
  county: string;
  deliveryTown?: string;
  items: QuoteItemInput[];
  notes?: string;
}): Promise<{ ok: boolean; quoteNumber?: string; error?: string }> {
  const items = input.items.filter((i) => i.name.trim() && i.quantity > 0).map((i) => ({ productId: i.productId ?? null, name: i.name.trim(), quantity: Math.floor(i.quantity), notes: i.notes?.trim() || null }));
  if (!input.businessName.trim() || !input.contactName.trim()) return { ok: false, error: "Enter your business name and contact person" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email)) return { ok: false, error: "Enter a valid email address" };
  if (items.length === 0) return { ok: false, error: "Add at least one item to your quotation request" };

  const quote = await db.quoteRequest.create({
    data: {
      number: generateQuoteNumber(),
      businessName: input.businessName.trim(),
      contactName: input.contactName.trim(),
      email: input.email.trim().toLowerCase(),
      phone: input.phone.trim(),
      county: input.county,
      deliveryTown: input.deliveryTown?.trim() || null,
      items,
      notes: input.notes?.trim() || null,
    },
  });

  const settings = await getSettings();
  const lines = items.map((i) => `• ${i.quantity} × ${i.name}${i.notes ? ` (${i.notes})` : ""}`).join("\n");
  await notify({
    channel: "SYSTEM",
    to: settings.supportEmail,
    template: "b2b_new_quote",
    subject: `New B2B quote request ${quote.number} — ${quote.businessName}`,
    body: `Quote ${quote.number}\nBusiness: ${quote.businessName}\nContact: ${quote.contactName} <${quote.email}> ${quote.phone}\nLocation: ${quote.deliveryTown ?? ""} ${quote.county}\n\nItems:\n${lines}\n\nNotes: ${quote.notes ?? "—"}`,
  });
  await notify({
    channel: "EMAIL",
    to: quote.email,
    template: "b2b_quote_received",
    subject: `We received your quotation request ${quote.number} — CHAP Business`,
    body: `Hello ${quote.contactName},\n\nThank you for your interest in CHAP Business. Your quotation request ${quote.number} has been received. Our business team will send you a formal quotation within 1 business day.\n\nItems requested:\n${lines}\n\nCHAP Business Team`,
  });
  return { ok: true, quoteNumber: quote.number };
}

export async function updateQuote(
  quoteId: string,
  input: { status?: "NEW" | "QUOTED" | "APPROVED" | "WON" | "LOST"; quoteTotalCents?: number | null; quoteNotes?: string | null },
  actor: { id: string; name: string } | null,
): Promise<{ ok: boolean; message: string }> {
  const quote = await db.quoteRequest.findUnique({ where: { id: quoteId } });
  if (!quote) return { ok: false, message: "Quote not found" };
  const data: Record<string, unknown> = { ...(actor ? { handledById: actor.id } : {}) };
  if (input.status) data.status = input.status;
  if (input.quoteTotalCents !== undefined) data.quoteTotalCents = input.quoteTotalCents;
  if (input.quoteNotes !== undefined) data.quoteNotes = input.quoteNotes;
  await db.quoteRequest.update({ where: { id: quoteId }, data });

  if (input.status === "QUOTED" && input.quoteTotalCents) {
    await notify({
      channel: "EMAIL",
      to: quote.email,
      template: "b2b_quote_sent",
      subject: `Your CHAP Business quotation ${quote.number}`,
      body: `Hello ${quote.contactName},\n\nPlease find your quotation ${quote.number} from CHAP Business.\n\nTotal: ${formatKES(input.quoteTotalCents)}\n${input.quoteNotes ? `\nNotes: ${input.quoteNotes}\n` : ""}\nView and print your quotation: ${siteUrl()}/b2b/quote/${quote.number}\n\nTo proceed, reply to this email or WhatsApp us and reference ${quote.number}.\n\nCHAP Business Team`,
    });
  }
  return { ok: true, message: "Quote updated" };
}

import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Lock, Mail, Phone } from "lucide-react";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { quoteStatusLabel, quoteStatusTone } from "@/lib/status";
import { hasQuoteAccess } from "@/lib/quote-access";
import { getSettings } from "@/lib/settings";
import { Badge } from "@/components/ui/Badge";
import { PrintButton } from "@/components/shop/PartnerForms";

export const metadata: Metadata = {
  title: "Your CHAP Business Quotation",
  robots: { index: false, follow: false },
};

type Props = { params: Promise<{ number: string }> };

type QuoteLine = { productId?: string | null; name: string; quantity: number; notes?: string | null };

function parseItems(raw: unknown): QuoteLine[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .map((x) => x as Record<string, unknown>)
    .map((x) => ({
      productId: typeof x.productId === "string" ? x.productId : null,
      name: String(x.name ?? "Item"),
      quantity: Math.max(1, Math.floor(Number(x.quantity ?? 1) || 1)),
      notes: typeof x.notes === "string" && x.notes.trim() ? x.notes : null,
    }));
}

export default async function QuoteViewPage({ params }: Props) {
  const { number } = await params;
  const quoteNumber = decodeURIComponent(number).toUpperCase();

  const quote = await db.quoteRequest.findUnique({ where: { number: quoteNumber } });
  if (!quote) notFound();

  const allowed = await hasQuoteAccess(quote.number, quote.email);
  if (!allowed) {
    return (
      <div className="container-chap py-16">
        <div className="mx-auto max-w-md rounded-3xl border border-ink-100 bg-white p-8 text-center shadow-card">
          <span className="mx-auto grid h-12 w-12 place-items-center rounded-2xl bg-ink-50 text-ink-400">
            <Lock className="h-5 w-5" />
          </span>
          <h1 className="mt-4 text-xl font-black text-ink-900">This quotation is private</h1>
          <p className="mt-2 text-sm text-ink-500">
            For your privacy, quotation {quote.number} can only be viewed from the browser that requested it, or from the email address used on the
            request. Sign in with that email or open the link on the same device.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link href="/login?next=/b2b" className="inline-flex h-10 items-center rounded-xl bg-brand-600 px-4 text-sm font-bold text-white hover:bg-brand-700">
              Sign in
            </Link>
            <Link href="/b2b" className="inline-flex h-10 items-center rounded-xl border border-ink-200 px-4 text-sm font-bold text-ink-700 hover:bg-ink-50">
              Request a new quote
            </Link>
          </div>
        </div>
      </div>
    );
  }

  const [settings, items] = await Promise.all([getSettings(), Promise.resolve(parseItems(quote.items))]);
  const isPriced = quote.quoteTotalCents !== null && quote.status !== "NEW";
  const validUntil = new Date(quote.updatedAt.getTime() + 14 * 24 * 60 * 60 * 1000);

  return (
    <div className="bg-ink-50/60 py-8 print:bg-white print:py-0">
      <style
        dangerouslySetInnerHTML={{
          __html: `@media print {
            header, footer, .no-print { display: none !important; }
            body { background: #fff !important; }
            .print-sheet { box-shadow: none !important; border: none !important; border-radius: 0 !important; margin: 0 !important; padding: 0 !important; max-width: none !important; }
            @page { margin: 14mm; }
          }`,
        }}
      />

      <div className="container-chap">
        <div className="no-print mb-4 flex flex-wrap items-center justify-between gap-3">
          <Link href="/b2b" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
            <ArrowLeft className="h-3.5 w-3.5" /> Back to CHAP Business
          </Link>
          <div className="flex items-center gap-2">
            <Badge tone={quoteStatusTone[quote.status]}>{quoteStatusLabel[quote.status]}</Badge>
            <PrintButton />
          </div>
        </div>

        <article className="print-sheet mx-auto max-w-4xl rounded-3xl border border-ink-100 bg-white p-6 shadow-card sm:p-10">
          {/* Letterhead */}
          <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-ink-900 pb-6">
            <div>
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src="/logo/chaplogo.png" alt="CHAP — chap.co.ke" className="h-9 w-auto" />
              <p className="mt-2 text-xs font-semibold text-ink-500">CHAP Business · Super Deals. Smart Shopping.</p>
            </div>
            <div className="text-right text-xs text-ink-500">
              <p className="text-sm font-black uppercase tracking-wider text-ink-900">
                {isPriced ? "Quotation" : "Quote request"}
              </p>
              <p className="mt-1">
                Reference: <strong className="text-ink-800">{quote.number}</strong>
              </p>
              <p>Date: {formatDate(quote.createdAt)}</p>
              {isPriced && <p>Valid until: {formatDate(validUntil)}</p>}
            </div>
          </header>

          {/* Parties */}
          <section className="mt-6 grid gap-6 sm:grid-cols-2">
            <div>
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-ink-400">Prepared for</p>
              <p className="mt-1.5 text-sm font-extrabold text-ink-900">{quote.businessName}</p>
              <p className="text-sm text-ink-600">Attn: {quote.contactName}</p>
              <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-500">
                <Mail className="h-3.5 w-3.5" /> {quote.email}
              </p>
              <p className="flex items-center gap-1.5 text-xs text-ink-500">
                <Phone className="h-3.5 w-3.5" /> {quote.phone}
              </p>
              <p className="mt-1 text-xs text-ink-500">
                Delivery: {quote.deliveryTown ? `${quote.deliveryTown}, ` : ""}
                {quote.county} County
              </p>
            </div>
            <div className="sm:text-right">
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-ink-400">Prepared by</p>
              <p className="mt-1.5 text-sm font-extrabold text-ink-900">CHAP Kenya — Business Desk</p>
              <p className="text-xs text-ink-500">{settings.supportEmail}</p>
              <p className="text-xs text-ink-500">{settings.supportPhone}</p>
              <p className="text-xs text-ink-500">Nairobi, Kenya</p>
            </div>
          </section>

          {/* Status notice */}
          {!isPriced && (
            <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
              <strong>Awaiting pricing.</strong> This is your submitted request. Our business team is preparing your formal quotation and will email
              it to <strong>{quote.email}</strong> within 1 business day. Refresh this page after you receive our email to view and print the priced
              quotation.
            </div>
          )}
          {quote.status === "WON" && (
            <div className="mt-6 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
              <strong>Approved.</strong> Thank you for your business — our team will contact you regarding payment and delivery.
            </div>
          )}
          {quote.status === "LOST" && (
            <div className="mt-6 rounded-xl border border-ink-200 bg-ink-50 px-4 py-3 text-sm text-ink-600">
              This quotation was closed. Contact our business desk if you&apos;d like an updated quote.
            </div>
          )}

          {/* Items table */}
          <section className="mt-8">
            <h2 className="text-xs font-extrabold uppercase tracking-widest text-ink-400">Requested items</h2>
            <div className="mt-3 overflow-x-auto">
              <table className="w-full border-collapse text-sm">
                <thead>
                  <tr className="border-b-2 border-ink-900 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                    <th className="w-10 py-2.5 pr-2">#</th>
                    <th className="py-2.5 pr-3">Description</th>
                    <th className="w-20 py-2.5 pr-3 text-right">Qty</th>
                    {isPriced && <th className="w-32 py-2.5 text-right">Amount</th>}
                  </tr>
                </thead>
                <tbody>
                  {items.map((it, i) => (
                    <tr key={i} className="border-b border-ink-100 align-top">
                      <td className="py-3 pr-2 text-ink-400">{i + 1}</td>
                      <td className="py-3 pr-3">
                        <p className="font-bold text-ink-900">{it.name}</p>
                        {it.notes && <p className="mt-0.5 text-xs text-ink-500">{it.notes}</p>}
                      </td>
                      <td className="py-3 pr-3 text-right font-semibold text-ink-800">{it.quantity}</td>
                      {isPriced && <td className="py-3 text-right text-ink-500">Included in total</td>}
                    </tr>
                  ))}
                  {items.length === 0 && (
                    <tr>
                      <td colSpan={isPriced ? 4 : 3} className="py-4 text-sm text-ink-500">
                        No items listed.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>

          {/* Totals */}
          <section className="mt-6 flex justify-end">
            <div className="w-full max-w-xs space-y-2 text-sm">
              {isPriced ? (
                <>
                  <div className="flex items-center justify-between border-t-2 border-ink-900 pt-3 text-base font-black text-ink-900">
                    <span>Quoted total</span>
                    <span>{formatKES(quote.quoteTotalCents ?? 0)}</span>
                  </div>
                  <p className="text-[11px] leading-relaxed text-ink-400">
                    Total is inclusive of applicable taxes unless stated otherwise. Delivery terms and validity are confirmed in the notes below and in
                    our accompanying email.
                  </p>
                </>
              ) : (
                <div className="rounded-xl bg-ink-50 px-4 py-3 text-right text-xs text-ink-500">
                  Pricing will be confirmed by our business team.
                </div>
              )}
            </div>
          </section>

          {/* Notes */}
          {(quote.quoteNotes || quote.notes) && (
            <section className="mt-8 space-y-4">
              {quote.quoteNotes && (
                <div>
                  <h2 className="text-xs font-extrabold uppercase tracking-widest text-ink-400">Notes from CHAP Business</h2>
                  <p className="mt-2 whitespace-pre-line rounded-xl border border-ink-100 bg-ink-50/60 p-4 text-sm leading-relaxed text-ink-700">
                    {quote.quoteNotes}
                  </p>
                </div>
              )}
              {quote.notes && (
                <div>
                  <h2 className="text-xs font-extrabold uppercase tracking-widest text-ink-400">Your requirements</h2>
                  <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-600">{quote.notes}</p>
                </div>
              )}
            </section>
          )}

          {/* Terms & footer */}
          <section className="mt-10 border-t border-ink-200 pt-5 text-[11px] leading-relaxed text-ink-500">
            <p className="font-extrabold uppercase tracking-wider text-ink-700">Terms &amp; next steps</p>
            <p className="mt-1.5">
              To proceed with this quotation, reply to our email or WhatsApp {settings.supportPhone} quoting reference{" "}
              <strong className="text-ink-800">{quote.number}</strong>. Prices are quoted in Kenyan Shillings. This quotation is valid for 14 days
              from the date shown above unless otherwise stated. Delivery timelines are confirmed upon order confirmation and may vary by county and
              stock availability.
            </p>
            <p className="mt-4 text-center text-ink-400">
              CHAP Kenya · {settings.supportEmail} · {settings.supportPhone} · chap.co.ke
            </p>
          </section>
        </article>

        <div className="no-print mt-4 text-center">
          <PrintButton label="Print quotation / Save as PDF" />
        </div>
      </div>
    </div>
  );
}

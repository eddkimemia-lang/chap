import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Building2, Mail, MapPin, Phone, Send } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { formatDate, normalizeKenyanPhone } from "@/lib/utils";
import { quoteStatusLabel, quoteStatusTone } from "@/lib/status";
import { updateQuoteAction } from "@/app/actions/admin-marketing";
import { PageHeader, Notice } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { SchemaForm } from "@/components/ui/SchemaForm";

export const metadata = { title: "Quote detail" };

type QuoteItem = { productId?: string | null; name?: string; quantity?: number; notes?: string };
type Props = { params: Promise<{ id: string }> };

export default async function AdminQuoteDetailPage({ params }: Props) {
  await requireRole(STAFF_ROLES, "/admin/quotes");
  const { id } = await params;
  const quote = await db.quoteRequest.findUnique({ where: { id }, include: { handledBy: { select: { name: true } } } });
  if (!quote) notFound();

  const rawItems: QuoteItem[] = Array.isArray(quote.items) ? (quote.items as unknown[]).filter((x): x is QuoteItem => !!x && typeof x === "object") : [];
  const productIds = [...new Set(rawItems.map((i) => i.productId).filter((x): x is string => typeof x === "string" && x.length > 0))];
  const products = productIds.length
    ? await db.product.findMany({ where: { id: { in: productIds } }, select: { id: true, name: true, priceCents: true, stock: true, status: true, slug: true } })
    : [];
  const productMap = new Map(products.map((p) => [p.id, p]));
  const estimateCents = rawItems.reduce((sum, it) => {
    const p = it.productId ? productMap.get(it.productId) : undefined;
    return sum + (p ? p.priceCents * Math.max(1, Number(it.quantity) || 1) : 0);
  }, 0);
  const waPhone = normalizeKenyanPhone(quote.phone);
  const liveQuote = quote.status === "QUOTED" || quote.status === "APPROVED" || quote.status === "WON";

  return (
    <div className="space-y-6">
      <Link href="/admin/quotes" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> All quotes
      </Link>

      <PageHeader
        title={`${quote.number} · ${quote.businessName}`}
        description={`Received ${formatDate(quote.createdAt, true)}${quote.handledBy ? ` · handled by ${quote.handledBy.name}` : ""} · last updated ${formatDate(quote.updatedAt, true)}`}
        actions={<Badge tone={quoteStatusTone[quote.status]}>{quoteStatusLabel[quote.status]}</Badge>}
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_380px]">
        <div className="space-y-6">
          {/* Items requested */}
          <section className="card overflow-hidden">
            <div className="border-b border-ink-100 px-5 py-4">
              <h2 className="text-base font-extrabold text-ink-900">Requested items ({rawItems.length})</h2>
              <p className="text-xs text-ink-500">Catalogue prices are shown as a reference only — the quotation total is set by your sales team.</p>
            </div>
            {rawItems.length === 0 ? (
              <p className="px-5 py-4 text-sm text-ink-500">No line items were included in this request — see the notes.</p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] text-sm">
                  <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                    <tr>
                      <th className="px-5 py-3">Item requested</th>
                      <th className="px-3 py-3 text-center">Qty</th>
                      <th className="px-3 py-3 text-right">Catalogue unit</th>
                      <th className="px-3 py-3 text-right">Catalogue est.</th>
                      <th className="px-5 py-3">Notes</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {rawItems.map((it, i) => {
                      const p = it.productId ? productMap.get(it.productId) : undefined;
                      const qty = Math.max(1, Number(it.quantity) || 1);
                      return (
                        <tr key={i}>
                          <td className="px-5 py-3">
                            <p className="font-bold text-ink-900">{p?.name ?? it.name ?? "Item"}</p>
                            {p ? (
                              <Link href={`/admin/products/${p.id}`} className="text-[11px] font-bold text-brand-600 hover:underline">
                                {p.stock} in stock · {p.status.toLowerCase()}
                              </Link>
                            ) : (
                              <p className="text-[11px] text-ink-400">Custom / non-catalogue item</p>
                            )}
                          </td>
                          <td className="px-3 py-3 text-center font-bold text-ink-900">{qty}</td>
                          <td className="px-3 py-3 text-right text-ink-600">{p ? formatKES(p.priceCents) : "—"}</td>
                          <td className="px-3 py-3 text-right font-semibold text-ink-800">{p ? formatKES(p.priceCents * qty) : "—"}</td>
                          <td className="px-5 py-3 text-xs text-ink-500">{it.notes || "—"}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                  {estimateCents > 0 && (
                    <tfoot className="bg-ink-50/60">
                      <tr>
                        <td colSpan={3} className="px-5 py-3 text-xs font-bold text-ink-500">
                          Catalogue reference total (before bulk discounts)
                        </td>
                        <td className="px-3 py-3 text-right font-extrabold text-ink-900">{formatKES(estimateCents)}</td>
                        <td />
                      </tr>
                    </tfoot>
                  )}
                </table>
              </div>
            )}
            {quote.notes && (
              <div className="border-t border-ink-100 px-5 py-4">
                <p className="text-[11px] font-extrabold uppercase tracking-wide text-ink-400">Customer notes</p>
                <p className="mt-1 whitespace-pre-line text-sm text-ink-700">{quote.notes}</p>
              </div>
            )}
          </section>

          {/* Send quotation */}
          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <Send className="h-4 w-4 text-brand-600" /> Prepare &amp; send quotation
            </h2>
            <p className="mb-4 mt-0.5 text-xs text-ink-500">
              Set the status to <strong>Quoted</strong> with a total and notes — the customer is emailed a printable quote link. Move to <strong>Won</strong> once they confirm the order.
            </p>
            <SchemaForm
              action={updateQuoteAction}
              columns={1}
              fields={[
                { name: "quoteId", type: "hidden", defaultValue: quote.id },
                {
                  name: "status",
                  label: "Quote status",
                  type: "select",
                  required: true,
                  defaultValue: quote.status,
                  options: [
                    { value: "NEW", label: "New request" },
                    { value: "QUOTED", label: "Quoted — send quotation to customer" },
                    { value: "APPROVED", label: "Approved by customer" },
                    { value: "WON", label: "Won — order placed" },
                    { value: "LOST", label: "Lost / declined" },
                  ],
                },
                { name: "quoteTotalKes", label: "Quotation total (KES)", type: "number", step: "0.01", min: 0, defaultValue: quote.quoteTotalCents != null ? quote.quoteTotalCents / 100 : estimateCents > 0 ? estimateCents / 100 : "", hint: "Leave blank to clear the total. Include delivery unless you state otherwise." },
                { name: "quoteNotes", label: "Notes to customer / terms", type: "textarea", rows: 5, defaultValue: quote.quoteNotes ?? "", placeholder: "e.g. Valid for 14 days. Includes delivery to Nairobi. Payment: 50% deposit, balance on delivery." },
              ]}
              submitLabel="Save & send quotation"
              pendingText="Saving…"
              variant="primary"
            />
          </section>
        </div>

        <aside className="space-y-5">
          <section className="card p-5">
            <h2 className="text-sm font-extrabold text-ink-900">Customer &amp; delivery</h2>
            <dl className="mt-3 space-y-3 text-sm">
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Business</dt>
                <dd className="flex items-center gap-1.5 font-bold text-ink-900">
                  <Building2 className="h-3.5 w-3.5 text-ink-400" /> {quote.businessName}
                </dd>
                <dd className="text-xs text-ink-600">Contact: {quote.contactName}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Contact</dt>
                <dd className="mt-1 space-y-1 text-xs">
                  <a href={`mailto:${quote.email}?subject=${encodeURIComponent(`CHAP Quotation ${quote.number} — ${quote.businessName}`)}`} className="flex items-center gap-1.5 font-bold text-brand-600 hover:underline">
                    <Mail className="h-3.5 w-3.5" /> {quote.email}
                  </a>
                  <a href={`tel:${quote.phone}`} className="flex items-center gap-1.5 font-bold text-ink-700 hover:underline">
                    <Phone className="h-3.5 w-3.5" /> {quote.phone}
                  </a>
                  {waPhone && (
                    <a href={`https://wa.me/${waPhone}?text=${encodeURIComponent(`Hello ${quote.contactName}, this is CHAP regarding your quotation ${quote.number}.`)}`} target="_blank" rel="noopener noreferrer" className="flex items-center gap-1.5 font-bold text-emerald-700 hover:underline">
                      <WhatsAppIcon className="h-3.5 w-3.5" /> WhatsApp {quote.contactName.split(" ")[0]}
                    </a>
                  )}
                </dd>
              </div>
              <div className="border-t border-ink-100 pt-3">
                <dt className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Delivery location</dt>
                <dd className="mt-0.5 flex items-start gap-1.5 text-xs text-ink-700">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" />
                  {quote.deliveryTown ? `${quote.deliveryTown}, ` : ""}
                  {quote.county} County
                </dd>
              </div>
            </dl>
          </section>

          <section className="card p-5 text-xs text-ink-500">
            <h2 className="text-sm font-extrabold text-ink-900">Quotation summary</h2>
            <ul className="mt-2 space-y-1.5">
              <li className="flex justify-between">
                <span>Items requested</span>
                <span className="font-bold text-ink-800">{rawItems.length}</span>
              </li>
              <li className="flex justify-between">
                <span>Catalogue reference</span>
                <span className="font-bold text-ink-800">{formatKES(estimateCents)}</span>
              </li>
              <li className="flex justify-between">
                <span>Quoted total</span>
                <span className="font-bold text-ink-900">{quote.quoteTotalCents != null ? formatKES(quote.quoteTotalCents) : "Not quoted yet"}</span>
              </li>
            </ul>
            {liveQuote && quote.quoteTotalCents != null && estimateCents > 0 && (
              <p className="mt-2 rounded-lg bg-ink-50 px-2.5 py-2 text-[11px]">
                {quote.quoteTotalCents <= estimateCents
                  ? `Quoted ${(((estimateCents - quote.quoteTotalCents) / estimateCents) * 100).toFixed(1)}% below the catalogue reference.`
                  : `Quoted ${(((quote.quoteTotalCents - estimateCents) / estimateCents) * 100).toFixed(1)}% above the catalogue reference (check delivery or add-ons).`}
              </p>
            )}
          </section>

          {(quote.status === "NEW" || quote.status === "QUOTED") && (
            <Notice tone="info" title="Follow-up tip">
              Quotes that are followed up by phone within 24 hours convert best. Use the contact links above, then update the status as the customer responds.
            </Notice>
          )}
        </aside>
      </div>
    </div>
  );
}

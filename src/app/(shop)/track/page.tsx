import type { Metadata } from "next";
import Link from "next/link";
import { Headphones, MapPin, PackageSearch, Search, Truck } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { whatsappUrl as buildWhatsAppUrl } from "@/lib/whatsapp";
import { getSettings } from "@/lib/settings";
import { formatKES } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { createOrderDocumentToken } from "@/lib/order-access";
import { getOrderForTracking } from "@/modules/orders/service";
import { lipaPlanTotals } from "@/modules/installments/plans";
import { OrderProgress } from "@/components/shop/OrderProgress";
import { InstallmentPlanCard } from "@/components/shop/InstallmentPlanCard";
import { OrderDocumentActions } from "@/components/shop/OrderDocumentActions";
import { Badge } from "@/components/ui/Badge";
import { Notice } from "@/components/ui/Misc";
import { buttonClasses } from "@/components/ui/Button";
import { PhotoBackdrop } from "@/components/shop/PhotoBackdrop";
import { orderStatusLabel, orderStatusTone, paymentStatusLabel, paymentStatusTone, subOrderStatusLabel, subOrderStatusTone } from "@/lib/status";
import { DELIVERY_METHOD_LABEL } from "@/modules/delivery/service";

export const metadata: Metadata = {
  title: "Track Your Order",
  description: "Track your CHAP order in real time. Enter your order number and the email or phone number used at checkout.",
  alternates: { canonical: "/track" },
};

type Props = { searchParams: Promise<{ order?: string; contact?: string }> };

export default async function TrackPage({ searchParams }: Props) {
  const sp = await searchParams;
  const orderNumber = (sp.order ?? "").trim();
  const contact = (sp.contact ?? "").trim();
  const searched = orderNumber.length > 0 && contact.length > 0;
  const [order, settings] = await Promise.all([searched ? getOrderForTracking(orderNumber, contact) : Promise.resolve(null), getSettings()]);
  const whatsappUrl = buildWhatsAppUrl(settings.whatsappNumber, `Hi CHAP, I need help tracking my order ${orderNumber}.`);
  const documentToken = order ? createOrderDocumentToken(order.orderNumber, contact) : null;
  const documentPaid = !!order && (["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.paymentStatus) || order.installmentPlan?.status === "COMPLETED");

  return (
    <div className="container-chap py-8 sm:py-10">
      <div className="mx-auto max-w-4xl">
        <div className="text-center">
          <span className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-brand-50 text-brand-600">
            <PackageSearch className="h-7 w-7" />
          </span>
          <h1 className="mt-3 text-2xl font-black tracking-tight text-ink-900 sm:text-3xl">Track your order</h1>
          <p className="mx-auto mt-1.5 max-w-md text-sm text-ink-500">
            Enter your order number and the email address or phone number you used at checkout to see live status updates.
          </p>
        </div>

        <form method="get" action="/track" className="mx-auto mt-6 grid max-w-2xl gap-3 rounded-2xl border border-ink-100 bg-white p-4 shadow-card sm:grid-cols-[1fr_1fr_auto] sm:items-end sm:p-5">
          <div>
            <label htmlFor="track-order" className="label">
              Order number
            </label>
            <input id="track-order" name="order" required defaultValue={orderNumber} placeholder="e.g. CH-XXXXXX" className="input uppercase" />
          </div>
          <div>
            <label htmlFor="track-contact" className="label">
              Email or phone
            </label>
            <input id="track-contact" name="contact" required defaultValue={contact} placeholder="you@example.com or 0712 345 678" className="input" />
          </div>
          <button type="submit" className={buttonClasses("primary", "md")}>
            <Search className="h-4 w-4" /> Track
          </button>
        </form>

        {searched && !order && (
          <div className="mx-auto mt-6 max-w-2xl">
            <Notice tone="danger" title="No order found with those details">
              Double-check your order number (it looks like <strong>CH-XXXXXXXX</strong>) and make sure the email or phone matches what you entered at
              checkout. Still stuck?{" "}
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="font-bold underline">
                Chat with support
              </a>
              .
            </Notice>
          </div>
        )}

        {order && (
          <div className="mt-8 space-y-5">
            {/* Status header */}
            <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wider text-ink-400">Order</p>
                  <h2 className="text-xl font-black tracking-tight text-ink-900">{order.orderNumber}</h2>
                  <p className="mt-0.5 text-xs text-ink-500">
                    Placed {formatDate(order.createdAt, true)} · {order.items.reduce((s, i) => s + i.quantity, 0)} item(s) · {formatKES(order.totalCents)}
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Badge tone={orderStatusTone[order.status]}>{orderStatusLabel[order.status]}</Badge>
                  <Badge tone={paymentStatusTone[order.paymentStatus]}>{paymentStatusLabel[order.paymentStatus]}</Badge>
                </div>
              </div>
              <div className="mt-6 border-t border-ink-100 pt-5">
                <OrderProgress status={order.status} isCod={order.payments.some((p) => p.provider === "COD") && order.paymentStatus !== "PAID"} />
              </div>
            </div>

            {order.installmentPlan && (
              <InstallmentPlanCard
                plan={order.installmentPlan}
                orderNumber={order.orderNumber}
                payHref={order.installmentPlan.status === "ACTIVE" && !["CANCELLED", "RETURNED"].includes(order.status) ? `/checkout/pay/${order.orderNumber}` : null}
              />
            )}

            <div className="grid gap-5 lg:grid-cols-[1fr_320px]">
              <div className="space-y-5">
                {/* Items */}
                <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
                  <h3 className="text-sm font-extrabold text-ink-900">Items in this order</h3>
                  <ul className="mt-3 divide-y divide-ink-100">
                    {order.items.map((it) => (
                      <li key={it.id} className="flex items-center gap-3 py-3 first:pt-0 last:pb-0">
                        <span className="h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-ink-100 bg-ink-50">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={it.imageUrl ?? "/products/placeholder.svg"} alt={it.name} className="h-full w-full object-cover" />
                        </span>
                        <div className="min-w-0 flex-1">
                          {it.product?.status === "ACTIVE" ? (
                            <Link href={`/product/${it.product.slug}`} className="line-clamp-2 text-sm font-bold text-ink-800 hover:text-brand-600">
                              {it.name}
                            </Link>
                          ) : (
                            <p className="line-clamp-2 text-sm font-bold text-ink-800">{it.name}</p>
                          )}
                          <p className="mt-0.5 text-xs text-ink-400">
                            Qty {it.quantity} × {formatKES(it.unitPriceCents)}
                          </p>
                        </div>
                        <span className="text-sm font-bold text-ink-900">{formatKES(it.totalCents)}</span>
                      </li>
                    ))}
                  </ul>
                </div>

                {/* Supplier sub-orders (only status, no private costs) */}
                {order.subOrders.length > 0 && (
                  <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
                    <h3 className="text-sm font-extrabold text-ink-900">Marketplace partner fulfilment</h3>
                    <p className="mt-0.5 text-xs text-ink-500">Some items are shipped directly by our verified partners.</p>
                    <ul className="mt-3 space-y-2.5">
                      {order.subOrders.map((sub) => (
                        <li key={sub.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-ink-50/70 px-3.5 py-2.5">
                          <span className="text-sm font-semibold text-ink-800">{sub.supplier.businessName}</span>
                          <Badge tone={subOrderStatusTone[sub.status]}>{subOrderStatusLabel[sub.status]}</Badge>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}

                {/* Shipments */}
                {order.shipments.length > 0 && (
                  <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
                    <h3 className="flex items-center gap-2 text-sm font-extrabold text-ink-900">
                      <Truck className="h-4 w-4 text-brand-600" /> Shipment updates
                    </h3>
                    <ul className="mt-3 space-y-3">
                      {order.shipments.map((s) => (
                        <li key={s.id} className="rounded-xl border border-ink-100 p-3.5 text-sm">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="font-bold text-ink-900">
                              {s.courierName} {s.trackingNumber ? `· ${s.trackingNumber}` : ""}
                            </span>
                            <span className="text-xs text-ink-400">Shipped {formatDate(s.shippedAt, true)}</span>
                          </div>
                          <p className="mt-1 text-xs text-ink-500">
                            {s.deliveredAt
                              ? `Delivered ${formatDate(s.deliveredAt, true)}`
                              : s.status === "DELIVERED"
                                ? "Delivered"
                                : s.status === "OUT_FOR_DELIVERY"
                                  ? "Out for delivery"
                                  : "In transit"}
                          </p>
                        </li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>

              <aside className="space-y-5">
                <OrderDocumentActions
                  orderNumber={order.orderNumber}
                  email={order.email}
                  isPaid={documentPaid}
                  accessToken={documentToken}
                />

                <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
                  <h3 className="text-sm font-extrabold text-ink-900">Delivery details</h3>
                  <p className="mt-2 flex items-start gap-2 text-sm text-ink-600">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
                    <span>
                      {DELIVERY_METHOD_LABEL[order.deliveryMethod]}
                      <br />
                      {order.town}, {order.county}
                      {order.estate ? `, ${order.estate}` : ""}
                      <br />
                      <span className="text-xs text-ink-400">{order.addressText}</span>
                    </span>
                  </p>
                  <p className="mt-2 text-xs text-ink-500">
                    Recipient: <strong className="text-ink-700">{order.customerName ?? "Customer"}</strong> · {order.phone}
                  </p>
                  {(() => {
                    const plan = order.installmentPlan;
                    if (plan) {
                      const totals = lipaPlanTotals(plan);
                      if (order.paymentStatus === "PAID" || plan.status === "COMPLETED") {
                        return (
                          <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                            Paid in full via Lipa Mdogo Mdogo · {formatKES(plan.paidCents)} in {totals.totalPayments} payments
                          </p>
                        );
                      }
                      if (plan.status === "CANCELLED") {
                        return (
                          <p className="mt-3 rounded-xl bg-ink-100 px-3 py-2 text-xs font-semibold text-ink-600">
                            Lipa Mdogo Mdogo plan cancelled · {formatKES(plan.paidCents)} paid
                          </p>
                        );
                      }
                      const next = totals.nextDue;
                      return (
                        <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                          Lipa Mdogo Mdogo: {formatKES(plan.paidCents)} of {formatKES(totals.totalDueCents)} paid
                          {next ? ` · next: ${next.label} — ${formatKES(next.amountCents)}${totals.overdue.length > 0 ? " (overdue)" : ""}` : ""}
                        </p>
                      );
                    }
                    const paid = order.payments.find((p) => p.status === "PAID" && ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.paymentStatus));
                    if (paid) {
                      const method = paid.provider === "MPESA" ? "M-Pesa" : paid.provider === "MANUAL" ? "bank / manual transfer" : paid.provider === "COD" ? "pay on delivery (cash)" : "card";
                      return (
                        <p className="mt-3 rounded-xl bg-emerald-50 px-3 py-2 text-xs font-semibold text-emerald-800">
                          Paid via {method}
                          {paid.reference ? (
                            <>
                              {" "}
                              · Receipt / ref <span className="font-mono">{paid.reference}</span>
                            </>
                          ) : null}
                        </p>
                      );
                    }
                    if (order.status === "CANCELLED" || order.status === "RETURNED") return null;
                    if (order.payments.some((p) => p.provider === "MPESA" && p.status === "INITIATED")) {
                      return <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">M-Pesa payment request sent — waiting for PIN confirmation.</p>;
                    }
                    if (order.payments.some((p) => p.provider === "COD")) {
                      return (
                        <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800">
                          Pay on delivery — have {formatKES(order.totalCents)} ready when your order arrives.
                        </p>
                      );
                    }
                    return null;
                  })()}
                  <dl className="mt-4 space-y-1.5 border-t border-ink-100 pt-3 text-sm">
                    <div className="flex justify-between text-ink-500">
                      <dt>Subtotal</dt>
                      <dd className="text-ink-800">{formatKES(order.subtotalCents)}</dd>
                    </div>
                    {order.discountCents > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <dt>Coupon discount</dt>
                        <dd>−{formatKES(order.discountCents)}</dd>
                      </div>
                    )}
                    {order.pointsRedeemedCents > 0 && (
                      <div className="flex justify-between text-emerald-700">
                        <dt>Loyalty points</dt>
                        <dd>−{formatKES(order.pointsRedeemedCents)}</dd>
                      </div>
                    )}
                    <div className="flex justify-between text-ink-500">
                      <dt>Delivery</dt>
                      <dd className="text-ink-800">{order.deliveryFeeCents === 0 ? "FREE" : formatKES(order.deliveryFeeCents)}</dd>
                    </div>
                    <div className="flex justify-between border-t border-ink-100 pt-2 text-base font-black text-ink-900">
                      <dt>Total</dt>
                      <dd>{formatKES(order.totalCents)}</dd>
                    </div>
                  </dl>
                </div>

                <div className="relative overflow-hidden rounded-2xl bg-ink-950 p-5 text-white">
                  <PhotoBackdrop image="/banners/page-faq.jpg" variant="vertical" position="object-right" />
                  <div className="relative">
                  <Headphones className="h-5 w-5 text-sun-400" />
                  <h3 className="mt-2 text-sm font-extrabold">Need help with this order?</h3>
                  <p className="mt-1 text-xs text-ink-300">Our support team is available 7 days a week. Quote order {order.orderNumber}.</p>
                  <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className={buttonClasses("sun", "sm", "mt-3 w-full")}>
                    <WhatsAppIcon className="h-4 w-4" /> WhatsApp support
                  </a>
                  </div>
                </div>
              </aside>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

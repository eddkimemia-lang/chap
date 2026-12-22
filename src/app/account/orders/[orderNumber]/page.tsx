import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CreditCard, MapPin, Truck } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { whatsappUrl as buildWhatsAppUrl } from "@/lib/whatsapp";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import {
  orderStatusLabel,
  orderStatusTone,
  paymentStatusLabel,
  paymentStatusTone,
  refundStatusLabel,
  refundStatusTone,
  subOrderStatusLabel,
  subOrderStatusTone,
} from "@/lib/status";
import { DELIVERY_METHOD_LABEL } from "@/modules/delivery/service";
import { Badge } from "@/components/ui/Badge";
import { OrderProgress } from "@/components/shop/OrderProgress";
import { InstallmentPlanCard } from "@/components/shop/InstallmentPlanCard";
import { OrderDocumentActions } from "@/components/shop/OrderDocumentActions";
import { OrderActions } from "@/components/account/AccountForms";
import { getSettings } from "@/lib/settings";

type Props = { params: Promise<{ orderNumber: string }> };

export default async function AccountOrderDetailPage({ params }: Props) {
  const { orderNumber } = await params;
  const user = await requireUser(`/account/orders/${orderNumber}`);

  const order = await db.order.findFirst({
    where: { orderNumber: orderNumber.toUpperCase(), userId: user.id },
    include: {
      items: { include: { product: { select: { slug: true, status: true } } } },
      payments: { orderBy: { initiatedAt: "desc" } },
      shipments: { orderBy: { shippedAt: "desc" } },
      refunds: { orderBy: { createdAt: "desc" } },
      subOrders: { include: { supplier: { select: { businessName: true } } } },
      installmentPlan: { include: { installments: { orderBy: { sequence: "asc" } } } },
    },
  });
  if (!order) notFound();

  const settings = await getSettings();
  const isCod = order.payments.some((p) => p.provider === "COD") && order.paymentStatus !== "PAID";
  const plan = order.installmentPlan;
  const planActive = plan?.status === "ACTIVE" && order.paymentStatus !== "PAID";
  const canCancel = ["ORDER_RECEIVED", "PAYMENT_CONFIRMED"].includes(order.status) && order.paymentStatus !== "PAID";
  const canReturn = order.status === "DELIVERED" && !order.refunds.some((r) => ["REQUESTED", "APPROVED"].includes(r.status));
  const awaitingPayment = order.paymentStatus !== "PAID" && !isCod && !["CANCELLED", "RETURNED"].includes(order.status);
  const documentPaid = ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.paymentStatus) || plan?.status === "COMPLETED";
  const whatsappUrl = buildWhatsAppUrl(settings.whatsappNumber, `Hi CHAP, I need help with order ${order.orderNumber}.`);

  return (
    <div className="space-y-5">
      <div>
        <Link href="/account/orders" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
          <ArrowLeft className="h-3.5 w-3.5" /> All orders
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-2xl font-black tracking-tight text-ink-900">{order.orderNumber}</h1>
            <p className="mt-0.5 text-sm text-ink-500">Placed {formatDate(order.createdAt, true)}</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Badge tone={orderStatusTone[order.status]}>{orderStatusLabel[order.status]}</Badge>
            <Badge tone={paymentStatusTone[order.paymentStatus]}>{paymentStatusLabel[order.paymentStatus]}</Badge>
          </div>
        </div>
      </div>

      <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
        <OrderProgress status={order.status} isCod={isCod} />
      </div>

      {plan && (
        <InstallmentPlanCard
          plan={plan}
          orderNumber={order.orderNumber}
          title="Lipa Mdogo Mdogo plan"
          payHref={planActive ? `/checkout/pay/${order.orderNumber}` : null}
        />
      )}

      {awaitingPayment && !planActive && (
        <div className="flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-sm text-amber-900">
            <strong>Payment of {formatKES(order.totalCents)} is still pending.</strong> Complete it to start processing your order.
          </p>
          <Link
            href={`/checkout/pay/${order.orderNumber}`}
            className="inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-brand-600 px-4 text-sm font-bold text-white hover:bg-brand-700"
          >
            Pay now
          </Link>
        </div>
      )}

      <div className="grid gap-5 lg:grid-cols-[1fr_330px]">
        <div className="space-y-5">
          {/* Items */}
          <section className="rounded-2xl border border-ink-100 bg-white shadow-card">
            <h2 className="border-b border-ink-100 px-5 py-4 text-base font-extrabold text-ink-900">Items ({order.items.reduce((s, i) => s + i.quantity, 0)})</h2>
            <ul className="divide-y divide-ink-100">
              {order.items.map((it) => (
                <li key={it.id} className="flex items-center gap-3 px-5 py-3.5">
                  <span className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-ink-100 bg-ink-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={it.imageUrl ?? "/products/placeholder.svg"} alt={it.name} className="h-full w-full object-cover" />
                  </span>
                  <div className="min-w-0 flex-1">
                    {it.product.status === "ACTIVE" ? (
                      <Link href={`/product/${it.product.slug}`} className="line-clamp-2 text-sm font-bold text-ink-900 hover:text-brand-600">
                        {it.name}
                      </Link>
                    ) : (
                      <p className="line-clamp-2 text-sm font-bold text-ink-900">{it.name}</p>
                    )}
                    <p className="mt-0.5 text-xs text-ink-400">
                      SKU {it.sku} · Qty {it.quantity} × {formatKES(it.unitPriceCents)}
                    </p>
                  </div>
                  <span className="text-sm font-black text-ink-900">{formatKES(it.totalCents)}</span>
                </li>
              ))}
            </ul>
          </section>

          {/* Shipments */}
          {order.shipments.length > 0 && (
            <section className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
                <Truck className="h-4 w-4 text-brand-600" /> Shipments
              </h2>
              <ul className="mt-3 space-y-3">
                {order.shipments.map((s) => (
                  <li key={s.id} className="rounded-xl border border-ink-100 p-3.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-ink-900">
                        {s.courierName}
                        {s.trackingNumber ? ` · ${s.trackingNumber}` : ""}
                      </span>
                      <span className="text-xs text-ink-400">Shipped {formatDate(s.shippedAt, true)}</span>
                    </div>
                    <p className="mt-1 text-xs text-ink-500">
                      {s.deliveredAt ? `Delivered ${formatDate(s.deliveredAt, true)}` : s.status === "DELIVERED" ? "Delivered" : s.status === "OUT_FOR_DELIVERY" ? "Out for delivery" : "In transit"}
                    </p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Partner fulfilment */}
          {order.subOrders.length > 0 && (
            <section className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
              <h2 className="text-base font-extrabold text-ink-900">Marketplace partner fulfilment</h2>
              <p className="mt-0.5 text-xs text-ink-500">These items ship directly from our verified supplier partners and may arrive separately.</p>
              <ul className="mt-3 space-y-2">
                {order.subOrders.map((sub) => (
                  <li key={sub.id} className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-ink-50/70 px-3.5 py-2.5 text-sm">
                    <span className="font-semibold text-ink-800">{sub.supplier.businessName}</span>
                    <Badge tone={subOrderStatusTone[sub.status]}>{subOrderStatusLabel[sub.status]}</Badge>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Payments */}
          {order.payments.length > 0 && (
            <section className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
                <CreditCard className="h-4 w-4 text-brand-600" /> Payment activity
              </h2>
              <ul className="mt-3 divide-y divide-ink-100 text-sm">
                {order.payments.map((p) => (
                  <li key={p.id} className="flex flex-wrap items-center justify-between gap-2 py-2.5">
                    <div>
                      <p className="font-bold text-ink-800">
                        {p.provider === "MPESA" ? "M-Pesa" : p.provider === "COD" ? "Pay on delivery" : p.provider === "MANUAL" ? "Bank / manual payment" : p.provider === "INSTALLMENT" ? "Lipa Mdogo Mdogo installment" : p.provider}
                        {p.reference ? ` · ${p.reference}` : ""}
                      </p>
                      <p className="text-xs text-ink-400">
                        {formatDate(p.initiatedAt, true)}
                        {p.resultDesc ? ` · ${p.resultDesc}` : ""}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="text-xs font-bold text-ink-700">{formatKES(p.amountCents)}</span>
                      <Badge tone={paymentStatusTone[p.status]}>{paymentStatusLabel[p.status]}</Badge>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {/* Refunds */}
          {order.refunds.length > 0 && (
            <section className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
              <h2 className="text-base font-extrabold text-ink-900">Returns &amp; refunds</h2>
              <ul className="mt-3 space-y-2.5">
                {order.refunds.map((r) => (
                  <li key={r.id} className="rounded-xl border border-ink-100 p-3.5 text-sm">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-bold text-ink-900">{formatKES(r.amountCents)}</span>
                      <Badge tone={refundStatusTone[r.status]}>{refundStatusLabel[r.status]}</Badge>
                    </div>
                    <p className="mt-1 text-xs text-ink-500">{r.reason}</p>
                    <p className="mt-0.5 text-[11px] text-ink-400">Requested {formatDate(r.createdAt, true)}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        {/* Sidebar */}
        <aside className="space-y-4">
          <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
            <h2 className="text-base font-extrabold text-ink-900">Order summary</h2>
            <dl className="mt-3 space-y-2 text-sm">
              <div className="flex justify-between text-ink-500">
                <dt>Subtotal</dt>
                <dd className="text-ink-800">{formatKES(order.subtotalCents)}</dd>
              </div>
              {order.discountCents > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <dt>Coupon {order.couponCode ? `(${order.couponCode})` : ""}</dt>
                  <dd>−{formatKES(order.discountCents)}</dd>
                </div>
              )}
              {order.pointsRedeemedCents > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <dt>Loyalty points ({order.pointsRedeemed.toLocaleString()})</dt>
                  <dd>−{formatKES(order.pointsRedeemedCents)}</dd>
                </div>
              )}
              <div className="flex justify-between text-ink-500">
                <dt>Delivery ({DELIVERY_METHOD_LABEL[order.deliveryMethod]})</dt>
                <dd className="text-ink-800">{order.deliveryFeeCents === 0 ? "FREE" : formatKES(order.deliveryFeeCents)}</dd>
              </div>
              <div className="flex justify-between border-t border-ink-100 pt-2 text-base font-black text-ink-900">
                <dt>Total</dt>
                <dd>{formatKES(order.totalCents)}</dd>
              </div>
              {order.loyaltyPointsEarned > 0 && order.paymentStatus === "PAID" && (
                <p className="text-xs text-emerald-700">+{order.loyaltyPointsEarned} loyalty points earned on this order</p>
              )}
            </dl>
          </div>

          <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
            <h2 className="text-base font-extrabold text-ink-900">Delivery details</h2>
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
            <p className="mt-3 text-xs text-ink-500">
              Contact: {order.customerName ? `${order.customerName} · ` : ""}
              {order.phone} · {order.email}
            </p>
          </div>

          <OrderDocumentActions orderNumber={order.orderNumber} email={order.email} isPaid={documentPaid} />

          <OrderActions orderId={order.id} canCancel={canCancel} canReturn={canReturn} />

          <div className="rounded-2xl bg-ink-950 p-5 text-white">
            <h3 className="text-sm font-extrabold">Need help with this order?</h3>
            <p className="mt-1 text-xs text-ink-300">Our support team is here 7 days a week. Quote {order.orderNumber}.</p>
            <div className="mt-3 grid gap-2">
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-sun-500 text-xs font-extrabold text-white hover:bg-sun-600">
                <WhatsAppIcon className="h-3.5 w-3.5" /> WhatsApp support
              </a>
              <Link href="/account/support" className="inline-flex h-9 items-center justify-center rounded-lg bg-white/10 text-xs font-bold text-white hover:bg-white/20">
                Open a support ticket
              </Link>
            </div>
          </div>
        </aside>
      </div>
    </div>
  );
}

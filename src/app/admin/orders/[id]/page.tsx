import Link from "next/link";
import { notFound } from "next/navigation";
import {
  AlertTriangle,
  ArrowLeft,
  Banknote,
  CheckCircle2,
  Clock,
  MapPin,
  Package,
  Phone,
  RotateCcw,
  Store,
  Truck,
  User as UserIcon,
} from "lucide-react";
import { db } from "@/lib/db";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { formatKES, pctOf } from "@/lib/money";
import { formatDate, normalizeKenyanPhone } from "@/lib/utils";
import { getSettings } from "@/lib/settings";
import {
  commissionStatusLabel,
  commissionStatusTone,
  orderStatusLabel,
  orderStatusTone,
  paymentStatusLabel,
  paymentStatusTone,
  refundStatusLabel,
  refundStatusTone,
  subOrderStatusLabel,
  subOrderStatusTone,
} from "@/lib/status";
import {
  addShipmentAction,
  cancelOrderAction,
  confirmCodOrderAction,
  confirmManualPaymentAction,
  processRefundAction,
  processRefundFormAction,
  queryMpesaStatusAction,
  recordInstallmentPaymentAction,
  updateOrderStatusAction,
} from "@/app/actions/admin";
import { PageHeader, Notice, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { SchemaForm } from "@/components/ui/SchemaForm";
import { ActionButton } from "@/components/ui/ActionButton";
import { InstallmentPlanCard } from "@/components/shop/InstallmentPlanCard";
import { OrderDocumentActions } from "@/components/shop/OrderDocumentActions";

export const metadata = { title: "Order detail" };

type Props = { params: Promise<{ id: string }> };

export default async function AdminOrderDetailPage({ params }: Props) {
  await requireRole(STAFF_ROLES, "/admin/orders");
  const { id } = await params;

  const [order, settings] = await Promise.all([
    db.order.findUnique({
      where: { id },
      include: {
        user: { select: { id: true, name: true, email: true, phone: true, role: true, status: true, createdAt: true } },
        items: {
          orderBy: { id: "asc" },
          include: {
            variant: { select: { name: true } },
            subOrder: { select: { id: true, supplier: { select: { businessName: true } } } },
          },
        },
        payments: { orderBy: { initiatedAt: "desc" } },
        subOrders: {
          orderBy: { deadlineAt: "asc" },
          include: {
            supplier: { select: { id: true, businessName: true, phone: true, email: true, status: true } },
            shipments: { orderBy: { shippedAt: "desc" } },
            _count: { select: { items: true } },
          },
        },
        shipments: { orderBy: { shippedAt: "desc" } },
        refunds: { orderBy: { createdAt: "desc" }, include: { processedBy: { select: { name: true } } } },
        commissions: { include: { reseller: { select: { code: true, user: { select: { name: true } } } } } },
        installmentPlan: { include: { installments: { orderBy: { sequence: "asc" } } } },
      },
    }),
    getSettings(),
  ]);
  if (!order) notFound();

  const terminal = ["DELIVERED", "CANCELLED", "RETURNED"].includes(order.status);
  const plan = order.installmentPlan;
  const planUnpaid = !!plan && plan.status !== "COMPLETED";
  const nextInstallment = plan?.installments.find((i) => i.status === "PENDING") ?? null;
  // Partially / fully refunded orders were still paid — don't ask staff to confirm payment again.
  const paid = ["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.paymentStatus);
  const grossProfitCents = order.totalCents - order.costCents;
  const commissionsCents = order.commissions.filter((c) => c.status !== "REVERSED" && c.status !== "CANCELLED").reduce((s, c) => s + c.amountCents, 0);
  const paymentFeeCents = pctOf(order.totalCents, settings.paymentFeePct);
  const contributionCents = grossProfitCents - commissionsCents - paymentFeeCents;
  const itemProfitTotal = order.items.reduce((s, it) => s + (it.totalCents - it.unitCostCents * it.quantity), 0);

  const nextStatuses: { status: string; label: string; confirm?: string; variant?: "primary" | "outline" }[] = [];
  if (!terminal && !planUnpaid) {
    if (["ORDER_RECEIVED", "PAYMENT_CONFIRMED", "SUPPLIER_NOTIFIED"].includes(order.status)) nextStatuses.push({ status: "PROCESSING", label: "Mark processing" });
    if (["ORDER_RECEIVED", "PAYMENT_CONFIRMED", "PROCESSING", "SUPPLIER_NOTIFIED", "READY_FOR_DISPATCH"].includes(order.status))
      nextStatuses.push({ status: "READY_FOR_DISPATCH", label: "Ready for dispatch" });
    if (["SHIPPED", "READY_FOR_DISPATCH"].includes(order.status)) nextStatuses.push({ status: "OUT_FOR_DELIVERY", label: "Out for delivery" });
    if (["SHIPPED", "OUT_FOR_DELIVERY", "READY_FOR_DISPATCH"].includes(order.status))
      nextStatuses.push({ status: "DELIVERED", label: "Mark delivered", confirm: "Mark this order as delivered? Commissions and supplier settlements will start clearing.", variant: "primary" });
  }

  const activeSubOrders = order.subOrders.filter((s) => !["CANCELLED", "DELIVERED", "FAILED"].includes(s.status));
  const waPhone = normalizeKenyanPhone(order.phone);
  const codPayment = order.payments.find((p) => p.provider === "COD");
  const isCodOrder = !!codPayment;
  const codPaymentCollected = codPayment?.status === "PAID";
  const awaitingCodCall = isCodOrder && order.requiresConfirmation && order.status === "ORDER_RECEIVED";

  return (
    <div className="space-y-6">
      <Link href="/admin/orders" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> All orders
      </Link>

      <PageHeader
        title={`Order ${order.orderNumber}`}
        description={`Placed ${formatDate(order.placedAt, true)} · ${order.source === "reseller" ? `referred by reseller ${order.resellerCode ?? ""}` : "direct web order"}`}
        actions={
          <>
            <Badge tone={paymentStatusTone[order.paymentStatus]}>{paymentStatusLabel[order.paymentStatus]}</Badge>
            <Badge tone={orderStatusTone[order.status]}>{orderStatusLabel[order.status]}</Badge>
          </>
        }
      />

      <OrderDocumentActions
        orderNumber={order.orderNumber}
        email={order.email}
        isPaid={paid || plan?.status === "COMPLETED"}
        staff
      />

      {order.requiresConfirmation && order.status === "ORDER_RECEIVED" && (
        <Notice tone="warning" title="Phone / WhatsApp confirmation required before fulfilment">
          This high-value cash-on-delivery order needs a confirmation call. Reach the customer on{" "}
          <a href={`tel:${order.phone}`} className="font-bold underline">
            {order.phone}
          </a>
          {waPhone && (
            <>
              {" "}
              or{" "}
              <a href={`https://wa.me/${waPhone}?text=${encodeURIComponent(`Hello ${order.user?.name ?? "there"}, this is CHAP confirming your order ${order.orderNumber}.`)}`} target="_blank" rel="noopener noreferrer" className="font-bold underline">
                WhatsApp
              </a>
            </>
          )}
          , then press <strong>Confirm COD order</strong> below to release it to fulfilment.
        </Notice>
      )}

      {planUnpaid && !terminal && (
        <Notice tone="info" title="Lipa Mdogo Mdogo plan in progress">
          Stock is reserved for this order. Fulfilment starts automatically once every installment is paid
          {plan && nextInstallment ? ` — next unpaid: ${nextInstallment.label} (${formatKES(nextInstallment.amountCents)}).` : "."}
        </Notice>
      )}

      <div className="grid gap-6 xl:grid-cols-[1.55fr_1fr]">
        {/* ── Left column ─────────────────────────────────────────── */}
        <div className="space-y-6">
          {plan && <InstallmentPlanCard plan={plan} orderNumber={order.orderNumber} title="Lipa Mdogo Mdogo plan (staff view)" />}

          {/* Items */}
          <section className="card overflow-hidden">
            <div className="border-b border-ink-100 px-5 py-4">
              <h2 className="text-base font-extrabold text-ink-900">Items ({order.items.length})</h2>
              <p className="text-xs text-ink-500">Cost and profit columns are private — never shown to customers or suppliers.</p>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[720px] text-sm">
                <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                  <tr>
                    <th className="px-5 py-3">Product</th>
                    <th className="px-3 py-3 text-right">Qty</th>
                    <th className="px-3 py-3 text-right">Unit price</th>
                    <th className="px-3 py-3 text-right">Line total</th>
                    <th className="px-3 py-3 text-right">Unit cost</th>
                    <th className="px-5 py-3 text-right">Line profit</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {order.items.map((it) => {
                    const profit = it.totalCents - it.unitCostCents * it.quantity;
                    return (
                      <tr key={it.id}>
                        <td className="px-5 py-3">
                          <div className="flex items-center gap-2.5">
                            <span className="h-10 w-10 shrink-0 overflow-hidden rounded-lg border border-ink-100 bg-ink-50">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img src={it.imageUrl ?? "/products/placeholder.svg"} alt="" className="h-full w-full object-cover" />
                            </span>
                            <div className="min-w-0">
                              <p className="line-clamp-1 font-bold text-ink-900">{it.name}</p>
                              <p className="text-[11px] text-ink-500">
                                SKU {it.sku}
                                {it.variant?.name ? ` · ${it.variant.name}` : ""}
                              </p>
                              <span className="mt-0.5 inline-flex flex-wrap gap-1">
                                {it.fulfilmentType === "SUPPLIER" ? (
                                  <Badge tone="accent">
                                    <Store className="h-3 w-3" /> {it.subOrder?.supplier.businessName ?? "Supplier"}
                                  </Badge>
                                ) : (
                                  <Badge tone="neutral">CHAP stock</Badge>
                                )}
                              </span>
                            </div>
                          </div>
                        </td>
                        <td className="px-3 py-3 text-right text-ink-700">{it.quantity}</td>
                        <td className="px-3 py-3 text-right text-ink-700">{formatKES(it.unitPriceCents)}</td>
                        <td className="px-3 py-3 text-right font-bold text-ink-900">{formatKES(it.totalCents)}</td>
                        <td className="px-3 py-3 text-right text-ink-500">{formatKES(it.unitCostCents)}</td>
                        <td className={`px-5 py-3 text-right font-bold ${profit >= 0 ? "text-emerald-700" : "text-red-600"}`}>{formatKES(profit)}</td>
                      </tr>
                    );
                  })}
                </tbody>
                <tfoot className="bg-ink-50/60 text-sm font-bold">
                  <tr>
                    <td className="px-5 py-3 text-ink-600" colSpan={3}>
                      Totals
                    </td>
                    <td className="px-3 py-3 text-right text-ink-900">{formatKES(order.items.reduce((s, it) => s + it.totalCents, 0))}</td>
                    <td className="px-3 py-3 text-right text-ink-500">{formatKES(order.costCents)}</td>
                    <td className={`px-5 py-3 text-right ${itemProfitTotal >= 0 ? "text-emerald-700" : "text-red-600"}`}>{formatKES(itemProfitTotal)}</td>
                  </tr>
                </tfoot>
              </table>
            </div>
            <div className="grid gap-x-8 gap-y-1 border-t border-ink-100 px-5 py-3 text-sm sm:grid-cols-2">
              <div className="flex justify-between text-ink-600">
                <span>Subtotal</span>
                <span className="font-semibold text-ink-900">{formatKES(order.subtotalCents)}</span>
              </div>
              <div className="flex justify-between text-ink-600">
                <span>Discount{order.couponCode ? ` (${order.couponCode})` : ""}</span>
                <span className="font-semibold text-emerald-700">− {formatKES(order.discountCents)}</span>
              </div>
              <div className="flex justify-between text-ink-600">
                <span>Loyalty points redeemed{order.pointsRedeemed ? ` (${order.pointsRedeemed} pts)` : ""}</span>
                <span className="font-semibold text-emerald-700">− {formatKES(order.pointsRedeemedCents)}</span>
              </div>
              <div className="flex justify-between text-ink-600">
                <span>Delivery fee</span>
                <span className="font-semibold text-ink-900">{formatKES(order.deliveryFeeCents)}</span>
              </div>
              <div className="flex justify-between border-t border-ink-100 pt-1.5 text-base font-extrabold text-ink-900 sm:col-span-2">
                <span>Order total</span>
                <span>{formatKES(order.totalCents)}</span>
              </div>
            </div>
          </section>

          {/* Supplier sub-orders */}
          {order.subOrders.length > 0 && (
            <section className="card overflow-hidden">
              <div className="border-b border-ink-100 px-5 py-4">
                <h2 className="text-base font-extrabold text-ink-900">Supplier sub-orders ({order.subOrders.length})</h2>
                <p className="text-xs text-ink-500">Split automatically per supplier. Deadlines are enforced by the fulfilment clock.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                    <tr>
                      <th className="px-5 py-3">Supplier</th>
                      <th className="px-3 py-3">Items</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3">Deadline</th>
                      <th className="px-3 py-3">Courier / tracking</th>
                      <th className="px-5 py-3 text-right">Supplier payable</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {order.subOrders.map((s) => {
                      const overdue = !["DELIVERED", "CANCELLED", "FAILED"].includes(s.status) && s.deadlineAt && s.deadlineAt.getTime() < Date.now();
                      return (
                        <tr key={s.id}>
                          <td className="px-5 py-3">
                            <p className="font-bold text-ink-900">{s.supplier.businessName}</p>
                            <p className="text-[11px] text-ink-500">{s.supplier.phone}</p>
                          </td>
                          <td className="px-3 py-3 text-ink-600">{s._count.items}</td>
                          <td className="px-3 py-3">
                            <Badge tone={subOrderStatusTone[s.status]}>{subOrderStatusLabel[s.status]}</Badge>
                            {overdue && (
                              <span className="mt-1 flex items-center gap-1 text-[11px] font-bold text-red-600">
                                <AlertTriangle className="h-3 w-3" /> Overdue
                              </span>
                            )}
                          </td>
                          <td className="px-3 py-3 text-xs text-ink-600">
                            {s.deadlineAt ? formatDate(s.deadlineAt, true) : "—"}
                            {s.confirmedAt && <span className="block text-[10px] text-ink-400">confirmed {formatDate(s.confirmedAt)}</span>}
                            {s.dispatchedAt && <span className="block text-[10px] text-ink-400">dispatched {formatDate(s.dispatchedAt)}</span>}
                            {s.deliveredAt && <span className="block text-[10px] text-ink-400">delivered {formatDate(s.deliveredAt)}</span>}
                          </td>
                          <td className="px-3 py-3 text-xs text-ink-600">
                            {s.courierName ?? "—"}
                            {s.trackingNumber ? <span className="block font-mono text-[11px] text-ink-500">{s.trackingNumber}</span> : null}
                          </td>
                          <td className="px-5 py-3 text-right font-bold text-ink-900">{formatKES(s.payoutCents)}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {/* Payments */}
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
              <div>
                <h2 className="text-base font-extrabold text-ink-900">Payments ({order.payments.length})</h2>
                <p className="text-xs text-ink-500">Payments are only marked paid after verified confirmation — never on STK initiation.</p>
              </div>
            </div>
            {order.payments.length === 0 ? (
              <p className="px-5 py-4 text-sm text-ink-500">No payment attempts recorded yet.</p>
            ) : (
              <ul className="divide-y divide-ink-100">
                {order.payments.map((p) => (
                  <li key={p.id} className="flex flex-col gap-2 px-5 py-3.5 sm:flex-row sm:items-start sm:justify-between">
                    <div>
                      <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink-900">
                        {p.provider === "MPESA"
                          ? "M-Pesa STK Push"
                          : p.provider === "COD"
                            ? "Pay on delivery (cash)"
                            : p.provider === "MANUAL"
                              ? "Manual / bank payment"
                              : p.provider === "INSTALLMENT"
                                ? "Lipa Mdogo Mdogo installment"
                                : "Card payment"}
                        <Badge tone={paymentStatusTone[p.status]}>{paymentStatusLabel[p.status]}</Badge>
                      </p>
                      <p className="mt-0.5 text-xs text-ink-600">
                        {formatKES(p.amountCents)} · initiated {formatDate(p.initiatedAt, true)}
                        {p.phone ? ` · ${p.phone}` : ""}
                      </p>
                      {p.reference && (
                        <p className="mt-0.5 font-mono text-xs font-bold text-emerald-700">
                          Ref: {p.reference}
                          {p.confirmedAt ? ` · confirmed ${formatDate(p.confirmedAt, true)}` : ""}
                        </p>
                      )}
                      {p.resultDesc && <p className="mt-0.5 text-[11px] text-ink-500">{p.resultDesc}</p>}
                      {p.checkoutRequestId && <p className="mt-0.5 break-all font-mono text-[10px] text-ink-400">CheckoutRequestID: {p.checkoutRequestId}</p>}
                    </div>
                    {(p.provider === "MPESA" || p.provider === "INSTALLMENT") && ["INITIATED", "AWAITING_CONFIRMATION"].includes(p.status) && (
                      <ActionButton action={queryMpesaStatusAction} payload={{ paymentId: p.id }} label="Query M-Pesa status" variant="outline" size="sm" className="shrink-0" />
                    )}
                  </li>
                ))}
              </ul>
            )}

            {!paid && !terminal && (
              <div className="border-t border-ink-100 bg-ink-50/40 p-5">
                {isCodOrder ? (
                  <div className="space-y-4">
                    <div>
                      <h3 className="mb-1 text-sm font-extrabold text-ink-900">Cash on delivery</h3>
                      {awaitingCodCall ? (
                        <p className="text-xs text-ink-500">Confirm by phone/WhatsApp that the customer wants the order, then release it to fulfilment. Payment is collected on delivery.</p>
                      ) : codPaymentCollected ? (
                        <p className="text-xs font-semibold text-emerald-700">Cash collected — payment is settled.</p>
                      ) : (
                        <p className="text-xs text-ink-500">
                          This COD order has been released for fulfilment. The payment will be marked collected automatically when the order is delivered, or finance can record it early below.
                        </p>
                      )}
                    </div>
                    {awaitingCodCall && (
                      <ActionButton
                        action={confirmCodOrderAction}
                        payload={{ orderId: order.id }}
                        label="Confirm COD order"
                        variant="primary"
                        size="sm"
                        confirm="Confirm this COD order and release it for fulfilment?"
                      />
                    )}
                    {!awaitingCodCall && !codPaymentCollected && (
                      <details className="rounded-xl border border-ink-100 bg-white p-3">
                        <summary className="cursor-pointer text-xs font-bold text-ink-700">Record payment collected early</summary>
                        <div className="mt-3 max-w-md">
                          <SchemaForm
                            action={confirmManualPaymentAction}
                            fields={[
                              { name: "orderId", type: "hidden", defaultValue: order.id },
                              { name: "reference", label: "Receipt reference", type: "text", required: true, placeholder: "e.g. COD receipt or M-Pesa code", full: true },
                              { name: "note", label: "Internal note (optional)", type: "text", full: true },
                            ]}
                            columns={1}
                            submitLabel="Confirm payment"
                            pendingText="Confirming…"
                            size="sm"
                          />
                        </div>
                      </details>
                    )}
                  </div>
                ) : plan ? (
                  <div className="max-w-xl">
                    <h3 className="mb-1 text-sm font-extrabold text-ink-900">Record installment payment</h3>
                    <p className="mb-3 text-xs text-ink-500">
                      Lipa Mdogo Mdogo plan.{" "}
                      {nextInstallment
                        ? `Next unpaid: ${nextInstallment.label} — ${formatKES(nextInstallment.amountCents)}. Record a verified M-Pesa receipt, bank transfer or cash payment for this installment.`
                        : "Every installment has been paid."}{" "}
                      The reference must be unique across the store.
                    </p>
                    {nextInstallment && (
                      <SchemaForm
                        action={recordInstallmentPaymentAction}
                        fields={[
                          { name: "orderId", type: "hidden", defaultValue: order.id },
                          { name: "reference", label: "Transaction reference", type: "text", required: true, placeholder: "e.g. QK47ABC123 or bank ref", full: true },
                          { name: "note", label: "Internal note (optional)", type: "text", full: true },
                        ]}
                        columns={1}
                        submitLabel={`Record ${formatKES(nextInstallment.amountCents)} installment`}
                        pendingText="Recording…"
                        size="sm"
                      />
                    )}
                  </div>
                ) : (
                  <div className="max-w-xl">
                    <h3 className="mb-1 text-sm font-extrabold text-ink-900">Confirm payment</h3>
                    <p className="mb-3 text-xs text-ink-500">Record a verified M-Pesa receipt code, bank transfer or cash payment. The reference must be unique across the store.</p>
                    <SchemaForm
                      action={confirmManualPaymentAction}
                      fields={[
                        { name: "orderId", type: "hidden", defaultValue: order.id },
                        { name: "reference", label: "Transaction reference", type: "text", required: true, placeholder: "e.g. QK47ABC123 or bank ref", full: true },
                        { name: "note", label: "Internal note (optional)", type: "text", full: true },
                      ]}
                      columns={1}
                      submitLabel="Confirm payment"
                      pendingText="Confirming…"
                      size="sm"
                    />
                  </div>
                )}
              </div>
            )}
            {paid && order.confirmedPaymentAt && (
              <div className="flex items-center gap-2 border-t border-ink-100 bg-emerald-50/60 px-5 py-3 text-xs font-semibold text-emerald-800">
                <CheckCircle2 className="h-4 w-4" /> Payment confirmed {formatDate(order.confirmedPaymentAt, true)}
              </div>
            )}
          </section>

          {/* Refunds */}
          <section className="card overflow-hidden">
            <div className="border-b border-ink-100 px-5 py-4">
              <h2 className="text-base font-extrabold text-ink-900">Returns & refunds ({order.refunds.length})</h2>
              <p className="text-xs text-ink-500">Approve, reject or mark a refund as processed once the money has been sent back.</p>
            </div>
            {order.refunds.length === 0 ? (
              <p className="px-5 py-4 text-sm text-ink-500">No refund or return requests on this order.</p>
            ) : (
              <ul className="divide-y divide-ink-100">
                {order.refunds.map((r) => (
                  <li key={r.id} className="space-y-3 px-5 py-4">
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink-900">
                          {formatKES(r.amountCents)} <Badge tone={refundStatusTone[r.status]}>{refundStatusLabel[r.status]}</Badge>
                        </p>
                        <p className="mt-1 text-xs text-ink-600">{r.reason}</p>
                        <p className="mt-0.5 text-[11px] text-ink-400">
                          Requested {formatDate(r.createdAt, true)}
                          {r.processedAt ? ` · processed ${formatDate(r.processedAt, true)}` : ""}
                          {r.processedBy ? ` by ${r.processedBy.name}` : ""}
                        </p>
                      </div>
                      {r.status === "REQUESTED" && (
                        <div className="flex shrink-0 gap-2">
                          <ActionButton action={processRefundAction} payload={{ refundId: r.id, action: "APPROVE" }} label="Approve" variant="primary" size="sm" />
                          <ActionButton action={processRefundAction} payload={{ refundId: r.id, action: "REJECT" }} label="Reject" variant="outline" size="sm" confirm="Reject this refund request?" />
                        </div>
                      )}
                    </div>
                    {r.status === "APPROVED" && (
                      <div className="rounded-xl border border-ink-100 bg-ink-50/50 p-3">
                        <p className="mb-2 text-xs font-semibold text-ink-600">Send the money back (M-Pesa reversal / bank / cash), then record it here:</p>
                        <SchemaForm
                          action={processRefundFormAction}
                          fields={[
                            { name: "refundId", type: "hidden", defaultValue: r.id },
                            { name: "reference", label: "Refund reference", type: "text", placeholder: "e.g. M-Pesa reversal code", full: true },
                          ]}
                          columns={1}
                          submitLabel="Mark refund processed"
                          pendingText="Processing…"
                          size="sm"
                          variant="primary"
                        />
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Commissions */}
          {order.commissions.length > 0 && (
            <section className="card overflow-hidden">
              <div className="border-b border-ink-100 px-5 py-4">
                <h2 className="text-base font-extrabold text-ink-900">Reseller commissions ({order.commissions.length})</h2>
                <p className="text-xs text-ink-500">Accrued on this order. They clear after delivery + the return window, and reverse on cancel/refund.</p>
              </div>
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                    <tr>
                      <th className="px-5 py-3">Reseller</th>
                      <th className="px-3 py-3 text-right">Rate</th>
                      <th className="px-3 py-3 text-right">Amount</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Earned</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {order.commissions.map((c) => (
                      <tr key={c.id}>
                        <td className="px-5 py-3">
                          <p className="font-bold text-ink-900">{c.reseller.user.name}</p>
                          <p className="font-mono text-[11px] text-ink-500">{c.reseller.code}</p>
                        </td>
                        <td className="px-3 py-3 text-right text-ink-600">{c.rate}%</td>
                        <td className="px-3 py-3 text-right font-bold text-ink-900">{formatKES(c.amountCents)}</td>
                        <td className="px-3 py-3">
                          <Badge tone={commissionStatusTone[c.status]}>{commissionStatusLabel[c.status]}</Badge>
                        </td>
                        <td className="px-5 py-3 text-right text-xs text-ink-500">{formatDate(c.createdAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </div>

        {/* ── Right column ────────────────────────────────────────── */}
        <div className="space-y-6">
          {/* Customer & delivery */}
          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <UserIcon className="h-4 w-4 text-brand-600" /> Customer & delivery
            </h2>
            <dl className="mt-3 space-y-2.5 text-sm">
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Customer</dt>
                <dd className="font-bold text-ink-900">
                  {order.customerName ?? order.user?.name ?? "Guest checkout"}{" "}
                  {order.user ? <span className="ml-1 text-[11px] font-semibold text-ink-400">({order.user.role.toLowerCase().replace("_", " ")})</span> : null}
                </dd>
                {order.customerName && order.user?.name && order.customerName !== order.user.name && (
                  <dd className="text-xs text-ink-500">Account name: {order.user.name}</dd>
                )}
                <dd className="text-xs text-ink-600">{order.email}</dd>
                <dd className="mt-1 flex flex-wrap items-center gap-3 text-xs">
                  <a href={`tel:${order.phone}`} className="inline-flex items-center gap-1 font-bold text-brand-600 hover:underline">
                    <Phone className="h-3.5 w-3.5" /> {order.phone}
                  </a>
                  {waPhone && (
                    <a href={`https://wa.me/${waPhone}?text=${encodeURIComponent(`Hello, this is CHAP about your order ${order.orderNumber}.`)}`} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-emerald-700 hover:underline">
                      <WhatsAppIcon className="h-3.5 w-3.5" /> WhatsApp
                    </a>
                  )}
                </dd>
              </div>
              <div className="border-t border-ink-100 pt-2.5">
                <dt className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Delivery address</dt>
                <dd className="mt-0.5 flex items-start gap-1.5 text-ink-800">
                  <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" />
                  <span>
                    {order.addressText}
                    {order.estate ? `, ${order.estate}` : ""}, {order.town}, {order.county} County
                  </span>
                </dd>
                <dd className="mt-1 text-xs text-ink-500">Method: {order.deliveryMethod.toLowerCase().replace("_", " ")}</dd>
              </div>
              {order.notes && (
                <div className="border-t border-ink-100 pt-2.5">
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Customer notes</dt>
                  <dd className="mt-0.5 rounded-lg bg-amber-50 px-3 py-2 text-xs text-ink-800">{order.notes}</dd>
                </div>
              )}
              <div className="grid grid-cols-2 gap-2 border-t border-ink-100 pt-2.5 text-xs">
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Placed</dt>
                  <dd className="text-ink-700">{formatDate(order.placedAt, true)}</dd>
                </div>
                <div>
                  <dt className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Delivered</dt>
                  <dd className="text-ink-700">{order.deliveredAt ? formatDate(order.deliveredAt, true) : "—"}</dd>
                </div>
                {order.cancelledAt && (
                  <div>
                    <dt className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Cancelled</dt>
                    <dd className="text-ink-700">{formatDate(order.cancelledAt, true)}</dd>
                  </div>
                )}
              </div>
            </dl>
          </section>

          {/* Economics */}
          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <Banknote className="h-4 w-4 text-emerald-600" /> Order economics <span className="text-[10px] font-bold uppercase text-ink-400">private</span>
            </h2>
            <dl className="mt-3 space-y-1.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-600">Order total</dt>
                <dd className="font-semibold text-ink-900">{formatKES(order.totalCents)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-600">Cost of goods</dt>
                <dd className="font-semibold text-ink-900">− {formatKES(order.costCents)}</dd>
              </div>
              <div className="flex justify-between border-t border-ink-100 pt-1.5">
                <dt className="font-bold text-ink-800">Gross profit</dt>
                <dd className={`font-extrabold ${grossProfitCents >= 0 ? "text-emerald-700" : "text-red-600"}`}>{formatKES(grossProfitCents)}</dd>
              </div>
              <div className="flex justify-between text-xs">
                <dt className="text-ink-500">Reseller commissions ({commissionsCents > 0 ? `${order.commissions.length} lines` : "none"})</dt>
                <dd className="font-semibold text-ink-700">− {formatKES(commissionsCents)}</dd>
              </div>
              <div className="flex justify-between text-xs">
                <dt className="text-ink-500">Est. payment fees ({settings.paymentFeePct}%)</dt>
                <dd className="font-semibold text-ink-700">− {formatKES(paymentFeeCents)}</dd>
              </div>
              <div className="flex justify-between border-t border-ink-100 pt-1.5">
                <dt className="font-bold text-ink-800">Contribution profit</dt>
                <dd className={`font-extrabold ${contributionCents >= 0 ? "text-emerald-700" : "text-red-600"}`}>{formatKES(contributionCents)}</dd>
              </div>
            </dl>
            <p className="mt-2 text-[11px] text-ink-400">Estimate excludes delivery subsidy and loyalty costs. Realised settlements and payouts are tracked in Finance.</p>
          </section>

          {/* Fulfilment controls */}
          {!terminal && (
            <section className="card p-5">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
                <Truck className="h-4 w-4 text-brand-600" /> Fulfilment controls
              </h2>

              {nextStatuses.length > 0 && (
                <div className="mt-3">
                  <p className="mb-2 text-xs font-bold uppercase tracking-wide text-ink-400">Update status</p>
                  <div className="flex flex-wrap gap-2">
                    {nextStatuses.map((n) => (
                      <ActionButton
                        key={n.status}
                        action={updateOrderStatusAction}
                        payload={{ orderId: order.id, status: n.status }}
                        label={n.label}
                        variant={n.variant ?? "outline"}
                        size="sm"
                        confirm={n.confirm}
                      />
                    ))}
                  </div>
                </div>
              )}

              <div className="mt-5 border-t border-ink-100 pt-4">
                <p className="mb-1 text-xs font-bold uppercase tracking-wide text-ink-400">Record a shipment</p>
                <p className="mb-3 text-[11px] text-ink-500">Assign a courier and tracking number. Attach it to a supplier sub-order to update that sub-order to dispatched.</p>
                <SchemaForm
                  action={addShipmentAction}
                  columns={1}
                  fields={[
                    { name: "orderId", type: "hidden", defaultValue: order.id },
                    {
                      name: "subOrderId",
                      label: "Applies to",
                      type: "select",
                      options: [
                        { value: "", label: "Whole order / CHAP stock" },
                        ...activeSubOrders.map((s) => ({ value: s.id, label: `${s.supplier.businessName} (${subOrderStatusLabel[s.status]})` })),
                      ],
                    },
                    { name: "courierName", label: "Courier name", type: "text", required: true, placeholder: "e.g. Fargo Courier, Speedaf, own rider" },
                    { name: "trackingNumber", label: "Tracking number (optional)", type: "text" },
                  ]}
                  submitLabel="Add shipment"
                  pendingText="Saving…"
                  size="sm"
                  variant="primary"
                  resetOnSuccess
                />
              </div>

              <div className="mt-5 border-t border-ink-100 pt-4">
                <details className="group">
                  <summary className="cursor-pointer text-xs font-bold uppercase tracking-wide text-red-600 hover:text-red-700">Cancel this order</summary>
                  <div className="mt-3">
                    <p className="mb-2 text-[11px] text-ink-500">
                      Cancels unfulfilled items, restores reserved stock, reverses commissions and creates a refund request if the order was paid.
                    </p>
                    <SchemaForm
                      action={cancelOrderAction}
                      columns={1}
                      fields={[
                        { name: "orderId", type: "hidden", defaultValue: order.id },
                        { name: "reason", label: "Reason for cancelling", type: "text", required: true, placeholder: "Customer requested cancellation" },
                      ]}
                      submitLabel="Cancel order"
                      pendingText="Cancelling…"
                      size="sm"
                      variant="outline"
                    />
                  </div>
                </details>
              </div>
            </section>
          )}

          {/* Shipments */}
          <section className="card overflow-hidden">
            <div className="border-b border-ink-100 px-5 py-4">
              <h2 className="text-base font-extrabold text-ink-900">Shipments ({order.shipments.length})</h2>
            </div>
            {order.shipments.length === 0 ? (
              <div className="p-5">
                <EmptyState icon={<Package className="h-5 w-5" />} title="No shipments recorded" description="Add a shipment once the order leaves the warehouse or supplier." />
              </div>
            ) : (
              <ul className="divide-y divide-ink-100">
                {order.shipments.map((s) => (
                  <li key={s.id} className="px-5 py-3 text-sm">
                    <p className="flex items-center justify-between gap-2 font-bold text-ink-900">
                      <span>{s.courierName}</span>
                      <Badge tone={s.status === "delivered" ? "success" : "accent"}>{s.status.replace(/_/g, " ")}</Badge>
                    </p>
                    <p className="mt-0.5 text-xs text-ink-500">
                      {s.trackingNumber ? <span className="font-mono">{s.trackingNumber} · </span> : null}
                      shipped {formatDate(s.shippedAt, true)}
                      {s.deliveredAt ? ` · delivered ${formatDate(s.deliveredAt, true)}` : ""}
                    </p>
                    {s.proofUrl && (
                      <a href={s.proofUrl} target="_blank" rel="noopener noreferrer" className="mt-1 inline-block text-xs font-bold text-brand-600 hover:underline">
                        View proof of delivery →
                      </a>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5 text-xs leading-relaxed text-ink-500">
            <p className="flex items-center gap-1.5 font-bold text-ink-700">
              <Clock className="h-3.5 w-3.5" /> Order timeline
            </p>
            <ul className="mt-2 space-y-1">
              <li>Placed: {formatDate(order.placedAt, true)}</li>
              <li>Payment confirmed: {order.confirmedPaymentAt ? formatDate(order.confirmedPaymentAt, true) : "pending"}</li>
              <li>Delivered: {order.deliveredAt ? formatDate(order.deliveredAt, true) : "—"}</li>
              <li>Last update: {formatDate(order.updatedAt, true)}</li>
            </ul>
            <Link href={`/track?order=${order.orderNumber}`} className="mt-3 inline-flex items-center gap-1 font-bold text-brand-600 hover:underline">
              <RotateCcw className="h-3 w-3" /> Open customer tracking view
            </Link>
          </section>
        </div>
      </div>
    </div>
  );
}

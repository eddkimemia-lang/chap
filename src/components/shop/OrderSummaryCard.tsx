import { MapPin, Phone, Mail, Truck, CreditCard, User as UserIcon } from "lucide-react";
import type { OrderFull } from "@/modules/orders/service";
import { DELIVERY_METHOD_LABEL } from "@/modules/delivery/service";
import { formatKES } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { paymentStatusLabel, paymentStatusTone } from "@/lib/status";
import { Badge } from "@/components/ui/Badge";

const PAYMENT_METHOD_LABEL: Record<string, string> = {
  MPESA: "M-Pesa",
  COD: "pay on delivery",
  MANUAL: "bank / manual transfer",
  CARD: "card",
  INSTALLMENT: "Lipa Mdogo Mdogo",
};

function paymentSummary(order: OrderFull) {
  // Lipa Mdogo Mdogo plans have many payments — summarise the plan itself.
  const plan = order.installmentPlan;
  if (plan) {
    const totalDue = plan.depositCents + plan.financedCents;
    if (order.paymentStatus === "PAID" || order.paymentStatus === "PARTIALLY_REFUNDED" || order.paymentStatus === "REFUNDED" || plan.status === "COMPLETED") {
      return {
        paid: true,
        text: `Paid via Lipa Mdogo Mdogo · ${formatKES(plan.paidCents)} in ${plan.installmentCount + 1} payments${plan.completedAt ? ` · completed ${formatDate(plan.completedAt, true)}` : ""}`,
      };
    }
    if (plan.status === "CANCELLED") {
      return {
        paid: false,
        text: plan.paidCents > 0 ? `Plan cancelled · ${formatKES(plan.paidCents)} paid — refund pending` : "Plan cancelled before any payment was made.",
      };
    }
    const remaining = Math.max(0, totalDue - plan.paidCents);
    const next = plan.installments.find((i) => i.status === "PENDING");
    return {
      paid: false,
      text: next
        ? `Lipa Mdogo Mdogo · ${formatKES(plan.paidCents)} of ${formatKES(totalDue)} paid · next: ${next.label} — ${formatKES(next.amountCents)} · ${formatKES(remaining)} remaining`
        : `Lipa Mdogo Mdogo · ${formatKES(plan.paidCents)} of ${formatKES(totalDue)} paid`,
    };
  }

  const paid = order.payments.find((p) => p.status === "PAID");
  const latest = order.payments[0];
  if (paid && (order.paymentStatus === "PAID" || order.paymentStatus === "PARTIALLY_REFUNDED" || order.paymentStatus === "REFUNDED")) {
    const method = PAYMENT_METHOD_LABEL[paid.provider] ?? paid.provider.toLowerCase();
    return {
      paid: true,
      text: `Paid via ${method}${paid.reference ? ` · Ref ${paid.reference}` : ""}${paid.confirmedAt ? ` · ${formatDate(paid.confirmedAt, true)}` : ""}`,
    };
  }
  if (order.status === "CANCELLED" || order.status === "RETURNED") {
    return { paid: false, text: "No pending payment — this order is closed." };
  }
  if (latest?.provider === "COD") {
    return { paid: false, text: "Pay on delivery — pay when your order arrives." };
  }
  if (latest?.provider === "MPESA" && latest.status === "INITIATED") {
    return { paid: false, text: "M-Pesa request sent — waiting for your PIN confirmation on your phone." };
  }
  if (latest?.provider === "MPESA" && latest.status === "FAILED") {
    return { paid: false, text: `M-Pesa payment not completed${latest.resultDesc ? ` (${latest.resultDesc})` : ""}. You can retry on the payment page.` };
  }
  return { paid: false, text: "Awaiting payment confirmation." };
}

export function OrderSummaryCard({ order, title = "Order summary" }: { order: OrderFull; title?: string }) {
  const payment = paymentSummary(order);
  return (
    <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
      <h2 className="text-base font-extrabold text-ink-900">{title}</h2>

      <ul className="mt-3 space-y-3">
        {order.items.map((it) => (
          <li key={it.id} className="flex items-center gap-3">
            <span className="relative h-14 w-14 shrink-0 overflow-hidden rounded-xl border border-ink-100 bg-ink-50">
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={it.imageUrl ?? "/products/placeholder.svg"} alt={it.name} className="h-full w-full object-cover" />
              <span className="absolute right-0 top-0 grid h-5 min-w-5 place-items-center rounded-bl-lg bg-ink-900 px-1 text-[10px] font-bold text-white">
                {it.quantity}
              </span>
            </span>
            <div className="min-w-0 flex-1">
              <p className="line-clamp-2 text-xs font-bold leading-snug text-ink-800">{it.name}</p>
              <p className="mt-0.5 text-[11px] text-ink-400">
                {it.quantity} × {formatKES(it.unitPriceCents)}
              </p>
            </div>
            <span className="text-xs font-bold text-ink-900">{formatKES(it.totalCents)}</span>
          </li>
        ))}
      </ul>

      <div className="mt-4 space-y-2 border-t border-ink-100 pt-4 text-sm">
        <div className="flex justify-between text-ink-600">
          <span>Subtotal</span>
          <span className="font-semibold text-ink-900">{formatKES(order.subtotalCents)}</span>
        </div>
        {order.discountCents > 0 && (
          <div className="flex justify-between text-emerald-700">
            <span>Coupon{order.couponCode ? ` (${order.couponCode})` : ""}</span>
            <span className="font-semibold">−{formatKES(order.discountCents)}</span>
          </div>
        )}
        {order.pointsRedeemedCents > 0 && (
          <div className="flex justify-between text-emerald-700">
            <span>Loyalty points ({order.pointsRedeemed.toLocaleString()})</span>
            <span className="font-semibold">−{formatKES(order.pointsRedeemedCents)}</span>
          </div>
        )}
        <div className="flex justify-between text-ink-600">
          <span>Delivery ({DELIVERY_METHOD_LABEL[order.deliveryMethod]})</span>
          <span className="font-semibold text-ink-900">{order.deliveryFeeCents === 0 ? <span className="text-emerald-700">FREE</span> : formatKES(order.deliveryFeeCents)}</span>
        </div>
        <div className="flex items-baseline justify-between border-t border-ink-100 pt-3">
          <span className="font-bold text-ink-700">Total</span>
          <span className="text-2xl font-black tracking-tight text-ink-900">{formatKES(order.totalCents)}</span>
        </div>
      </div>

      {(order.payments.length > 0 || order.installmentPlan) && (
        <div className="mt-4 rounded-xl border border-ink-100 bg-ink-50/60 px-3.5 py-3 text-xs text-ink-600">
          <div className="flex items-center justify-between gap-2">
            <span className="inline-flex items-center gap-1.5 font-bold uppercase tracking-wide text-ink-400">
              <CreditCard className="h-3.5 w-3.5" /> Payment
            </span>
            <Badge tone={paymentStatusTone[order.paymentStatus]}>{paymentStatusLabel[order.paymentStatus]}</Badge>
          </div>
          <p className={payment.paid ? "mt-1.5 font-semibold text-emerald-800" : "mt-1.5"}>{payment.text}</p>
        </div>
      )}

      <div className="mt-4 space-y-2 border-t border-ink-100 pt-4 text-xs text-ink-600">
        <p className="flex items-start gap-2">
          <Truck className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" />
          <span>
            <strong className="text-ink-800">{DELIVERY_METHOD_LABEL[order.deliveryMethod]}</strong> — {order.town}, {order.county}
            {order.estate ? `, ${order.estate}` : ""}
            <br />
            {order.addressText}
          </span>
        </p>
        {order.customerName && (
          <p className="flex items-center gap-2">
            <UserIcon className="h-3.5 w-3.5 shrink-0 text-ink-400" /> <strong className="text-ink-800">{order.customerName}</strong>
          </p>
        )}
        <p className="flex items-center gap-2">
          <Phone className="h-3.5 w-3.5 shrink-0 text-ink-400" /> {order.phone}
        </p>
        <p className="flex items-center gap-2">
          <Mail className="h-3.5 w-3.5 shrink-0 text-ink-400" /> {order.email}
        </p>
        {order.notes && (
          <p className="flex items-start gap-2">
            <MapPin className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ink-400" /> Note: {order.notes}
          </p>
        )}
      </div>
    </div>
  );
}

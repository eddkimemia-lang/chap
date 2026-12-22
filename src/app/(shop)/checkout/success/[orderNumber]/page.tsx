import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Clock, CreditCard, PackageSearch, Search, ShoppingBag, Smartphone, XCircle } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { formatKES } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { hasOrderAccess } from "@/lib/order-access";
import { getOrderFull } from "@/modules/orders/service";
import { lipaPlanTotals } from "@/modules/installments/plans";
import { OrderSummaryCard } from "@/components/shop/OrderSummaryCard";
import { InstallmentPlanCard } from "@/components/shop/InstallmentPlanCard";
import { OrderDocumentActions } from "@/components/shop/OrderDocumentActions";
import { OrderProgress } from "@/components/shop/OrderProgress";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { buttonClasses } from "@/components/ui/Button";
import { formatWhatsAppNumber, whatsappUrl } from "@/lib/whatsapp";
import { Badge } from "@/components/ui/Badge";
import { orderStatusLabel, orderStatusTone, paymentStatusLabel, paymentStatusTone } from "@/lib/status";

export const metadata: Metadata = {
  title: "Order Confirmation",
  robots: { index: false, follow: false },
};

type Props = { params: Promise<{ orderNumber: string }> };

export default async function OrderSuccessPage({ params }: Props) {
  const { orderNumber } = await params;
  const order = await getOrderFull(orderNumber.trim().toUpperCase());
  const user = await getSessionUser();

  if (!order || !(await hasOrderAccess(order.orderNumber, user?.id ?? null, order.userId))) {
    return (
      <div className="container-chap py-12">
        <div className="mx-auto max-w-md rounded-3xl border border-ink-100 bg-white p-8 text-center shadow-card">
          <div className="mx-auto grid h-14 w-14 place-items-center rounded-2xl bg-ink-100 text-ink-500">
            <XCircle className="h-7 w-7" />
          </div>
          <h1 className="mt-4 text-xl font-extrabold text-ink-900">We couldn&apos;t find that order</h1>
          <p className="mt-2 text-sm text-ink-500">Track your order using your order number and the email or phone number used at checkout.</p>
          <Link href={`/track?order=${encodeURIComponent(orderNumber.toUpperCase())}`} className={buttonClasses("primary", "md", "mt-5")}>
            <Search className="h-4 w-4" /> Track order
          </Link>
        </div>
      </div>
    );
  }

  const settings = await getSettings();
  const isPaid = order.paymentStatus === "PAID";
  const codPayment = order.payments.find((p) => p.provider === "COD");
  const isCod = !!codPayment && !isPaid;
  const plan = order.installmentPlan;
  const planActive = !!plan && plan.status === "ACTIVE" && !isPaid;
  const planTotals = plan ? lipaPlanTotals(plan) : null;
  const awaitingPayment = !isPaid && !isCod && !planActive;

  let title = "Order placed!";
  let subtitle = "We've received your order.";
  if (isPaid) {
    title = "Payment received. Thank you!";
    subtitle = plan
      ? `Your Lipa Mdogo Mdogo plan is fully paid (${formatKES(plan.paidCents)}). Your order is now being processed.`
      : "Your payment is confirmed and your order is now being processed.";
  } else if (planActive && plan && planTotals) {
    const next = planTotals.nextDue;
    title = plan.paidCents > 0 ? "Lipa Mdogo Mdogo — payment received!" : "Lipa Mdogo Mdogo plan active";
    subtitle =
      next != null
        ? `You've paid ${formatKES(plan.paidCents)} of ${formatKES(planTotals.totalDueCents)}. Next: ${next.label} — ${formatKES(next.amountCents)} due ${formatDate(next.dueAt)}. We'll reserve your items until the plan is fully paid.`
        : `You've paid ${formatKES(plan.paidCents)} of ${formatKES(planTotals.totalDueCents)}.`;
  } else if (isCod) {
    title = "Order confirmed!";
    subtitle = `Your order is placed. Please have ${formatKES(order.totalCents)} ready when your order arrives — pay cash or M-Pesa to the rider.`;
  } else if (awaitingPayment) {
    title = "Order placed — payment pending";
    subtitle = "Your items are reserved, but we can't start processing until payment is confirmed.";
  }

  const trackUrl = `/track?order=${encodeURIComponent(order.orderNumber)}`;
  const whatsappOrderMessage = [
    `Hi CHAP! I've placed order ${order.orderNumber}.`,
    "",
    ...order.items.map((it, i) => `${i + 1}. ${it.quantity} × ${it.name} — ${formatKES(it.totalCents)}`),
    "",
    `Total: ${formatKES(order.totalCents)}`,
    `Deliver to: ${order.town}, ${order.county}${order.estate ? `, ${order.estate}` : ""}`,
    `Phone: ${order.phone}`,
    "",
    "Please confirm my order and delivery.",
  ].join("\n");
  const whatsappOrderUrl = whatsappUrl(settings.whatsappNumber, whatsappOrderMessage);

  return (
    <div className="container-chap py-8 sm:py-10">
      <div className="mx-auto max-w-5xl">
        {/* Header */}
        <div className="rounded-3xl border border-ink-100 bg-white p-6 shadow-card sm:p-8">
          <div className="flex flex-col items-start gap-4 sm:flex-row sm:items-center">
            <span
              className={
                awaitingPayment || planActive
                  ? "grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-amber-100 text-amber-700"
                  : "grid h-14 w-14 shrink-0 place-items-center rounded-2xl bg-emerald-100 text-emerald-700"
              }
            >
              {awaitingPayment || planActive ? <Clock className="h-7 w-7" /> : isCod ? <ShoppingBag className="h-7 w-7" /> : <CheckCircle2 className="h-7 w-7" />}
            </span>
            <div className="min-w-0 flex-1">
              <h1 className="text-2xl font-black tracking-tight text-ink-900 sm:text-3xl">{title}</h1>
              <p className="mt-1 text-sm text-ink-600 sm:text-base">{subtitle}</p>
              <p className="mt-1 text-xs text-ink-400">
                Order <strong className="text-ink-700">{order.orderNumber}</strong> · placed {formatDate(order.createdAt, true)}
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Badge tone={orderStatusTone[order.status]}>{orderStatusLabel[order.status]}</Badge>
              <Badge tone={paymentStatusTone[order.paymentStatus]}>{paymentStatusLabel[order.paymentStatus]}</Badge>
            </div>
          </div>

          {awaitingPayment && (
            <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-amber-900">
                <strong>Complete your payment of {formatKES(order.totalCents)}</strong> to start processing. You can pay with M-Pesa or by bank transfer.
              </p>
              <Link href={`/checkout/pay/${order.orderNumber}`} className={buttonClasses("primary", "md", "shrink-0")}>
                <Smartphone className="h-4 w-4" /> Pay now
              </Link>
            </div>
          )}

          {planActive && plan && planTotals?.nextDue && (
            <div className="mt-5 flex flex-col gap-3 rounded-2xl border border-brand-200 bg-brand-50 p-4 sm:flex-row sm:items-center sm:justify-between">
              <p className="text-sm text-brand-900">
                <strong>
                  {planTotals.nextDue.sequence === 0
                    ? `Pay your ${formatKES(planTotals.nextDue.amountCents)} deposit today`
                    : `Next installment: ${formatKES(planTotals.nextDue.amountCents)} (${planTotals.nextDue.label})`}
                </strong>{" "}
                — {planTotals.overdue.length > 0 ? "overdue, please pay now" : `due ${formatDate(planTotals.nextDue.dueAt)}`}. Pay via M-Pesa STK Push in seconds.
              </p>
              <Link href={`/checkout/pay/${order.orderNumber}`} className={buttonClasses("primary", "md", "shrink-0")}>
                <Smartphone className="h-4 w-4" /> {planTotals.nextDue.sequence === 0 ? "Pay deposit" : "Pay installment"}
              </Link>
            </div>
          )}

          {isCod && order.requiresConfirmation && (
            <div className="mt-5 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
              <strong>One quick step:</strong> pay-on-delivery orders of {formatKES(settings.codHighRiskCents)} or more need a phone confirmation before dispatch.
              Our team will call you on <strong>{order.phone}</strong> shortly.
            </div>
          )}

          {isCod && !order.requiresConfirmation && (
            <div className="mt-5 rounded-2xl border border-sky-200 bg-sky-50 p-4 text-sm text-sky-900">
              <strong>Pay on delivery:</strong> have {formatKES(order.totalCents)} ready (cash or M-Pesa to the rider) when your order arrives. We&apos;ll send
              delivery updates by email and SMS.
            </div>
          )}

          <div className="mt-6 border-t border-ink-100 pt-5">
            <OrderProgress status={order.status} isCod={isCod} />
          </div>
        </div>

        {plan && (
          <InstallmentPlanCard
            plan={plan}
            orderNumber={order.orderNumber}
            title="Your Lipa Mdogo Mdogo plan"
            payHref={planActive ? `/checkout/pay/${order.orderNumber}` : null}
            className="mt-6"
          />
        )}

        <div className="mt-6 grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="space-y-5">
            {/* Next steps */}
            <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
              <h2 className="text-base font-extrabold text-ink-900">What happens next</h2>
              <ul className="mt-4 space-y-3.5 text-sm text-ink-600">
                <li className="flex gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                    <CreditCard className="h-4 w-4" />
                  </span>
                  <span>
                    <strong className="block text-ink-900">{isPaid ? "Payment confirmed" : isCod ? "Pay on delivery" : planActive ? "Lipa Mdogo Mdogo installments" : "Payment verification"}</strong>
                    {isPaid
                      ? "We've matched your payment to this order. A receipt is available from our support team."
                      : isCod
                        ? `Pay ${formatKES(order.totalCents)} on delivery (cash or M-Pesa to the rider) when your order arrives. Please check your items before paying.`
                        : planActive && plan
                          ? `Pay ${formatKES(planTotals?.remainingCents ?? 0)} in ${plan.installmentCount} weekly M-Pesa installments from this page. We pack and dispatch as soon as the final installment clears.`
                          : "Once your payment is received, our finance team confirms it and your order moves to processing."}
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                    <PackageSearch className="h-4 w-4" />
                  </span>
                  <span>
                    <strong className="block text-ink-900">Packing &amp; dispatch</strong>
                    We&apos;ll send you an email and SMS when your order is shipped, including any tracking details. Delivery: {order.deliveryMethod === "PICKUP" ? "pickup point collection" : order.deliveryMethod === "COURIER" ? "courier to your town" : "doorstep delivery"} in {order.town}, {order.county}.
                  </span>
                </li>
                <li className="flex gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-brand-50 text-brand-600">
                    <Search className="h-4 w-4" />
                  </span>
                  <span>
                    <strong className="block text-ink-900">Track anytime</strong>
                    Use your order number and email/phone on the tracking page. Need help? WhatsApp us on {formatWhatsAppNumber(settings.whatsappNumber)}.
                  </span>
                </li>
              </ul>
              <div className="mt-5 flex flex-wrap gap-2">
                <Link href={trackUrl} className={buttonClasses("primary", "md")}>
                  <Search className="h-4 w-4" /> Track order
                </Link>
                <a
                  href={whatsappOrderUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className={buttonClasses("outline", "md", "!border-[#25D366]/60 !text-[#0B7A3E] hover:!bg-[#25D366]/10")}
                >
                  <WhatsAppIcon className="h-4 w-4 text-[#25D366]" /> Send order to WhatsApp
                </a>
                {user && order.userId === user.id && (
                  <Link href={`/account/orders/${order.orderNumber}`} className={buttonClasses("outline", "md")}>
                    View in my account
                  </Link>
                )}
                <Link href="/products" className={buttonClasses("outline", "md")}>
                  Continue shopping
                </Link>
              </div>
            </div>

            <div className="rounded-2xl border border-dashed border-ink-200 bg-ink-50/50 p-5 text-xs text-ink-500">
              <strong className="text-ink-700">Keep your order number safe:</strong> {order.orderNumber}. You&apos;ll need it with your email or phone to track
              this order. A confirmation email has been sent to {order.email}.
            </div>
          </div>

          <aside>
            <OrderSummaryCard order={order} title="Your order" />
            <OrderDocumentActions
              orderNumber={order.orderNumber}
              email={order.email}
              isPaid={isPaid || plan?.status === "COMPLETED"}
              className="mt-6"
            />
          </aside>
        </div>
      </div>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { Building2, ChevronRight, Clock, Headphones, Search, ShieldCheck, XCircle } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { whatsappUrl } from "@/lib/whatsapp";
import { getSessionUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { formatKES } from "@/lib/money";
import { hasOrderAccess } from "@/lib/order-access";
import { getOrderFull } from "@/modules/orders/service";
import { MPESA_SIM_PREFIX, getMpesaAvailability } from "@/modules/payments/mpesa";
import { lipaPlanTotals } from "@/modules/installments/plans";
import { MpesaPayPanel } from "@/components/shop/MpesaPayPanel";
import { InstallmentPayPanel } from "@/components/shop/InstallmentPayPanel";
import { InstallmentPlanCard } from "@/components/shop/InstallmentPlanCard";
import { OrderSummaryCard } from "@/components/shop/OrderSummaryCard";
import { OrderDocumentActions } from "@/components/shop/OrderDocumentActions";
import { buttonClasses } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Misc";

export const metadata: Metadata = {
  title: "Complete Payment",
  robots: { index: false, follow: false },
};

type Props = { params: Promise<{ orderNumber: string }> };

export default async function PayOrderPage({ params }: Props) {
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
          <p className="mt-2 text-sm text-ink-500">
            This order isn&apos;t linked to this browser session. If you placed it as a guest on another device, track it with your order number and
            email or phone number.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-2">
            <Link href={`/track?order=${encodeURIComponent(orderNumber.toUpperCase())}`} className={buttonClasses("primary", "md")}>
              <Search className="h-4 w-4" /> Track order
            </Link>
            <Link href="/products" className={buttonClasses("outline", "md")}>
              Continue shopping
            </Link>
          </div>
        </div>
      </div>
    );
  }

  if (order.paymentStatus === "PAID") redirect(`/checkout/success/${order.orderNumber}`);

  const [settings, mpesa] = await Promise.all([getSettings(), Promise.resolve(getMpesaAvailability())]);
  const mpesaEnabled = mpesa.enabled;
  const simulatedPending =
    mpesa.simulated &&
    order.payments.some(
      (p) => (p.provider === "MPESA" || p.provider === "INSTALLMENT") && p.status === "INITIATED" && p.checkoutRequestId?.startsWith(MPESA_SIM_PREFIX),
    );
  const plan = order.installmentPlan;
  const planActive = !!plan && plan.status === "ACTIVE";
  const planTotals = plan ? lipaPlanTotals(plan) : null;
  const totalDueCents = plan ? plan.depositCents + plan.financedCents : order.totalCents;
  const planNext = planActive ? plan.installments.find((i) => i.status === "PENDING") ?? null : null;
  const cancelled = order.status === "CANCELLED" || order.status === "RETURNED";
  const waSupportUrl = whatsappUrl(
    settings.whatsappNumber,
    `Hi CHAP, I need help paying for order ${order.orderNumber} (${formatKES(totalDueCents)}).`,
  );
  const mailUrl = `mailto:${settings.supportEmail}?subject=${encodeURIComponent(`Payment for order ${order.orderNumber}`)}`;

  return (
    <div className="container-chap py-6 sm:py-8">
      <nav className="mb-2 flex flex-wrap items-center gap-1.5 text-xs text-ink-500" aria-label="Checkout progress">
        <Link href="/cart" className="hover:text-brand-600">
          Cart
        </Link>
        <ChevronRight className="h-3.5 w-3.5 text-ink-300" />
        <span>Delivery &amp; payment</span>
        <ChevronRight className="h-3.5 w-3.5 text-ink-300" />
        <span className="font-bold text-ink-900">Pay for order</span>
      </nav>

      <div className="mb-6">
        <h1 className="text-2xl font-black tracking-tight text-ink-900 sm:text-3xl">
          {planActive ? "Lipa Mdogo Mdogo — pay small small" : "Complete your payment"}
        </h1>
        <p className="mt-1 text-sm text-ink-500">
          Order <strong className="text-ink-800">{order.orderNumber}</strong> · Total due{" "}
          <strong className="text-ink-900">{formatKES(totalDueCents)}</strong>
          {plan && plan.interestCents > 0 ? ` (incl. ${formatKES(plan.interestCents)} interest)` : ""}.{" "}
          {plan && planTotals ? (
            <>
              <strong className="text-ink-800">{formatKES(plan.paidCents)}</strong> paid ·{" "}
              <strong className="text-ink-800">{formatKES(planTotals.remainingCents)}</strong> remaining. Your items are reserved while you pay.
            </>
          ) : (
            "Your items are reserved while you pay."
          )}
        </p>
      </div>

      {cancelled ? (
        <Notice tone="danger" title="This order is no longer active">
          Order {order.orderNumber} was {order.status === "CANCELLED" ? "cancelled" : "returned / refunded"} and can no longer be paid.{" "}
          <Link href="/products" className="font-bold underline">
            Continue shopping
          </Link>
          .
        </Notice>
      ) : plan ? (
        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="space-y-5">
            <InstallmentPayPanel
              orderNumber={order.orderNumber}
              totalDueCents={plan.depositCents + plan.financedCents}
              paidCents={plan.paidCents}
              nextItem={
                planNext
                  ? { id: planNext.id, sequence: planNext.sequence, label: planNext.label, amountCents: planNext.amountCents, dueAt: planNext.dueAt }
                  : null
              }
              initialPhone={order.phone}
              mpesaSimulated={mpesa.simulated}
              mpesaEnabled={mpesaEnabled}
              simulatedPending={simulatedPending}
            />

            <InstallmentPlanCard plan={plan} orderNumber={order.orderNumber} title="Your payment schedule" />

            <div className="rounded-2xl border border-ink-100 bg-ink-50/60 p-5">
              <h3 className="text-sm font-extrabold text-ink-900">Need a hand with your plan?</h3>
              <p className="mt-1 text-sm text-ink-600">
                Quote order <strong className="text-ink-800">{order.orderNumber}</strong> on WhatsApp or call{" "}
                <strong className="text-ink-800">{settings.supportPhone}</strong>. You can also pay any installment early from this page. Plans cancelled before
                dispatch receive a refund of everything you&apos;ve paid.
              </p>
              <div className="mt-3 flex flex-wrap gap-2">
                <a href={waSupportUrl} target="_blank" rel="noopener noreferrer" className={buttonClasses("primary", "md")}>
                  <WhatsAppIcon className="h-4 w-4" /> Chat on WhatsApp
                </a>
                <a href={mailUrl} className={buttonClasses("outline", "md")}>
                  Email support
                </a>
                <Link href={`/track?order=${encodeURIComponent(order.orderNumber)}`} className={buttonClasses("outline", "md")}>
                  Track order
                </Link>
              </div>
            </div>
          </div>

          <aside className="space-y-5">
            <div className="sticky top-below-header">
              <OrderSummaryCard order={order} />
            </div>
            <OrderDocumentActions
              orderNumber={order.orderNumber}
              email={order.email}
              isPaid={["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.paymentStatus) || plan?.status === "COMPLETED"}
            />
          </aside>
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
          <div className="space-y-5">
            <MpesaPayPanel
              orderNumber={order.orderNumber}
              totalCents={order.totalCents}
              initialPhone={order.phone}
              initialPaymentStatus={order.paymentStatus}
              mpesaEnabled={mpesaEnabled}
              mpesaSimulated={mpesa.simulated}
              simulatedPending={simulatedPending}
            />

            {/* Manual / bank transfer */}
            <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
              <div className="flex items-start gap-3">
                <span className="grid h-11 w-11 shrink-0 place-items-center rounded-2xl bg-ink-900 text-white">
                  <Building2 className="h-5 w-5" />
                </span>
                <div>
                  <h2 className="text-lg font-extrabold text-ink-900">Bank transfer / manual payment</h2>
                  <p className="mt-0.5 text-sm text-ink-500">
                    Prefer to pay via bank transfer, cheque or M-Pesa Paybill? Our finance team will guide you and confirm your payment manually.
                  </p>
                </div>
              </div>
              <ol className="mt-4 list-decimal space-y-2 pl-5 text-sm text-ink-600">
                <li>
                  Contact our team on WhatsApp or call <strong className="text-ink-800">{settings.supportPhone}</strong> and quote order number{" "}
                  <strong className="text-ink-800">{order.orderNumber}</strong>.
                </li>
                <li>
                  We&apos;ll share the official CHAP bank / Paybill details and confirm the exact amount:{" "}
                  <strong className="text-ink-800">{formatKES(order.totalCents)}</strong>.
                </li>
                <li>
                  Use <strong className="text-ink-800">{order.orderNumber}</strong> as the payment reference.
                </li>
                <li>Once payment is received, our finance team confirms it and your order moves to processing. You&apos;ll be notified by email and SMS.</li>
              </ol>
              <p className="mt-3 rounded-xl bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                Orders are only dispatched after payment is confirmed. CHAP will never ask for your M-Pesa PIN or send payment details from unofficial
                numbers.
              </p>
              <div className="mt-4 flex flex-wrap gap-2">
                <a href={waSupportUrl} target="_blank" rel="noopener noreferrer" className={buttonClasses("primary", "md")}>
                  <WhatsAppIcon className="h-4 w-4" /> Chat on WhatsApp
                </a>
                <a href={mailUrl} className={buttonClasses("outline", "md")}>
                  Email support
                </a>
              </div>
            </div>

            {/* What happens next */}
            <div className="rounded-2xl border border-ink-100 bg-ink-50/60 p-5">
              <h3 className="text-sm font-extrabold text-ink-900">What happens after payment?</h3>
              <ul className="mt-3 grid gap-2.5 text-sm text-ink-600 sm:grid-cols-3">
                <li className="flex gap-2">
                  <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                  <span>
                    <strong className="block text-ink-800">Payment confirmed</strong> Verified against the exact order amount.
                  </span>
                </li>
                <li className="flex gap-2">
                  <Clock className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                  <span>
                    <strong className="block text-ink-800">We pack &amp; dispatch</strong> You receive email/SMS updates at every step.
                  </span>
                </li>
                <li className="flex gap-2">
                  <Headphones className="mt-0.5 h-4 w-4 shrink-0 text-ink-500" />
                  <span>
                    <strong className="block text-ink-800">Need help?</strong> WhatsApp us with your order number any day of the week.
                  </span>
                </li>
              </ul>
            </div>
          </div>

          <aside className="space-y-5">
            <div className="sticky top-below-header">
              <OrderSummaryCard order={order} />
            </div>
            <OrderDocumentActions
              orderNumber={order.orderNumber}
              email={order.email}
              isPaid={["PAID", "PARTIALLY_REFUNDED", "REFUNDED"].includes(order.paymentStatus)}
            />
          </aside>
        </div>
      )}
    </div>
  );
}

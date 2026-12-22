import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, CalendarClock, ShieldCheck, ShoppingBag, Tag, Truck, Undo2 } from "lucide-react";
import { getCartSummary } from "@/modules/cart/service";
import { getSettings } from "@/lib/settings";
import { getTrendingProducts } from "@/modules/catalog/queries";
import { formatKES } from "@/lib/money";
import { LIPA_MIN_ORDER_CENTS, quoteLipaPlan } from "@/modules/installments/plans";
import { CartItems } from "@/components/shop/CartItems";
import { CouponForm } from "@/components/shop/CouponForm";
import { ProductRail } from "@/components/shop/ProductRail";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { buttonClasses } from "@/components/ui/Button";
import { whatsappUrl } from "@/lib/whatsapp";

export const metadata: Metadata = {
  title: "Your Cart",
  description: "Review your CHAP shopping cart and checkout securely with M-Pesa, Lipa Mdogo Mdogo weekly installments, pay on delivery or bank transfer. Delivered across all 47 Kenyan counties.",
  robots: { index: false, follow: true },
};

export default async function CartPage() {
  const [cart, settings] = await Promise.all([getCartSummary(), getSettings()]);

  if (cart.items.length === 0) {
    const trending = await getTrendingProducts(5);
    return (
      <div className="container-chap py-8 sm:py-12">
        <div className="mx-auto max-w-lg rounded-3xl border border-ink-100 bg-white p-8 text-center shadow-card sm:p-10">
          <div className="mx-auto grid h-16 w-16 place-items-center rounded-2xl bg-brand-50 text-brand-600">
            <ShoppingBag className="h-8 w-8" />
          </div>
          <h1 className="mt-4 text-2xl font-black tracking-tight text-ink-900">Your cart is empty</h1>
          <p className="mt-2 text-sm text-ink-500">
            Looks like you haven&apos;t added anything yet. Explore Super Deals and find something smart to buy.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-2.5">
            <Link href="/deals" className={buttonClasses("primary", "md")}>
              Shop Super Deals <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/products" className={buttonClasses("outline", "md")}>
              Browse all products
            </Link>
          </div>
        </div>
        <ProductRail title="Trending right now" subtitle="Popular picks other smart shoppers love" href="/products?sort=best_selling" products={trending} />
      </div>
    );
  }

  const estimatedTotal = Math.max(0, cart.subtotalCents - cart.couponDiscountCents);
  const threshold = settings.freeDeliveryThresholdCents;
  const remainingForFree = threshold > 0 && !cart.freeShipping ? Math.max(0, threshold - estimatedTotal) : 0;
  const progress = threshold > 0 ? Math.min(100, Math.round((estimatedTotal / threshold) * 100)) : 0;
  const lipaEligible = cart.items.every((i) => i.lipaEligible);
  const lipaQuote =
    lipaEligible && settings.lipaMdogoEnabled && estimatedTotal >= LIPA_MIN_ORDER_CENTS && (settings.lipaMdogoMaxCents <= 0 || estimatedTotal <= settings.lipaMdogoMaxCents)
      ? quoteLipaPlan(estimatedTotal, 8, settings.lipaMdogoDepositPct, settings.lipaMdogoInterestPct)
      : null;
  const whatsappOrderMessage = [
    "Hi CHAP! I'd like to order the items in my cart:",
    "",
    ...cart.items.map(
      (it, i) => `${i + 1}. ${it.quantity} × ${it.name}${it.variantName ? ` (${it.variantName})` : ""} — ${formatKES(it.lineTotalCents)}`,
    ),
    "",
    `Subtotal: ${formatKES(cart.subtotalCents)}`,
    ...(cart.couponDiscountCents > 0 ? [`Coupon${cart.couponCode ? ` (${cart.couponCode})` : ""}: −${formatKES(cart.couponDiscountCents)}`] : []),
    `Estimated total: ${formatKES(estimatedTotal)}`,
    "",
    "Please confirm delivery, payment options and availability.",
  ].join("\n");
  const whatsappOrderUrl = whatsappUrl(settings.whatsappNumber, whatsappOrderMessage);

  return (
    <div className="container-chap py-6 sm:py-8">
      <div className="mb-5 flex items-end justify-between gap-4">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-ink-900 sm:text-3xl">Shopping cart</h1>
          <p className="mt-1 text-sm text-ink-500">
            {cart.count} item{cart.count === 1 ? "" : "s"} in your cart
          </p>
        </div>
        <Link href="/products" className="hidden text-sm font-semibold text-brand-600 hover:text-brand-700 sm:inline-flex sm:items-center sm:gap-1">
          Continue shopping <ArrowRight className="h-4 w-4" />
        </Link>
      </div>

      <div className="grid gap-6 lg:grid-cols-[1fr_380px]">
        <div>
          <CartItems items={cart.items} />

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="flex items-center gap-2.5 rounded-2xl border border-ink-100 bg-white px-3.5 py-3 text-xs text-ink-600 shadow-card">
              <ShieldCheck className="h-5 w-5 shrink-0 text-emerald-600" />
              <span>
                <strong className="block text-ink-900">Secure checkout</strong> M-Pesa STK Push verified by Safaricom
              </span>
            </div>
            <div className="flex items-center gap-2.5 rounded-2xl border border-ink-100 bg-white px-3.5 py-3 text-xs text-ink-600 shadow-card">
              <Truck className="h-5 w-5 shrink-0 text-brand-600" />
              <span>
                <strong className="block text-ink-900">47 counties</strong> Doorstep, courier or pickup point
              </span>
            </div>
            <div className="flex items-center gap-2.5 rounded-2xl border border-ink-100 bg-white px-3.5 py-3 text-xs text-ink-600 shadow-card">
              <Undo2 className="h-5 w-5 shrink-0 text-ink-500" />
              <span>
                <strong className="block text-ink-900">{settings.returnWindowDays}-day returns</strong> Shop with confidence
              </span>
            </div>
          </div>
        </div>

        {/* Summary */}
        <aside>
          <div className="sticky top-below-header rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
            <h2 className="text-base font-extrabold text-ink-900">Order summary</h2>

            {threshold > 0 && !cart.freeShipping && (
              <div className="mt-3 rounded-xl bg-emerald-50 p-3">
                <p className="flex items-center gap-1.5 text-xs font-semibold text-emerald-800">
                  <Truck className="h-3.5 w-3.5" />
                  {remainingForFree > 0 ? (
                    <>
                      Add <strong>{formatKES(remainingForFree)}</strong> more for FREE delivery
                    </>
                  ) : (
                    <>You qualify for FREE delivery!</>
                  )}
                </p>
                <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-emerald-100">
                  <div className="h-full rounded-full bg-emerald-500 transition-all" style={{ width: `${progress}%` }} />
                </div>
              </div>
            )}

            <div className="mt-4 space-y-2.5 text-sm">
              <div className="flex justify-between text-ink-600">
                <span>Subtotal</span>
                <span className="font-semibold text-ink-900">{formatKES(cart.subtotalCents)}</span>
              </div>
              {cart.savingsCents > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span>Deal savings included</span>
                  <span className="font-semibold">−{formatKES(cart.savingsCents)}</span>
                </div>
              )}
              {cart.couponDiscountCents > 0 && (
                <div className="flex justify-between text-emerald-700">
                  <span className="inline-flex items-center gap-1">
                    <Tag className="h-3.5 w-3.5" /> Coupon ({cart.couponCode})
                  </span>
                  <span className="font-semibold">−{formatKES(cart.couponDiscountCents)}</span>
                </div>
              )}
              <div className="flex justify-between text-ink-600">
                <span>Delivery</span>
                <span className="text-xs font-medium text-ink-500">
                  {cart.freeShipping ? <span className="font-semibold text-emerald-700">FREE</span> : "Calculated at checkout"}
                </span>
              </div>
            </div>

            <div className="mt-3">
              <CouponForm appliedCode={cart.couponCode} invalidMessage={cart.couponMessage} />
            </div>

            <div className="mt-4 flex items-baseline justify-between border-t border-ink-100 pt-4">
              <span className="text-sm font-bold text-ink-700">Estimated total</span>
              <span className="text-2xl font-black tracking-tight text-ink-900">{formatKES(estimatedTotal)}</span>
            </div>
            <p className="mt-1 text-[11px] text-ink-400">Delivery fee and any loyalty points are applied at checkout.</p>

            {lipaQuote && (
              <div className="mt-3 rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-900">
                <p className="flex items-center gap-1.5 font-extrabold">
                  <CalendarClock className="h-3.5 w-3.5" /> Lipa Mdogo Mdogo available
                </p>
                <p className="mt-1 leading-relaxed">
                  Pay <strong>{formatKES(lipaQuote.depositCents)}</strong> deposit today, then <strong>{formatKES(lipaQuote.installmentCents)}/week</strong> for {lipaQuote.weeks}{" "}
                  weeks via M-Pesa. {lipaQuote.interestPct}% interest on the financed balance ({formatKES(lipaQuote.interestCents)}); total payable{" "}
                  <strong>{formatKES(lipaQuote.totalCents)}</strong>.
                </p>
                <Link href="/lipa-mdogo-mdogo" className="mt-1 inline-block font-bold underline underline-offset-2 hover:text-emerald-950">
                  How Lipa Mdogo Mdogo works
                </Link>
              </div>
            )}
            {!lipaQuote && settings.lipaMdogoEnabled && !lipaEligible && (
              <p className="mt-3 rounded-xl border border-ink-200 bg-ink-50 px-3 py-2 text-[11px] leading-relaxed text-ink-500">
                Lipa Mdogo Mdogo is available on electronics only — phones, tablets, laptops, computers, TVs, audio, gaming and home appliances.
              </p>
            )}

            <Link href="/checkout" className={buttonClasses("primary", "lg", "mt-4 w-full")}>
              Proceed to checkout <ArrowRight className="h-4 w-4" />
            </Link>
            <a
              href={whatsappOrderUrl}
              target="_blank"
              rel="noopener noreferrer"
              className={buttonClasses("outline", "lg", "mt-2.5 w-full !border-[#25D366] !bg-[#25D366] !text-white hover:!bg-[#1EBE5D]")}
            >
              <WhatsAppIcon className="h-5 w-5" /> Order on WhatsApp
            </a>
            <p className="mt-1.5 text-center text-[11px] text-ink-400">We&apos;ll confirm delivery and payment with you on WhatsApp.</p>
            <Link href="/products" className="mt-3 flex items-center justify-center gap-1 text-sm font-semibold text-ink-500 hover:text-brand-600">
              Continue shopping
            </Link>
          </div>
        </aside>
      </div>
    </div>
  );
}

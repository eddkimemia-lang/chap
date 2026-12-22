import type { Metadata } from "next";
import { redirect } from "next/navigation";
import Link from "next/link";
import { ChevronRight, Lock } from "lucide-react";
import { after } from "next/server";
import { cookies } from "next/headers";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { getMpesaAvailability } from "@/modules/payments/mpesa";
import { LIPA_MIN_ORDER_CENTS, LIPA_TERM_WEEKS } from "@/modules/installments/plans";
import { getCartSummary } from "@/modules/cart/service";
import { maxRedeemablePoints } from "@/modules/loyalty/service";
import { recordEvent } from "@/modules/analytics/service";
import { CheckoutForm, type CheckoutZone } from "@/components/shop/CheckoutForm";

export const metadata: Metadata = {
  title: "Secure Checkout — M-Pesa, Lipa Mdogo Mdogo or Pay on Delivery",
  description: "Complete your CHAP order in seconds — pay with M-Pesa STK Push, Lipa Mdogo Mdogo weekly installments on eligible electronics (30% deposit, 10% interest on the financed balance), pay on delivery or bank transfer.",
  robots: { index: false, follow: false },
};

export default async function CheckoutPage() {
  const cart = await getCartSummary();
  if (cart.items.length === 0) redirect("/cart");
  if (cart.items.some((i) => i.stock <= 0 || i.quantity > i.stock)) redirect("/cart");

  const user = await getSessionUser();
  const settings = await getSettings();
  const mpesa = getMpesaAvailability();
  const mpesaEnabled = mpesa.enabled;
  const visitorId = (await cookies()).get("chap_vid")?.value ?? null;
  after(() =>
    recordEvent("checkout_started", {
      userId: user?.id ?? null,
      sessionKey: visitorId,
      meta: {
        itemCount: cart.count,
        valueCents: Math.max(0, cart.subtotalCents - cart.couponDiscountCents),
        productIds: cart.items.map((i) => i.productId),
      },
    }),
  );

  const [zones, address, loyaltyAccount] = await Promise.all([
    db.deliveryZone.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { county: "asc" }],
      include: { pickupPoints: { where: { active: true } } },
    }),
    user
      ? db.address.findFirst({ where: { userId: user.id }, orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] })
      : Promise.resolve(null),
    user ? db.loyaltyAccount.findUnique({ where: { userId: user.id } }) : Promise.resolve(null),
  ]);

  const serializedZones: CheckoutZone[] = zones.map((z) => ({
    county: z.county,
    towns: Array.isArray(z.towns) ? (z.towns as string[]) : [],
    baseFeeCents: z.baseFeeCents,
    perKgFeeCents: z.perKgFeeCents,
    etaMinHours: z.etaMinHours,
    etaMaxHours: z.etaMaxHours,
    codAllowed: z.codAllowed,
    codMaxCents: z.codMaxCents,
    pickupPoints: z.pickupPoints.map((p) => ({ id: p.id, name: p.name, town: p.town, address: p.address })),
  }));

  const maxRedeem = loyaltyAccount
    ? maxRedeemablePoints(loyaltyAccount.points, Math.max(0, cart.subtotalCents - cart.couponDiscountCents), settings)
    : { points: 0, valueCents: 0 };

  const weightGrams = cart.items.reduce((s, i) => s + i.weightGrams * i.quantity, 0);
  const lipaEligible = cart.items.every((i) => i.lipaEligible);
  const addressCountyValid = address && serializedZones.some((z) => z.county === address.county);
  const prefill = {
    name: user?.name ?? "",
    email: user?.email ?? "",
    phone: address?.phone ?? user?.phone ?? "",
    county: addressCountyValid ? address!.county : "",
    town: addressCountyValid ? address!.town : "",
    estate: addressCountyValid ? address!.estate ?? "" : "",
    addressText: addressCountyValid ? [address!.building, address!.directions].filter(Boolean).join(" — ") : "",
    deliveryMethod: "DOORSTEP" as const,
    paymentMethod: (mpesaEnabled ? "MPESA" : settings.codEnabled ? "COD" : "MANUAL") as "MPESA" | "COD" | "MANUAL",
  };

  return (
    <div className="container-chap py-6 sm:py-8">
      {/* Steps */}
      <div className="mb-6">
        <h1 className="text-2xl font-black tracking-tight text-ink-900 sm:text-3xl">Secure checkout</h1>
        <nav className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-ink-500" aria-label="Checkout progress">
          <Link href="/cart" className="hover:text-brand-600">
            Cart
          </Link>
          <ChevronRight className="h-3.5 w-3.5 text-ink-300" />
          <span className="font-bold text-ink-900">Delivery &amp; payment</span>
          <ChevronRight className="h-3.5 w-3.5 text-ink-300" />
          <span>Confirmation</span>
          <span className="ml-auto inline-flex items-center gap-1 text-[11px] font-semibold text-emerald-700">
            <Lock className="h-3.5 w-3.5" /> Encrypted &amp; secure
          </span>
        </nav>
      </div>

      {!user && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-sky-200 bg-sky-50 px-4 py-3 text-sm text-sky-900">
          <span>
            Checking out as a guest. <strong>Have a CHAP account?</strong> Sign in to use saved addresses and loyalty points.
          </span>
          <Link href="/login?next=/checkout" className="font-bold underline underline-offset-2 hover:text-sky-950">
            Sign in
          </Link>
        </div>
      )}

      <CheckoutForm
        cart={{
          items: cart.items.map((i) => ({
            name: i.name,
            variantName: i.variantName,
            quantity: i.quantity,
            unitPriceCents: i.unitPriceCents,
            image: i.image,
          })),
          subtotalCents: cart.subtotalCents,
          couponCode: cart.couponCode,
          couponDiscountCents: cart.couponDiscountCents,
          freeShipping: cart.freeShipping,
          weightGrams,
        }}
        zones={serializedZones}
        mpesaEnabled={mpesaEnabled}
        mpesaSimulated={mpesa.simulated}
        lipa={{
          enabled: settings.lipaMdogoEnabled,
          eligible: lipaEligible,
          depositPct: settings.lipaMdogoDepositPct,
          interestPct: settings.lipaMdogoInterestPct,
          maxCents: settings.lipaMdogoMaxCents,
          minCents: LIPA_MIN_ORDER_CENTS,
          terms: [...LIPA_TERM_WEEKS],
        }}
        codEnabled={settings.codEnabled}
        codMaxCents={settings.codMaxCents}
        codHighRiskCents={settings.codHighRiskCents}
        freeDeliveryThresholdCents={settings.freeDeliveryThresholdCents}
        loyalty={user && loyaltyAccount && maxRedeem.points > 0 ? { points: loyaltyAccount.points, maxPoints: maxRedeem.points, pointValueCents: settings.loyaltyPointValueCents } : null}
        prefill={prefill}
      />
    </div>
  );
}

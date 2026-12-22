"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import {
  AlertCircle,
  Building2,
  CalendarClock,
  Check,
  CreditCard,
  Loader2,
  MapPin,
  Phone,
  ShieldCheck,
  Smartphone,
  Store,
  Truck,
  Wallet,
} from "lucide-react";
import { placeOrderAction } from "@/app/actions/checkout";
import { Field } from "@/components/ui/Form";
import { buttonClasses } from "@/components/ui/Button";
import { formatKES } from "@/lib/money";
import { cn } from "@/lib/utils";
import { LIPA_DEFAULT_TERM_WEEKS, quoteLipaPlan } from "@/modules/installments/plans";

export type CheckoutZone = {
  county: string;
  towns: string[];
  baseFeeCents: number;
  perKgFeeCents: number;
  etaMinHours: number;
  etaMaxHours: number;
  codAllowed: boolean;
  codMaxCents: number | null;
  pickupPoints: { id: string; name: string; town: string; address: string | null }[];
};

export type CheckoutFormProps = {
  cart: {
    items: { name: string; variantName: string | null; quantity: number; unitPriceCents: number; image: string }[];
    subtotalCents: number;
    couponCode: string | null;
    couponDiscountCents: number;
    freeShipping: boolean;
    weightGrams: number;
  };
  zones: CheckoutZone[];
  mpesaEnabled: boolean;
  mpesaSimulated?: boolean;
  /** Lipa Mdogo Mdogo policy (deposit %, interest %, eligible order range and terms in weeks). */
  lipa: { enabled: boolean; eligible: boolean; depositPct: number; interestPct: number; maxCents: number; minCents: number; terms: number[] };
  codEnabled: boolean;
  codMaxCents: number;
  codHighRiskCents: number;
  freeDeliveryThresholdCents: number;
  loyalty: { points: number; maxPoints: number; pointValueCents: number } | null;
  prefill: {
    name: string;
    email: string;
    phone: string;
    county: string;
    town: string;
    estate: string;
    addressText: string;
    deliveryMethod: "DOORSTEP" | "COURIER" | "PICKUP";
    paymentMethod: PrefillPaymentMethod;
  };
};

type DeliveryMethod = "DOORSTEP" | "COURIER" | "PICKUP";
type PaymentMethod = "MPESA" | "COD" | "MANUAL" | "INSTALLMENTS";
type PrefillPaymentMethod = "MPESA" | "COD" | "MANUAL" | "INSTALLMENTS";

function etaText(zone: CheckoutZone): string {
  const fmt = (h: number) => (h >= 48 ? `${Math.round(h / 24)} days` : h >= 24 ? `${Math.round(h / 24)} day` : `${h} hrs`);
  return zone.etaMinHours === zone.etaMaxHours ? fmt(zone.etaMinHours) : `${fmt(zone.etaMinHours)} – ${fmt(zone.etaMaxHours)}`;
}

export function CheckoutForm(props: CheckoutFormProps) {
  const { cart, zones, mpesaEnabled, mpesaSimulated = false, lipa, codEnabled, codMaxCents, codHighRiskCents, freeDeliveryThresholdCents, loyalty, prefill } = props;
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const terms = lipa.terms.length > 0 ? lipa.terms : [LIPA_DEFAULT_TERM_WEEKS];

  const [name, setName] = useState(prefill.name);
  const [email, setEmail] = useState(prefill.email);
  const [phone, setPhone] = useState(prefill.phone);
  const [county, setCounty] = useState(prefill.county);
  const [town, setTown] = useState(prefill.town);
  const [estate, setEstate] = useState(prefill.estate);
  const [addressText, setAddressText] = useState(prefill.addressText);
  const [notes, setNotes] = useState("");
  const [deliveryMethod, setDeliveryMethod] = useState<DeliveryMethod>(prefill.deliveryMethod);
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>(prefill.paymentMethod);
  const [lipaWeeks, setLipaWeeks] = useState<number>(terms.includes(LIPA_DEFAULT_TERM_WEEKS) ? LIPA_DEFAULT_TERM_WEEKS : terms[0]);
  const [points, setPoints] = useState(0);
  const [error, setError] = useState<{ message: string; field?: string } | null>(null);

  const zone = zones.find((z) => z.county === county) ?? null;

  const maxPoints = loyalty?.maxPoints ?? 0;
  const pointsUsed = Math.min(Math.max(0, Math.floor(points || 0)), maxPoints);
  const pointsValueCents = loyalty ? pointsUsed * loyalty.pointValueCents : 0;
  const afterDiscounts = Math.max(0, cart.subtotalCents - cart.couponDiscountCents - pointsValueCents);
  const freeByThreshold = freeDeliveryThresholdCents > 0 && afterDiscounts >= freeDeliveryThresholdCents;

  const deliveryFee = useMemo(() => {
    if (!zone) return 0;
    if (cart.freeShipping || freeByThreshold) return 0;
    if (deliveryMethod === "PICKUP") return Math.round(zone.baseFeeCents * 0.5);
    const extraKg = Math.max(0, Math.ceil((Math.max(0, cart.weightGrams) - 1000) / 1000));
    return zone.baseFeeCents + extraKg * zone.perKgFeeCents;
  }, [zone, deliveryMethod, cart.freeShipping, cart.weightGrams, freeByThreshold]);

  const total = afterDiscounts + deliveryFee;

  let codReason: string | null = null;
  if (!codEnabled) codReason = "Pay on delivery is currently unavailable.";
  else if (!zone) codReason = "Select your county to check availability.";
  else if (!zone.codAllowed) codReason = `Pay on delivery isn't available in ${zone.county}.`;
  else if (total > codMaxCents) codReason = `Pay on delivery is limited to orders under ${formatKES(codMaxCents)}.`;
  else if (zone.codMaxCents && total > zone.codMaxCents) codReason = `Pay on delivery in ${zone.county} is limited to orders under ${formatKES(zone.codMaxCents)}.`;
  const codAvailable = codReason === null;
  const codBlocked = !codEnabled || (!!zone && !codAvailable);

  // Lipa Mdogo Mdogo availability
  let lipaReason: string | null = null;
  if (!lipa.enabled) lipaReason = "Lipa Mdogo Mdogo is currently unavailable.";
  else if (!lipa.eligible) lipaReason = "Lipa Mdogo Mdogo is only available for electronics — phones, tablets, laptops, computers, TVs, audio, gaming and home appliances.";
  else if (total < lipa.minCents) lipaReason = `Lipa Mdogo Mdogo is available for orders from ${formatKES(lipa.minCents)}.`;
  else if (lipa.maxCents > 0 && total > lipa.maxCents) lipaReason = `Lipa Mdogo Mdogo is available for orders up to ${formatKES(lipa.maxCents)}.`;
  else if (!mpesaEnabled) lipaReason = "M-Pesa must be available to collect installment payments.";
  const lipaAvailable = lipaReason === null;
  const lipaQuote = quoteLipaPlan(total, lipaWeeks, lipa.depositPct, lipa.interestPct);

  // Keep the selected payment method valid when the county / total changes
  useEffect(() => {
    if (paymentMethod === "COD" && codBlocked) setPaymentMethod(mpesaEnabled ? "MPESA" : "MANUAL");
    else if (paymentMethod === "INSTALLMENTS" && !lipaAvailable) setPaymentMethod(mpesaEnabled ? "MPESA" : codEnabled && (!zone || codAvailable) ? "COD" : "MANUAL");
    else if (paymentMethod === "MPESA" && !mpesaEnabled) setPaymentMethod(codEnabled && (!zone || codAvailable) ? "COD" : "MANUAL");
  }, [paymentMethod, codBlocked, mpesaEnabled, codEnabled, zone, codAvailable, lipaAvailable]);

  // Pickup requires a pickup point in the selected county
  useEffect(() => {
    if (deliveryMethod === "PICKUP" && zone && zone.pickupPoints.length === 0) setDeliveryMethod("DOORSTEP");
  }, [deliveryMethod, zone]);

  const submit = (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError(null);
    if (name.trim().length < 2) {
      setError({ message: "Enter your full name for delivery.", field: "name" });
      return;
    }
    if (!zone) {
      setError({ message: "Please select your county so we can calculate delivery.", field: "county" });
      return;
    }
    if (deliveryMethod === "PICKUP" && zone.pickupPoints.length === 0) {
      setError({ message: "No pickup points are available in your county. Please choose doorstep or courier delivery.", field: "deliveryMethod" });
      return;
    }
    if (paymentMethod === "COD" && codBlocked) {
      setError({ message: codReason ?? "Pay on delivery is not available for this order.", field: "payment" });
      return;
    }
    if (paymentMethod === "MPESA" && !mpesaEnabled) {
      setError({ message: "M-Pesa is not configured yet. Please choose another payment option.", field: "payment" });
      return;
    }
    if (paymentMethod === "INSTALLMENTS" && !lipaAvailable) {
      setError({ message: lipaReason ?? "Lipa Mdogo Mdogo is not available for this order.", field: "payment" });
      return;
    }
    startTransition(async () => {
      const res = await placeOrderAction({
        name,
        email,
        phone,
        county: zone.county,
        town,
        estate,
        addressText,
        deliveryMethod,
        paymentMethod,
        notes,
        pointsToRedeem: pointsUsed,
        installmentWeeks: paymentMethod === "INSTALLMENTS" ? lipaWeeks : undefined,
      });
      if (!res.ok) {
        setError({ message: res.error, field: res.field });
        return;
      }
      if (res.paymentMethod === "COD") router.push(`/checkout/success/${res.orderNumber}`);
      else router.push(`/checkout/pay/${res.orderNumber}`);
    });
  };

  const fieldError = (name: string) => (error?.field === name ? error.message : undefined);

  const paymentOptions: {
    value: PaymentMethod;
    title: string;
    description: string;
    icon: React.ReactNode;
    disabled: boolean;
    reason?: string | null;
  }[] = [
    {
      value: "MPESA",
      title: mpesaSimulated ? "M-Pesa (demo simulator)" : "M-Pesa",
      description: mpesaSimulated
        ? "Demo mode: no live Safaricom credentials are configured, so you'll approve a simulated M-Pesa prompt on the payment page. No real money moves."
        : "Pay now with an M-Pesa STK Push sent to your phone. Confirmed instantly once you enter your PIN.",
      icon: <Smartphone className="h-5 w-5" />,
      disabled: !mpesaEnabled,
      reason: !mpesaEnabled ? "M-Pesa payments are not configured on this store yet — choose another option." : null,
    },
    {
      value: "INSTALLMENTS",
      title: "Lipa Mdogo Mdogo — pay small small",
      description: `Available on electronics only. Pay a ${lipa.depositPct}% deposit now, then the balance in easy weekly M-Pesa installments at ${lipa.interestPct}% interest on the financed balance. We reserve your item(s) and dispatch once fully paid.`,
      icon: <CalendarClock className="h-5 w-5" />,
      disabled: !lipaAvailable,
      reason: !lipaAvailable ? lipaReason : null,
    },
    {
      value: "COD",
      title: "Pay on delivery",
      description: "Pay cash (or M-Pesa to the rider) when your order arrives at your door or pickup point. Available in selected counties and within order limits.",
      icon: <Wallet className="h-5 w-5" />,
      disabled: codBlocked,
      reason: codBlocked ? codReason : null,
    },
    {
      value: "MANUAL",
      title: "Bank transfer / invoice",
      description: "Place the order and pay via bank transfer or M-Pesa Paybill. Our finance team confirms your payment before dispatch.",
      icon: <Building2 className="h-5 w-5" />,
      disabled: false,
      reason: null,
    },
  ];

  return (
    <form onSubmit={submit} noValidate={false} className="grid gap-6 lg:grid-cols-[1fr_380px]">
      <div className="space-y-5">
        {error && (
          <div role="alert" className="flex items-start gap-2.5 rounded-2xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
            <div>
              <p className="font-bold">We couldn&apos;t place your order</p>
              <p className="mt-0.5">{error.message}</p>
            </div>
          </div>
        )}

        {/* Contact */}
        <section className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-600">
              <Phone className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-ink-900">1. Contact details</h2>
              <p className="text-xs text-ink-500">We&apos;ll send your order confirmation and delivery updates here.</p>
            </div>
          </div>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="Full name" htmlFor="co-name" required error={fieldError("name")} className="sm:col-span-2" hint="Who should we ask for on delivery?">
              <input
                id="co-name"
                type="text"
                required
                autoComplete="name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g. Jane Wanjiku"
                className="input"
              />
            </Field>
            <Field label="Email address" htmlFor="co-email" required error={fieldError("email")}>
              <input
                id="co-email"
                type="email"
                required
                autoComplete="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="you@example.com"
                className="input"
              />
            </Field>
            <Field label="Phone number (M-Pesa)" htmlFor="co-phone" required hint="Safaricom number, e.g. 0712 345 678" error={fieldError("phone")}>
              <input
                id="co-phone"
                type="tel"
                required
                autoComplete="tel"
                inputMode="tel"
                value={phone}
                onChange={(e) => setPhone(e.target.value)}
                placeholder="0712 345 678"
                className="input"
              />
            </Field>
          </div>
        </section>

        {/* Delivery */}
        <section className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-600">
              <MapPin className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-ink-900">2. Delivery details</h2>
              <p className="text-xs text-ink-500">We deliver to all 47 counties. Delivery fees depend on your county, weight and method.</p>
            </div>
          </div>

          <div className="grid gap-4 sm:grid-cols-2">
            <Field label="County" htmlFor="co-county" required error={fieldError("county")}>
              <select
                id="co-county"
                required
                value={county}
                onChange={(e) => {
                  setCounty(e.target.value);
                  setTown("");
                  setError(null);
                }}
                className="input"
              >
                <option value="">Select your county</option>
                {zones.map((z) => (
                  <option key={z.county} value={z.county}>
                    {z.county}
                    {z.codAllowed ? "" : " (no COD)"}
                  </option>
                ))}
              </select>
            </Field>
            <Field label="Town / area" htmlFor="co-town" required error={fieldError("town")} hint={zone ? `Towns we serve in ${zone.county}: ${zone.towns.slice(0, 6).join(", ")}${zone.towns.length > 6 ? "…" : ""}` : undefined}>
              <input
                id="co-town"
                required
                list="town-options"
                value={town}
                onChange={(e) => setTown(e.target.value)}
                placeholder={zone ? "Type or pick your town" : "Select county first"}
                className="input"
              />
              <datalist id="town-options">
                {(zone?.towns ?? []).map((t) => (
                  <option key={t} value={t} />
                ))}
              </datalist>
            </Field>
            <Field label="Estate / street / building" htmlFor="co-estate" className="sm:col-span-2">
              <input
                id="co-estate"
                value={estate}
                onChange={(e) => setEstate(e.target.value)}
                placeholder="e.g. Kilimani, Rose Avenue, Gateway Mall"
                className="input"
              />
            </Field>
            <Field
              label="Delivery address / landmark"
              htmlFor="co-address"
              required
              className="sm:col-span-2"
              error={fieldError("addressText")}
              hint="House or apartment number, nearest landmark, or pickup station details."
            >
              <textarea
                id="co-address"
                required
                rows={2}
                value={addressText}
                onChange={(e) => setAddressText(e.target.value)}
                placeholder="e.g. Sunset Apartments, Block B, House 4, near Yaya Centre"
                className="input min-h-[72px]"
              />
            </Field>
          </div>

          {zone && (
            <div className="mt-4 flex items-center gap-2 rounded-xl bg-sky-50 px-3.5 py-2.5 text-xs text-sky-900">
              <Truck className="h-4 w-4 shrink-0" />
              <span>
                <strong>{zone.county}:</strong> estimated delivery {etaText(zone)} · Base fee {formatKES(zone.baseFeeCents)} · {formatKES(zone.perKgFeeCents)} per extra kg
              </span>
            </div>
          )}

          <div className="mt-5">
            <p className="label">Delivery method</p>
            <div className="grid gap-2.5 sm:grid-cols-3">
              {(
                [
                  { value: "DOORSTEP", title: "Doorstep delivery", desc: "Delivered to your address", icon: <Truck className="h-4 w-4" /> },
                  { value: "COURIER", title: "Courier delivery", desc: "To your town / courier office", icon: <MapPin className="h-4 w-4" /> },
                  { value: "PICKUP", title: "Pickup point", desc: "Collect nearby — half base fee", icon: <Store className="h-4 w-4" /> },
                ] as { value: DeliveryMethod; title: string; desc: string; icon: React.ReactNode }[]
              ).map((m) => {
                const disabled = m.value === "PICKUP" && (!zone || zone.pickupPoints.length === 0);
                const active = deliveryMethod === m.value;
                return (
                  <label
                    key={m.value}
                    className={cn(
                      "flex cursor-pointer items-start gap-2.5 rounded-xl border-2 p-3 transition",
                      active ? "border-brand-600 bg-brand-50/60" : "border-ink-200 bg-white hover:border-ink-300",
                      disabled && "cursor-not-allowed opacity-50",
                    )}
                  >
                    <input
                      type="radio"
                      name="deliveryMethod"
                      className="sr-only"
                      checked={active}
                      disabled={disabled}
                      onChange={() => setDeliveryMethod(m.value)}
                    />
                    <span className={cn("mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-lg", active ? "bg-brand-600 text-white" : "bg-ink-100 text-ink-500")}>
                      {m.icon}
                    </span>
                    <span className="min-w-0">
                      <span className="block text-sm font-bold text-ink-900">{m.title}</span>
                      <span className="block text-[11px] leading-snug text-ink-500">
                        {m.value === "PICKUP" && (!zone || zone.pickupPoints.length === 0) ? "No pickup points in this county yet" : m.desc}
                      </span>
                    </span>
                  </label>
                );
              })}
            </div>
            {deliveryMethod === "PICKUP" && zone && zone.pickupPoints.length > 0 && (
              <div className="mt-3 rounded-xl border border-ink-100 bg-ink-50/60 p-3">
                <p className="text-xs font-bold text-ink-800">Pickup points in {zone.county}</p>
                <ul className="mt-2 grid gap-1.5 sm:grid-cols-2">
                  {zone.pickupPoints.map((p) => (
                    <li key={p.id} className="flex items-start gap-2 text-xs text-ink-600">
                      <Store className="mt-0.5 h-3.5 w-3.5 shrink-0 text-brand-600" />
                      <span>
                        <strong className="text-ink-800">{p.name}</strong> — {p.town}
                        {p.address ? `, ${p.address}` : ""}
                      </span>
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-[11px] text-ink-400">Our team will confirm the exact pickup point with you by phone or SMS.</p>
              </div>
            )}
          </div>

          <div className="mt-4">
            <Field label="Order notes (optional)" htmlFor="co-notes">
              <input
                id="co-notes"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Call me when you arrive at the gate"
                className="input"
              />
            </Field>
          </div>
        </section>

        {/* Loyalty */}
        {loyalty && loyalty.maxPoints > 0 && (
          <section className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2.5">
                <span className="grid h-8 w-8 place-items-center rounded-lg bg-amber-50 text-amber-700">
                  <CreditCard className="h-4 w-4" />
                </span>
                <div>
                  <h2 className="text-base font-extrabold text-ink-900">3. Use loyalty points</h2>
                  <p className="text-xs text-ink-500">
                    You have <strong>{loyalty.points.toLocaleString()}</strong> points · 1 point = {formatKES(loyalty.pointValueCents)} · up to{" "}
                    {loyalty.maxPoints.toLocaleString()} usable on this order.
                  </p>
                </div>
              </div>
              <div className="flex gap-2">
                <button
                  type="button"
                  onClick={() => setPoints(maxPoints)}
                  className="rounded-lg border border-ink-200 px-2.5 py-1 text-xs font-bold text-ink-700 hover:bg-ink-50"
                >
                  Use max
                </button>
                <button
                  type="button"
                  onClick={() => setPoints(0)}
                  className="rounded-lg border border-ink-200 px-2.5 py-1 text-xs font-bold text-ink-700 hover:bg-ink-50"
                >
                  Clear
                </button>
              </div>
            </div>
            <div className="mt-3 flex items-center gap-3">
              <input
                type="range"
                min={0}
                max={maxPoints}
                step={1}
                value={pointsUsed}
                onChange={(e) => setPoints(Number(e.target.value))}
                aria-label="Points to redeem"
                className="h-2 flex-1 cursor-pointer accent-brand-600"
              />
              <div className="w-24">
                <input
                  type="number"
                  min={0}
                  max={maxPoints}
                  value={pointsUsed}
                  onChange={(e) => setPoints(Number(e.target.value))}
                  aria-label="Points to redeem (number)"
                  className="input !py-1.5 text-center text-sm"
                />
              </div>
            </div>
            {pointsUsed > 0 && (
              <p className="mt-2 text-xs font-semibold text-emerald-700">
                Using {pointsUsed.toLocaleString()} points saves {formatKES(pointsValueCents)}
              </p>
            )}
          </section>
        )}

        {/* Payment */}
        <section className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
          <div className="mb-4 flex items-center gap-2.5">
            <span className="grid h-8 w-8 place-items-center rounded-lg bg-brand-50 text-brand-600">
              <ShieldCheck className="h-4 w-4" />
            </span>
            <div>
              <h2 className="text-base font-extrabold text-ink-900">{loyalty && loyalty.maxPoints > 0 ? "4" : "3"}. Payment method</h2>
              <p className="text-xs text-ink-500">All payments are verified before your order is fulfilled.</p>
            </div>
          </div>

          <div className="space-y-2.5">
            {paymentOptions.map((opt) => {
              const active = paymentMethod === opt.value;
              return (
                <label
                  key={opt.value}
                  className={cn(
                    "flex cursor-pointer items-start gap-3 rounded-xl border-2 p-3.5 transition",
                    active ? "border-brand-600 bg-brand-50/60" : "border-ink-200 bg-white hover:border-ink-300",
                    opt.disabled && "cursor-not-allowed opacity-60",
                  )}
                >
                  <input
                    type="radio"
                    name="paymentMethod"
                    className="sr-only"
                    checked={active}
                    disabled={opt.disabled}
                    onChange={() => setPaymentMethod(opt.value)}
                  />
                  <span
                    className={cn(
                      "mt-0.5 grid h-9 w-9 shrink-0 place-items-center rounded-xl",
                      active ? "bg-brand-600 text-white" : "bg-ink-100 text-ink-500",
                    )}
                  >
                    {opt.icon}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="flex items-center justify-between gap-2">
                      <span className="text-sm font-extrabold text-ink-900">{opt.title}</span>
                      {active && <Check className="h-4 w-4 text-brand-600" />}
                    </span>
                    <span className="mt-0.5 block text-xs leading-relaxed text-ink-500">{opt.description}</span>
                    {opt.reason && <span className="mt-1 block text-xs font-semibold text-amber-700">{opt.reason}</span>}
                    {opt.value === "COD" && active && total >= codHighRiskCents && (
                      <span className="mt-1.5 block rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-medium text-amber-800">
                        Orders of {formatKES(codHighRiskCents)} or more paid on delivery require a quick phone confirmation before dispatch.
                      </span>
                    )}
                  </span>
                </label>
              );
            })}
          </div>

          {paymentMethod === "INSTALLMENTS" && lipaAvailable && (
            <div className="mt-4 rounded-2xl border-2 border-brand-100 bg-brand-50/40 p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="flex items-center gap-1.5 text-sm font-extrabold text-ink-900">
                  <CalendarClock className="h-4 w-4 text-brand-600" /> Choose your Lipa Mdogo Mdogo plan
                </p>
                <span className="text-[11px] font-semibold text-ink-500">{lipa.depositPct}% deposit today · weekly M-Pesa · {lipa.interestPct}% interest</span>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">
                {terms.map((weeks) => {
                  const q = quoteLipaPlan(total, weeks, lipa.depositPct, lipa.interestPct);
                  const active = weeks === lipaWeeks;
                  return (
                    <button
                      key={weeks}
                      type="button"
                      onClick={() => setLipaWeeks(weeks)}
                      aria-pressed={active}
                      className={cn(
                        "rounded-xl border-2 px-3 py-2.5 text-left transition",
                        active ? "border-brand-600 bg-white shadow-sm" : "border-ink-200 bg-white/70 hover:border-ink-300",
                      )}
                    >
                      <span className="block text-sm font-extrabold text-ink-900">{weeks} weeks</span>
                      <span className="mt-0.5 block text-[11px] font-semibold text-ink-500">{formatKES(q.installmentCents)}/week</span>
                      {active && (
                        <span className="mt-1 inline-flex items-center gap-1 text-[10px] font-bold text-brand-700">
                          <Check className="h-3 w-3" /> Selected
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
              <div className="mt-3 grid gap-2 text-xs sm:grid-cols-3">
                <div className="rounded-xl bg-white px-3 py-2">
                  <span className="block text-[10px] font-bold uppercase tracking-wide text-ink-400">Pay today (deposit)</span>
                  <span className="text-sm font-extrabold text-ink-900">{formatKES(lipaQuote.depositCents)}</span>
                </div>
                <div className="rounded-xl bg-white px-3 py-2">
                  <span className="block text-[10px] font-bold uppercase tracking-wide text-ink-400">Then weekly for {lipaWeeks} weeks</span>
                  <span className="text-sm font-extrabold text-ink-900">
                    {formatKES(lipaQuote.installmentCents)} <span className="text-[11px] font-semibold text-ink-400">/week</span>
                  </span>
                  {lipaQuote.finalInstallmentCents !== lipaQuote.installmentCents && (
                    <span className="block text-[10px] text-ink-400">Last week {formatKES(lipaQuote.finalInstallmentCents)}</span>
                  )}
                </div>
                <div className="rounded-xl bg-white px-3 py-2">
                  <span className="block text-[10px] font-bold uppercase tracking-wide text-ink-400">Total payable</span>
                  <span className="text-sm font-extrabold text-ink-900">{formatKES(lipaQuote.totalCents)}</span>
                  <span className="block text-[10px] text-ink-400">
                    {formatKES(lipaQuote.orderTotalCents)} + {formatKES(lipaQuote.interestCents)} interest ({lipaQuote.interestPct}%)
                  </span>
                </div>
              </div>
              <p className="mt-2.5 text-[11px] leading-relaxed text-ink-500">
                How it works: pay the <strong className="text-ink-700">{formatKES(lipaQuote.depositCents)} deposit</strong> via M-Pesa today. We reserve your item(s) and
                send an M-Pesa prompt for each weekly installment — pay from this page or your account. Your order is packed and dispatched as soon as the final
                installment clears. Interest is {lipaQuote.interestPct}% of the balance after your deposit. Cancel anytime before dispatch for a refund of what you&apos;ve paid.
              </p>
            </div>
          )}
        </section>
      </div>

      {/* Summary */}
      <aside>
        <div className="sticky top-below-header rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
          <h2 className="text-base font-extrabold text-ink-900">Order summary</h2>

          <ul className="mt-3 max-h-64 space-y-2.5 overflow-y-auto pr-1">
            {cart.items.map((it, i) => (
              <li key={i} className="flex items-center gap-2.5">
                <span className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-ink-100 bg-ink-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={it.image} alt={it.name} className="h-full w-full object-cover" />
                  <span className="absolute -right-0 -top-0 grid h-5 min-w-5 place-items-center rounded-bl-lg bg-ink-900 px-1 text-[10px] font-bold text-white">
                    {it.quantity}
                  </span>
                </span>
                <div className="min-w-0 flex-1">
                  <p className="line-clamp-1 text-xs font-bold text-ink-800">{it.name}</p>
                  {it.variantName && <p className="line-clamp-1 text-[11px] text-ink-400">{it.variantName}</p>}
                </div>
                <span className="text-xs font-bold text-ink-900">{formatKES(it.unitPriceCents * it.quantity)}</span>
              </li>
            ))}
          </ul>

          <div className="mt-4 space-y-2 border-t border-ink-100 pt-4 text-sm">
            <div className="flex justify-between text-ink-600">
              <span>Subtotal</span>
              <span className="font-semibold text-ink-900">{formatKES(cart.subtotalCents)}</span>
            </div>
            {cart.couponDiscountCents > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Coupon ({cart.couponCode})</span>
                <span className="font-semibold">−{formatKES(cart.couponDiscountCents)}</span>
              </div>
            )}
            {pointsUsed > 0 && (
              <div className="flex justify-between text-emerald-700">
                <span>Loyalty points ({pointsUsed.toLocaleString()})</span>
                <span className="font-semibold">−{formatKES(pointsValueCents)}</span>
              </div>
            )}
            <div className="flex justify-between text-ink-600">
              <span>Delivery {zone ? `to ${zone.county}` : ""}</span>
              <span className="font-semibold text-ink-900">
                {!zone ? "—" : deliveryFee === 0 ? <span className="text-emerald-700">FREE</span> : formatKES(deliveryFee)}
              </span>
            </div>
          </div>

          <div className="mt-3 flex items-baseline justify-between border-t border-ink-100 pt-3">
            <span className="text-sm font-bold text-ink-700">Total</span>
            <span className="text-2xl font-black tracking-tight text-ink-900">{formatKES(total)}</span>
          </div>
          {(cart.freeShipping || freeByThreshold) && zone && (
            <p className="mt-1 text-[11px] font-semibold text-emerald-700">You&apos;re getting free delivery on this order.</p>
          )}

          {paymentMethod === "INSTALLMENTS" && lipaAvailable && (
            <div className="mt-3 rounded-xl border border-brand-100 bg-brand-50/50 px-3.5 py-3 text-xs text-ink-600">
              <p className="flex items-center justify-between font-bold text-ink-900">
                <span>Lipa Mdogo Mdogo · {lipaWeeks} weeks</span>
                <span className="text-brand-700">{formatKES(lipaQuote.installmentCents)}/week</span>
              </p>
              <div className="mt-1.5 flex justify-between">
                <span>Order total</span>
                <span className="font-semibold text-ink-900">{formatKES(lipaQuote.orderTotalCents)}</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span>Deposit due today</span>
                <span className="font-semibold text-ink-900">{formatKES(lipaQuote.depositCents)}</span>
              </div>
              <div className="mt-1 flex justify-between">
                <span>Interest ({lipaQuote.interestPct}% on financed balance)</span>
                <span className="font-semibold text-ink-900">{formatKES(lipaQuote.interestCents)}</span>
              </div>
              <div className="mt-1 flex justify-between border-t border-brand-100 pt-1 font-bold text-ink-900">
                <span>Total payable</span>
                <span>{formatKES(lipaQuote.totalCents)}</span>
              </div>
            </div>
          )}

          <button type="submit" disabled={pending} className={buttonClasses("primary", "lg", "mt-4 w-full")}>
            {pending ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" /> Placing your order…
              </>
            ) : paymentMethod === "MPESA" ? (
              <>
                <Smartphone className="h-4 w-4" /> Place order &amp; pay with M-Pesa
              </>
            ) : paymentMethod === "INSTALLMENTS" ? (
              <>
                <CalendarClock className="h-4 w-4" /> Start plan — pay {formatKES(lipaQuote.depositCents)} deposit
              </>
            ) : paymentMethod === "COD" ? (
              <>
                <Wallet className="h-4 w-4" /> Place order — pay on delivery
              </>
            ) : (
              <>
                <Building2 className="h-4 w-4" /> Place order — pay by transfer
              </>
            )}
          </button>
          <p className="mt-3 text-center text-[11px] leading-relaxed text-ink-400">
            By placing this order you agree to our{" "}
            <Link href="/terms" className="underline hover:text-ink-700">
              Terms of Service
            </Link>{" "}
            and{" "}
            <Link href="/privacy" className="underline hover:text-ink-700">
              Privacy Policy
            </Link>
            .
          </p>
          <p className="mt-2 flex items-center justify-center gap-1.5 text-[11px] font-semibold text-ink-500">
            <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" /> Secure checkout — we never store your M-Pesa PIN
          </p>
        </div>
      </aside>
    </form>
  );
}

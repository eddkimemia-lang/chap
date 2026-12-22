import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight, BadgeCheck, Check, ChevronRight, Clock, Home, MapPin, ShieldCheck, Smartphone, Truck, Wallet } from "lucide-react";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { formatKES } from "@/lib/money";
import { getTrendingProducts } from "@/modules/catalog/queries";
import { breadcrumbJsonLd, faqJsonLd } from "@/lib/seo";
import { ProductRail } from "@/components/shop/ProductRail";
import { PhotoBackdrop } from "@/components/shop/PhotoBackdrop";
import { buttonClasses } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Pay on Delivery in Kenya — Order Now, Pay When It Arrives",
  description:
    "Shop phones, laptops, TVs and home essentials on CHAP and pay on delivery. Pay cash or M-Pesa when your order arrives in approved counties. Orders up to KES 50,000 — delivered across Kenya.",
  keywords: ["pay on delivery Kenya", "cash on delivery Kenya", "order now pay later delivery", "buy phone pay on delivery Nairobi", "online shopping pay on delivery", "CHAP pay on delivery"],
  alternates: { canonical: "/pay-on-delivery" },
  openGraph: {
    title: "Pay on Delivery in Kenya — CHAP Super Deals",
    description: "Order now, pay when your order arrives. Cash or M-Pesa on delivery in approved counties, up to KES 50,000.",
    url: "/pay-on-delivery",
    images: [{ url: "/banners/hero-super-deals.jpg", alt: "Pay on delivery at CHAP Super Deals" }],
  },
  twitter: { card: "summary_large_image", title: "Pay on Delivery in Kenya — CHAP", description: "Order now, pay cash or M-Pesa when your order arrives." },
};

export default async function PayOnDeliveryPage() {
  const [settings, trending] = await Promise.all([getSettings(), getTrendingProducts(10)]);
  let codCounties: string[] = [];
  try {
    const zones = await db.deliveryZone.findMany({ where: { active: true, codAllowed: true }, orderBy: [{ sortOrder: "asc" }, { county: "asc" }], select: { county: true } });
    codCounties = zones.map((z) => z.county);
  } catch {
    codCounties = [];
  }
  const codEnabled = settings.codEnabled;
  const maxCents = settings.codMaxCents;
  const highRiskCents = settings.codHighRiskCents;

  const faqs = [
    {
      q: "What is pay on delivery?",
      a: `Pay on delivery (cash on delivery) lets you order now and pay when your parcel arrives. You can pay cash or M-Pesa to the rider or at your pickup point. It is available in approved counties for eligible orders up to ${formatKES(maxCents)}.`,
    },
    {
      q: "Which counties support pay on delivery?",
      a: codCounties.length > 0 ? `Pay on delivery is currently available in ${codCounties.join(", ")} and other approved zones. Select your county at checkout to see if it is available for your address.` : "Availability depends on your county — select your county at checkout to confirm.",
    },
    {
      q: "Are there order limits for pay on delivery?",
      a: `Yes. Pay on delivery is available for orders up to ${formatKES(maxCents)}. Orders of ${formatKES(highRiskCents)} or more need a quick phone/WhatsApp confirmation before dispatch so we can keep deliveries smooth and fraud-free.`,
    },
    {
      q: "Can I inspect the item before paying?",
      a: "Yes — check that the item matches your order and is in good condition before paying the rider. If something is wrong, don't pay and contact our support team on WhatsApp right away.",
    },
    {
      q: "What if my order is above the pay-on-delivery limit?",
      a: `You can pay instantly with M-Pesa STK Push, use Lipa Mdogo Mdogo (a small deposit today + weekly M-Pesa installments with ${settings.lipaMdogoInterestPct}% interest on the financed balance), or pay by bank transfer. All options are shown at checkout.`,
    },
  ];

  const jsonLd = [
    breadcrumbJsonLd([
      { name: "Home", url: "/" },
      { name: "Pay on delivery", url: "/pay-on-delivery" },
    ]),
    faqJsonLd(faqs.map((f) => ({ question: f.q, answer: f.a }))),
  ];

  return (
    <div className="pb-4">
      {jsonLd.map((j, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(j) }} />
      ))}

      <section className="relative overflow-hidden bg-ink-950 text-white">
        <PhotoBackdrop image="/banners/hero-super-deals.jpg" variant="hero" position="object-right" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(3,7,18,0.96)_0%,rgba(3,7,18,0.88)_42%,rgba(3,7,18,0.45)_72%,rgba(3,7,18,0.08)_100%)] max-md:bg-[linear-gradient(0deg,rgba(3,7,18,0.96)_0%,rgba(3,7,18,0.86)_60%,rgba(3,7,18,0.5)_100%)]" />
        <div className="container-chap relative py-10 sm:py-16">
          <nav className="mb-5 flex items-center gap-1.5 text-xs text-ink-200" aria-label="Breadcrumb">
            <Link href="/" className="inline-flex items-center gap-1 hover:text-white">
              <Home className="h-3.5 w-3.5" /> Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-white/45" />
            <span className="font-semibold text-white">Pay on delivery</span>
          </nav>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-white">
            <Wallet className="h-3.5 w-3.5" /> Pay on delivery
          </span>
          <h1 className="mt-3 max-w-3xl text-3xl font-black leading-[1.08] tracking-tight sm:text-5xl">
            Order now. <span className="text-emerald-400">Pay when it arrives.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-ink-200 sm:text-base">
            Shop genuine phones, laptops, TVs and home essentials today and pay cash (or M-Pesa to the rider) when your order is delivered. No upfront payment, no
            forms — available in approved counties for orders up to <strong className="text-white">{formatKES(maxCents)}</strong>.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-ink-100">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
              <Check className="h-3.5 w-3.5 text-emerald-400" /> Check items before paying
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
              <Check className="h-3.5 w-3.5 text-emerald-400" /> Cash or M-Pesa to the rider
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
              <Check className="h-3.5 w-3.5 text-emerald-400" /> {codCounties.length > 0 ? `${codCounties.length} counties & growing` : "Selected counties"}
            </span>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/products" className={buttonClasses("sun", "lg")}>
              Shop pay-on-delivery eligible products <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/lipa-mdogo-mdogo" className={buttonClasses("outline", "lg", "!border-white/30 !bg-white/10 !text-white hover:!bg-white/20")}>
              Or Lipa Mdogo Mdogo — 30% deposit
            </Link>
          </div>
          {!codEnabled && <p className="mt-4 text-xs font-semibold text-amber-300">Pay on delivery is temporarily paused — please use M-Pesa or Lipa Mdogo Mdogo.</p>}
        </div>
      </section>

      <section className="container-chap -mt-5 relative z-10">
        <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-ink-100 bg-white p-3 shadow-pop sm:grid-cols-4">
          {[
            { icon: <Wallet className="h-4 w-4" />, title: "Pay on arrival", text: "Cash or M-Pesa to rider" },
            { icon: <BadgeCheck className="h-4 w-4" />, title: "Inspect first", text: "Check items before paying" },
            { icon: <Truck className="h-4 w-4" />, title: "1–4 days delivery", text: "Doorstep, courier or pickup" },
            { icon: <ShieldCheck className="h-4 w-4" />, title: "7-day returns", text: `Return window ${settings.returnWindowDays} days` },
          ].map((item) => (
            <div key={item.title} className="flex items-center gap-2.5 rounded-xl bg-ink-50/70 px-3 py-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-emerald-600 shadow-card">{item.icon}</span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-extrabold text-ink-900">{item.title}</p>
                <p className="truncate text-[11px] text-ink-500">{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      <section className="container-chap py-10 sm:py-12">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-emerald-600">How pay on delivery works</span>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-ink-900 sm:text-3xl">From order to doorstep in four easy steps</h2>
        </div>
        <ol className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { n: "1", title: "Shop & add to cart", text: "Pick your items from Super Deals and proceed to checkout." },
            { n: "2", title: "Choose Pay on delivery", text: `Select Pay on delivery as your payment method (orders up to ${formatKES(maxCents)} in eligible counties).` },
            { n: "3", title: "We confirm & dispatch", text: "We check your order and call/WhatsApp you first for high-value orders. You get SMS/email updates." },
            { n: "4", title: "Inspect & pay", text: "When the rider or pickup point hands over your parcel, check it and pay cash or M-Pesa." },
          ].map((s) => (
            <li key={s.n} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-emerald-500 text-sm font-black text-white">{s.n}</span>
              <h3 className="mt-3 text-base font-extrabold text-ink-900">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      <section className="container-chap pb-4">
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <Wallet className="h-4 w-4 text-emerald-600" /> Limits & confirmation
            </h2>
            <ul className="mt-3 space-y-2 text-sm text-ink-600">
              <li className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Available for orders up to <strong>{formatKES(maxCents)}</strong>.
              </li>
              <li className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Orders of <strong>{formatKES(highRiskCents)} or more</strong> are confirmed by phone/WhatsApp before dispatch.
              </li>
              <li className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Pay in cash or via M-Pesa to the rider when your order arrives.
              </li>
              <li className="flex gap-2">
                <Check className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" /> Above the limit? Pay with M-Pesa or <Link href="/lipa-mdogo-mdogo" className="font-bold text-brand-600 hover:underline">Lipa Mdogo Mdogo</Link>.
              </li>
            </ul>
          </div>
          <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card lg:col-span-2">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <MapPin className="h-4 w-4 text-emerald-600" /> Counties with pay on delivery
            </h2>
            {codCounties.length > 0 ? (
              <div className="mt-3 flex flex-wrap gap-1.5">
                {codCounties.map((county) => (
                  <span key={county} className="rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-xs font-semibold text-emerald-800">
                    {county}
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-2 text-sm text-ink-500">Select your county at checkout to check availability.</p>
            )}
            <p className="mt-3 text-xs text-ink-400">
              Not listed? We still deliver to all 47 counties — pay via M-Pesa STK Push, Lipa Mdogo Mdogo or bank transfer. Availability and fees are confirmed at
              checkout based on your county and order value.
            </p>
          </div>
        </div>
      </section>

      {trending.length > 0 && (
        <ProductRail title="Popular right now" subtitle="Best-selling gadgets and essentials you can order today" href="/products?sort=best_selling" icon={<Smartphone className="h-4 w-4" />} products={trending} />
      )}

      <section className="container-chap py-8">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-center text-2xl font-black tracking-tight text-ink-900">Pay on delivery FAQs</h2>
          <div className="mt-5 space-y-2.5">
            {faqs.map((f) => (
              <details key={f.q} className="group rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-extrabold text-ink-900">
                  {f.q}
                  <span className="shrink-0 text-lg leading-none text-brand-600 transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-ink-600">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      <section className="container-chap pb-8">
        <div className="relative overflow-hidden rounded-2xl bg-ink-950 p-6 text-white sm:p-8">
          <div className="relative flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-black tracking-tight sm:text-2xl">Shop now. Pay when it arrives at your door.</h2>
              <p className="mt-1 text-sm text-ink-300">Add to cart and choose Pay on delivery at checkout — or pay small small with Lipa Mdogo Mdogo.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/products" className={buttonClasses("sun", "lg", "shrink-0")}>
                Start shopping <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/faq" className={buttonClasses("outline", "lg", "shrink-0 !border-white/30 !bg-white/10 !text-white hover:!bg-white/20")}>
                <Clock className="h-4 w-4" /> Read FAQs
              </Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  BarChart3,
  Boxes,
  CheckCircle2,
  Clock,
  HandCoins,
  PackageCheck,
  ShieldCheck,
  Store,
  Truck,
} from "lucide-react";
import { PhotoBackdrop } from "@/components/shop/PhotoBackdrop";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { buttonClasses } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Sell on CHAP — Supplier & Marketplace Partner Programme",
  description:
    "Grow your business with CHAP Marketplace. List your products, reach customers in all 47 Kenyan counties, and get paid fast. Apply to become a CHAP supplier.",
  alternates: { canonical: "/suppliers" },
};

const benefits = [
  {
    icon: Truck,
    title: "Reach all 47 counties",
    body: "Tap into CHAP's growing customer base and delivery network without spending on ads or building a storefront.",
  },
  {
    icon: HandCoins,
    title: "We handle payments",
    body: "Customers pay CHAP via M-Pesa or cash on delivery. You get settled for your wholesale price minus agreed fees.",
  },
  {
    icon: BarChart3,
    title: "Real-time supplier dashboard",
    body: "Track orders, stock, fulfilment deadlines, ratings and settlements in one simple portal.",
  },
  {
    icon: ShieldCheck,
    title: "Your costs stay private",
    body: "Your wholesale price is used only for pricing and settlements. Customers never see your cost or margin.",
  },
];

const steps = [
  { icon: Store, title: "Apply online", body: "Tell us about your business, categories and capacity. Our partnerships team reviews every application." },
  { icon: BadgeCheck, title: "Get verified", body: "Once approved, your supplier portal is activated and you can start listing products." },
  { icon: Boxes, title: "List your products", body: "Submit products with your wholesale price, stock and images. CHAP reviews and publishes them." },
  { icon: PackageCheck, title: "Fulfil orders", body: "Confirm each order, pack and dispatch within the fulfilment deadline, and mark it delivered." },
  { icon: HandCoins, title: "Get settled", body: "Settlements are calculated on delivered orders and paid out via M-Pesa or bank transfer." },
];

const faqs = [
  {
    q: "Who can become a CHAP supplier?",
    a: "Registered businesses, authorised distributors and established traders in Kenya with genuine products, reliable stock and the ability to fulfil orders within the agreed deadline. We accept suppliers across electronics, appliances, fashion, beauty, home, supermarket, gaming, power and more.",
  },
  {
    q: "How is my wholesale price used?",
    a: "You submit the price you want to receive for each product. CHAP sets the customer-facing retail price to cover delivery, payment fees, marketing and a sustainable margin. Your wholesale price is confidential and never shown to customers or other suppliers.",
  },
  {
    q: "How quickly must I fulfil an order?",
    a: "Orders appear in your supplier portal with a confirmation and dispatch deadline. You confirm the order, dispatch it and mark it delivered. Late or failed fulfilment affects your supplier rating and may lead to suspension.",
  },
  {
    q: "When do I get paid?",
    a: "Delivered orders are included in your settlement summary after the customer return window closes. You can request a payout from your portal once your available balance meets the threshold, paid via M-Pesa or bank transfer.",
  },
  {
    q: "Who handles customer support and returns?",
    a: "CHAP handles customer communication and first-line support. For returns, you agree to a return policy window during registration and we coordinate the process with you.",
  },
];

export default async function SuppliersLandingPage() {
  const user = await getSessionUser();
  const supplier = user ? await db.supplier.findUnique({ where: { userId: user.id }, select: { id: true } }) : null;
  const ctaHref = supplier ? "/supplier" : "/suppliers/register";
  const ctaLabel = supplier ? "Open supplier portal" : "Apply to become a supplier";

  return (
    <div className="pb-10">
      {/* Hero */}
      <section className="relative overflow-hidden bg-ink-950">
        <PhotoBackdrop image="/banners/page-suppliers.jpg" variant="hero" />
        <div className="container-chap relative grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.1fr_0.9fr]">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-emerald-300">
              <Store className="h-3.5 w-3.5" /> CHAP Marketplace for suppliers
            </span>
            <h1 className="mt-4 max-w-2xl text-3xl font-black leading-tight tracking-tight text-white sm:text-5xl">
              Grow your business with <span className="text-sun-400">CHAP Marketplace</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-ink-200 sm:text-base">
              Put your products in front of shoppers across Kenya. We bring the customers, marketing, payments and delivery network — you focus on
              stocking great products and fulfilling orders.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href={ctaHref} className={buttonClasses("sun", "lg")}>
                {ctaLabel} <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#how-it-works" className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/20 px-5 text-sm font-bold text-white transition hover:bg-white/10">
                How it works
              </a>
            </div>
            <div className="mt-8 flex flex-wrap gap-x-6 gap-y-2 text-xs font-semibold text-ink-300">
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> No listing fees
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Dedicated supplier portal
              </span>
              <span className="inline-flex items-center gap-1.5">
                <CheckCircle2 className="h-4 w-4 text-emerald-400" /> Fast settlements
              </span>
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-md">
            <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-5 shadow-pop">
              <p className="text-xs font-bold uppercase tracking-wider text-ink-300">How the partnership works</p>
              <div className="mt-4 space-y-3">
                {[
                  { k: "You set", v: "Your wholesale price", tone: "text-emerald-300" },
                  { k: "CHAP sets", v: "The retail price & promotions", tone: "text-white" },
                  { k: "Customer pays", v: "Via M-Pesa or COD", tone: "text-white" },
                  { k: "You receive", v: "Your wholesale price minus agreed fees", tone: "text-sun-400" },
                ].map((r) => (
                  <div key={r.k} className="flex items-center justify-between gap-3 rounded-2xl bg-ink-950/60 px-4 py-3">
                    <span className="text-[11px] font-bold uppercase tracking-wider text-ink-400">{r.k}</span>
                    <span className={`text-right text-sm font-extrabold ${r.tone}`}>{r.v}</span>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[10px] leading-relaxed text-ink-400">
                Your wholesale price is confidential. Customers only ever see the retail price.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Benefits */}
      <section className="container-chap py-14">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-black tracking-tight text-ink-900 sm:text-3xl">Why suppliers choose CHAP</h2>
          <p className="mt-2 text-sm text-ink-500">Everything you need to sell online in Kenya, without the overhead.</p>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {benefits.map((b) => (
            <div key={b.title} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
                <b.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-base font-extrabold text-ink-900">{b.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{b.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Steps */}
      <section id="how-it-works" className="bg-ink-50/70 py-14">
        <div className="container-chap">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-black tracking-tight text-ink-900 sm:text-3xl">From application to first payout</h2>
            <p className="mt-2 text-sm text-ink-500">A simple, transparent onboarding process.</p>
          </div>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
            {steps.map((s, i) => (
              <li key={s.title} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
                <div className="flex items-center justify-between">
                  <span className="grid h-10 w-10 place-items-center rounded-xl bg-ink-950 text-sun-400">
                    <s.icon className="h-5 w-5" />
                  </span>
                  <span className="text-3xl font-black text-ink-100">0{i + 1}</span>
                </div>
                <h3 className="mt-3 text-sm font-extrabold text-ink-900">{s.title}</h3>
                <p className="mt-1 text-xs leading-relaxed text-ink-500">{s.body}</p>
              </li>
            ))}
          </ol>
        </div>
      </section>

      {/* Requirements + FAQ */}
      <section className="container-chap py-14">
        <div className="grid gap-6 lg:grid-cols-[0.9fr_1.1fr]">
          <div className="relative overflow-hidden rounded-3xl bg-ink-950 p-6 text-white shadow-pop sm:p-8">
            <PhotoBackdrop image="/banners/card-supplier.jpg" variant="vertical" position="object-right" />
            <div className="relative">
            <h2 className="text-xl font-black tracking-tight">What we look for</h2>
            <ul className="mt-5 space-y-3.5 text-sm text-ink-200">
              {[
                "Genuine, authentic products with clear warranty and sourcing.",
                "Reliable stock levels and a fulfilment capacity you can commit to.",
                "Dispatch within the fulfilment deadline shown on each order.",
                "A clear return policy — at least the CHAP customer return window.",
                "Accurate product information, images and specifications.",
                "Responsive communication through the supplier portal.",
              ].map((r) => (
                <li key={r} className="flex gap-2.5">
                  <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
                  <span>{r}</span>
                </li>
              ))}
            </ul>
            <div className="mt-6 flex items-center gap-2 rounded-2xl bg-white/5 p-3.5 text-xs text-ink-300">
              <Clock className="h-4 w-4 shrink-0 text-sun-400" />
              Applications are typically reviewed within 2–3 business days.
            </div>
            <Link href={ctaHref} className={buttonClasses("sun", "md", "mt-6")}>
              {ctaLabel} <ArrowRight className="h-4 w-4" />
            </Link>
            </div>
          </div>

          <div>
            <h2 className="text-xl font-black tracking-tight text-ink-900 sm:text-2xl">Supplier questions, answered</h2>
            <div className="mt-4 space-y-3">
              {faqs.map((f) => (
                <details key={f.q} className="group rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
                  <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-extrabold text-ink-900">
                    {f.q}
                    <span className="text-lg leading-none text-emerald-600 transition group-open:rotate-45">+</span>
                  </summary>
                  <p className="mt-3 text-sm leading-relaxed text-ink-600">{f.a}</p>
                </details>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container-chap">
        <div className="relative overflow-hidden rounded-3xl bg-ink-950 px-6 py-10 text-center text-white sm:px-12">
          <PhotoBackdrop image="/banners/strip-suppliers.jpg" variant="center" position="object-right" />
          <h2 className="relative text-2xl font-black tracking-tight sm:text-3xl">Have products Kenyans want?</h2>
          <p className="relative mx-auto mt-2 max-w-lg text-sm text-white/85">
            Apply today and let CHAP bring the customers to you. Our partnerships team will guide you through verification and onboarding.
          </p>
          <Link href={ctaHref} className={buttonClasses("sun", "lg", "relative mt-6")}>
            {ctaLabel} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}

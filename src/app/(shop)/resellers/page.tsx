import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Banknote,
  CheckCircle2,
  Clock,
  Link2,
  Share2,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
  Wallet,
} from "lucide-react";
import { PhotoBackdrop } from "@/components/shop/PhotoBackdrop";
import { getSettings } from "@/lib/settings";
import { getSessionUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { buttonClasses } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Reseller Programme — Earn Money Sharing CHAP Deals",
  description:
    "Join the CHAP Reseller Programme free. Share your unique link, earn commission on every delivered order, and get paid via M-Pesa. No stock, no upfront costs.",
  alternates: { canonical: "/resellers" },
};

const steps = [
  {
    icon: Users,
    title: "Join for free",
    body: "Create a CHAP account and fill in a short application. It takes under 2 minutes — no fees, no stock and no minimum sales.",
  },
  {
    icon: Link2,
    title: "Share your link",
    body: "Get a unique referral link and product links. Share deals on WhatsApp, TikTok, Instagram, X or with friends and family.",
  },
  {
    icon: Sparkles,
    title: "Customers shop & save",
    body: "When someone buys through your link within the cookie window, the sale is attributed to you automatically — even if they browse first and buy later.",
  },
  {
    icon: Wallet,
    title: "Get paid via M-Pesa",
    body: "Commission is confirmed after the order is delivered and the return window closes, then paid straight to your M-Pesa number.",
  },
];

const faqs = [
  {
    q: "How much commission do I earn?",
    a: "You earn a commission on the product value of every order placed through your link. The standard rate is a percentage of each product's selling price, and some products carry boosted rates shown in your reseller dashboard.",
  },
  {
    q: "When do I get paid?",
    a: "Commissions become payable only after the order has been delivered and the return window has passed. Once your available balance reaches the minimum payout threshold, request a payout from your dashboard and we send it to your M-Pesa number.",
  },
  {
    q: "Do I need to buy stock or handle delivery?",
    a: "No. CHAP handles the products, payments, delivery and customer support. You simply share deals you love — we do the rest.",
  },
  {
    q: "How long does my link track a customer?",
    a: "Your referral cookie lasts 30 days. If a customer clicks your link and buys within that period, you get the commission. Last click wins.",
  },
  {
    q: "Can I refer myself?",
    a: "No. Self-referrals and orders placed on your own account do not earn commission. Spam, misleading claims and bidding on CHAP branded search terms are not allowed.",
  },
];

export default async function ResellersLandingPage() {
  const [settings, user] = await Promise.all([getSettings(), getSessionUser()]);
  const reseller = user ? await db.reseller.findUnique({ where: { userId: user.id }, select: { code: true } }) : null;
  const ctaHref = reseller ? "/reseller" : "/resellers/register";
  const ctaLabel = reseller ? "Go to my reseller dashboard" : "Join free — start earning";

  return (
    <div className="pb-10">
      {/* Hero */}
      <section className="relative overflow-hidden bg-ink-950">
        <PhotoBackdrop image="/banners/page-resellers.jpg" variant="hero" />
        <div className="container-chap relative grid items-center gap-10 py-12 sm:py-16 lg:grid-cols-[1.15fr_0.85fr]">
          <div>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-sun-300">
              <TrendingUp className="h-3.5 w-3.5" /> CHAP Reseller Programme
            </span>
            <h1 className="mt-4 max-w-2xl text-3xl font-black leading-tight tracking-tight text-white sm:text-5xl">
              Share super deals. <span className="text-sun-400">Earn real money.</span>
            </h1>
            <p className="mt-4 max-w-xl text-sm leading-relaxed text-ink-200 sm:text-base">
              Turn your WhatsApp groups, TikTok, Instagram and network into income. Recommend genuine products Kenyans love — we handle stock,
              payments, delivery and support. You earn commission on every delivered sale.
            </p>
            <div className="mt-7 flex flex-wrap items-center gap-3">
              <Link href={ctaHref} className={buttonClasses("sun", "lg")}>
                {ctaLabel} <ArrowRight className="h-4 w-4" />
              </Link>
              <a href="#how-it-works" className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/20 px-5 text-sm font-bold text-white transition hover:bg-white/10">
                See how it works
              </a>
            </div>
            <div className="mt-8 grid max-w-lg grid-cols-3 gap-3">
              <div className="rounded-2xl bg-white/5 p-3.5">
                <p className="text-2xl font-black text-sun-400">{settings.defaultResellerCommissionPct}%+</p>
                <p className="mt-0.5 text-[11px] font-semibold text-ink-300">commission per sale</p>
              </div>
              <div className="rounded-2xl bg-white/5 p-3.5">
                <p className="text-2xl font-black text-white">{settings.resellerCookieDays} days</p>
                <p className="mt-0.5 text-[11px] font-semibold text-ink-300">referral tracking</p>
              </div>
              <div className="rounded-2xl bg-white/5 p-3.5">
                <p className="text-2xl font-black text-white">M-Pesa</p>
                <p className="mt-0.5 text-[11px] font-semibold text-ink-300">fast payouts</p>
              </div>
            </div>
          </div>

          {/* Earnings illustration */}
          <div className="relative mx-auto w-full max-w-md">
            <div className="rounded-3xl border border-white/10 bg-white/[0.06] p-5 shadow-pop">
              <div className="flex items-center justify-between">
                <p className="text-xs font-bold uppercase tracking-wider text-ink-300">Example monthly earnings</p>
                <BadgeCheck className="h-5 w-5 text-sun-400" />
              </div>
              <div className="mt-4 space-y-3">
                {[
                  { label: "10 sales · KES 3,500 avg order", value: Math.round(10 * 350000 * (settings.defaultResellerCommissionPct / 100)) },
                  { label: "25 sales · KES 3,500 avg order", value: Math.round(25 * 350000 * (settings.defaultResellerCommissionPct / 100)) },
                  { label: "50 sales · KES 3,500 avg order", value: Math.round(50 * 350000 * (settings.defaultResellerCommissionPct / 100)) },
                ].map((row, i) => (
                  <div key={i} className="rounded-2xl bg-ink-950/60 p-4">
                    <p className="text-[11px] font-semibold text-ink-400">{row.label}</p>
                    <p className="mt-1 text-xl font-black text-sun-400">{formatKES(row.value)}</p>
                  </div>
                ))}
              </div>
              <p className="mt-3 text-[10px] leading-relaxed text-ink-400">
                Illustrative only, based on {settings.defaultResellerCommissionPct}% standard commission. Actual earnings depend on products sold and
                delivered orders.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Value props */}
      <section className="container-chap -mt-6 relative">
        <div className="grid gap-3 rounded-3xl border border-ink-100 bg-white p-4 shadow-pop sm:grid-cols-2 lg:grid-cols-4">
          {[
            { icon: Banknote, title: "Zero upfront cost", body: "Free to join. No stock, no inventory risk." },
            { icon: Share2, title: "Share what you love", body: "Unique links for any product, category or deal." },
            { icon: ShieldCheck, title: "Trusted by shoppers", body: "Genuine products, M-Pesa checkout, 47-county delivery." },
            { icon: Clock, title: "Transparent tracking", body: "See clicks, orders and commissions in real time." },
          ].map((f) => (
            <div key={f.title} className="flex gap-3 rounded-2xl p-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                <f.icon className="h-5 w-5" />
              </span>
              <div>
                <p className="text-sm font-extrabold text-ink-900">{f.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{f.body}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section id="how-it-works" className="container-chap py-14">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-black tracking-tight text-ink-900 sm:text-3xl">How the reseller programme works</h2>
          <p className="mt-2 text-sm text-ink-500">From sign-up to payout in four simple steps.</p>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {steps.map((s, i) => (
            <div key={s.title} className="relative rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
              <span className="absolute right-4 top-4 text-4xl font-black text-ink-100">0{i + 1}</span>
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-ink-950 text-sun-400">
                <s.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-base font-extrabold text-ink-900">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{s.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Commission & payout terms */}
      <section className="bg-ink-50/70 py-14">
        <div className="container-chap grid gap-6 lg:grid-cols-2">
          <div className="rounded-3xl border border-ink-100 bg-white p-6 shadow-card sm:p-8">
            <h2 className="text-xl font-black tracking-tight text-ink-900">Commission you can count on</h2>
            <ul className="mt-4 space-y-3.5 text-sm text-ink-600">
              <li className="flex gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  <strong className="text-ink-900">Standard {settings.defaultResellerCommissionPct}% commission</strong> on the product value of each
                  attributed order, with boosted rates on selected products.
                </span>
              </li>
              <li className="flex gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  <strong className="text-ink-900">{settings.resellerCookieDays}-day tracking window</strong> — last click wins, so you earn when
                  your link leads to a purchase.
                </span>
              </li>
              <li className="flex gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  <strong className="text-ink-900">Paid after delivery + return window</strong> — this protects customers and keeps payouts fair for
                  everyone.
                </span>
              </li>
              <li className="flex gap-2.5">
                <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
                <span>
                  <strong className="text-ink-900">Minimum payout {formatKES(settings.resellerMinPayoutCents)}</strong> via M-Pesa. Request a payout
                  from your dashboard once your available balance qualifies.
                </span>
              </li>
            </ul>
            <Link href={ctaHref} className={buttonClasses("primary", "md", "mt-6")}>
              {ctaLabel} <ArrowRight className="h-4 w-4" />
            </Link>
          </div>

          <div className="rounded-3xl border border-ink-100 bg-white p-6 shadow-card sm:p-8">
            <h2 className="text-xl font-black tracking-tight text-ink-900">Commission lifecycle</h2>
            <ol className="mt-5 space-y-4">
              {[
                { title: "Pending", body: "Order placed through your link. Commission is recorded and shown as pending." },
                { title: "Confirmed", body: "Order delivered and the return window has passed with no refund." },
                { title: "Available", body: "Commission is added to your withdrawable balance." },
                { title: "Paid", body: "Payout sent to your M-Pesa number once requested." },
              ].map((stage, i) => (
                <li key={stage.title} className="flex gap-3">
                  <span className="grid h-7 w-7 shrink-0 place-items-center rounded-full bg-brand-600 text-xs font-extrabold text-white">{i + 1}</span>
                  <div>
                    <p className="text-sm font-extrabold text-ink-900">{stage.title}</p>
                    <p className="mt-0.5 text-xs leading-relaxed text-ink-500">{stage.body}</p>
                  </div>
                </li>
              ))}
            </ol>
          </div>
        </div>
      </section>

      {/* FAQ */}
      <section className="container-chap py-14">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-center text-2xl font-black tracking-tight text-ink-900 sm:text-3xl">Reseller questions, answered</h2>
          <div className="mt-6 space-y-3">
            {faqs.map((f) => (
              <details key={f.q} className="group rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
                <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-extrabold text-ink-900">
                  {f.q}
                  <span className="text-lg leading-none text-brand-600 transition group-open:rotate-45">+</span>
                </summary>
                <p className="mt-3 text-sm leading-relaxed text-ink-600">{f.a}</p>
              </details>
            ))}
          </div>
        </div>
      </section>

      {/* CTA */}
      <section className="container-chap">
        <div className="relative overflow-hidden rounded-3xl bg-ink-950 px-6 py-10 text-center text-white sm:px-12">
          <PhotoBackdrop image="/banners/card-reseller.jpg" variant="center" position="object-center" />
          <h2 className="relative text-2xl font-black tracking-tight sm:text-3xl">Ready to earn with CHAP?</h2>
          <p className="relative mx-auto mt-2 max-w-lg text-sm text-white/85">
            Join hundreds of Kenyan resellers earning commission by sharing genuine deals. It&apos;s free and takes less than two minutes.
          </p>
          <Link href={ctaHref} className={buttonClasses("sun", "lg", "relative mt-6")}>
            {ctaLabel} <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}

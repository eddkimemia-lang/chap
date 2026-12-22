import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  CalendarClock,
  Check,
  ChevronRight,
  Clock,
  Home,
  MapPin,
  ShieldCheck,
  Smartphone,
  Sparkles,
  Truck,
  Wallet,
} from "lucide-react";
import { getSettings } from "@/lib/settings";
import { formatKES } from "@/lib/money";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { whatsappUrl } from "@/lib/whatsapp";
import { LIPA_MIN_ORDER_CENTS, LIPA_TERM_WEEKS, clampDepositPct, clampInterestPct, quoteLipaPlan } from "@/modules/installments/plans";
import { getProductsByCategorySlugs } from "@/modules/catalog/queries";
import { breadcrumbJsonLd, faqJsonLd, siteUrl } from "@/lib/seo";
import { ProductRail } from "@/components/shop/ProductRail";
import { PhotoBackdrop } from "@/components/shop/PhotoBackdrop";
import { buttonClasses } from "@/components/ui/Button";

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSettings();
  const pct = clampDepositPct(settings.lipaMdogoDepositPct);
  const interestPct = clampInterestPct(settings.lipaMdogoInterestPct);
  const interestLine =
    interestPct > 0 ? `${interestPct}% interest on the financed balance` : "0% interest";
  return {
    title: "Lipa Mdogo Mdogo — Buy Phones & Laptops on Weekly Installments in Kenya",
    description: `Own the latest phones, laptops and home appliances today with Lipa Mdogo Mdogo. Pay a ${pct}% deposit via M-Pesa, then weekly installments over 4, 8, 12 or 24 weeks at ${interestLine}. No credit checks. Delivered across all 47 counties.`,
    keywords: [
      "Lipa Mdogo Mdogo",
      "Lipa Mdogo Mdogo phones Kenya",
      "buy phones on installments Kenya",
      "laptops on installments Kenya",
      "buy now pay later Kenya",
      "phones hire purchase Kenya",
      "weekly M-Pesa installments",
      "lipa mdogo mdogo CHAP",
    ],
    alternates: { canonical: "/lipa-mdogo-mdogo" },
    openGraph: {
      title: "Lipa Mdogo Mdogo — Own it today, pay small small | CHAP Kenya",
      description: `${pct}% deposit today, weekly M-Pesa installments, ${interestLine}. Shop phones, laptops and home appliances on Lipa Mdogo Mdogo at CHAP Super Deals.`,
      url: "/lipa-mdogo-mdogo",
      images: [{ url: "/banners/hero-payday.jpg", alt: "Lipa Mdogo Mdogo at CHAP Super Deals" }],
    },
    twitter: { card: "summary_large_image", title: "Lipa Mdogo Mdogo — pay small small | CHAP Kenya", description: `${pct}% deposit + weekly M-Pesa installments at ${interestLine}.` },
  };
}

const EXAMPLE_PRICES = [299_900, 999_900, 2_799_900, 7_699_900]; // KES 2,999 · 9,999 · 27,999 · 76,999
const SAMPLE_LABELS = ["From KES 2,999", "Around KES 9,999", "Around KES 27,999", "Around KES 76,999"];

export default async function LipaMdogoMdogoPage() {
  const [settings, gadgets] = await Promise.all([
    getSettings(),
    getProductsByCategorySlugs(["phones-tablets", "laptops-computers", "tv-audio", "electronics"], 10),
  ]);
  const pct = clampDepositPct(settings.lipaMdogoDepositPct);
  const interestPct = clampInterestPct(settings.lipaMdogoInterestPct);
  const maxCents = settings.lipaMdogoMaxCents;
  const enabled = settings.lipaMdogoEnabled;
  const example8 = quoteLipaPlan(2_799_900, 8, pct, interestPct); // used in copy for a typical phone

  const faqs = [
    {
      q: "What is Lipa Mdogo Mdogo?",
      a: `Lipa Mdogo Mdogo ("pay small small") is CHAP's installment plan for eligible electronics — phones, tablets, laptops, computers, TVs, audio, gaming and home appliances. You pay a ${pct}% deposit today via M-Pesa, the remaining balance attracts ${interestPct}% interest, and you spread the total over easy weekly M-Pesa installments — choose 4, 8, 12 or 24 weeks at checkout. Fashion, beauty, groceries and other non-electronic items are not eligible.`,
    },
    {
      q: "How much deposit do I pay today?",
      a: `The deposit is ${pct}% of your order total, rounded to the nearest shilling. For example, a ${formatKES(2_799_900)} order needs a ${formatKES(example8.depositCents)} deposit today, then ${formatKES(example8.installmentCents)} per week for 8 weeks (total payable ${formatKES(example8.totalCents)}, including ${formatKES(example8.interestCents)} interest).`,
    },
    {
      q: "Does Lipa Mdogo Mdogo charge interest? Are there any hidden fees?",
      a: `Lipa Mdogo Mdogo charges ${interestPct}% flat interest on the financed balance (the amount left after your deposit), with no hidden fees. Your deposit, interest and total payable are shown clearly at checkout before you confirm your plan. Plans are available for orders from KES 1,500 up to ${formatKES(maxCents)}.`,
    },
    {
      q: "How do I pay my weekly installments?",
      a: "We send an M-Pesa STK Push to your Safaricom number for each installment. You can pay from the secure payment page straight after checkout or anytime from your account order page, and we send email/SMS reminders before each due date.",
    },
    {
      q: "When will my order be delivered?",
      a: "We reserve your item(s) as soon as your plan starts. Your order is packed and dispatched as soon as the final installment clears, then delivered across all 47 counties in 1–4 business days.",
    },
    {
      q: "What if I miss a payment or want to cancel?",
      a: `You can pay any installment early, and plans cancelled before dispatch are refunded for everything you've paid. If a payment is late we'll remind you by SMS/email; unpaid plans may be cancelled and the reserved item released.`,
    },
    {
      q: "Can I pay on delivery instead?",
      a: "Yes — in approved counties you can choose Pay on delivery (cash or M-Pesa to the rider) at checkout for eligible orders. See our Pay on delivery page for coverage and limits.",
    },
  ];

  const jsonLd = [
    breadcrumbJsonLd([
      { name: "Home", url: "/" },
      { name: "Lipa Mdogo Mdogo", url: "/lipa-mdogo-mdogo" },
    ]),
    faqJsonLd(faqs.map((f) => ({ question: f.q, answer: f.a }))),
  ];
  const url = siteUrl();

  return (
    <div className="pb-4">
      {jsonLd.map((j, i) => (
        <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(j) }} />
      ))}

      {/* Hero */}
      <section className="relative overflow-hidden bg-ink-950 text-white">
        <PhotoBackdrop image="/banners/hero-payday.jpg" variant="hero" position="object-right" />
        <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(3,7,18,0.96)_0%,rgba(3,7,18,0.88)_40%,rgba(3,7,18,0.45)_72%,rgba(3,7,18,0.08)_100%)] max-md:bg-[linear-gradient(0deg,rgba(3,7,18,0.96)_0%,rgba(3,7,18,0.86)_60%,rgba(3,7,18,0.5)_100%)]" />
        <div className="container-chap relative py-10 sm:py-16">
          <nav className="mb-5 flex items-center gap-1.5 text-xs text-ink-200" aria-label="Breadcrumb">
            <Link href="/" className="inline-flex items-center gap-1 hover:text-white">
              <Home className="h-3.5 w-3.5" /> Home
            </Link>
            <ChevronRight className="h-3.5 w-3.5 text-white/45" />
            <span className="font-semibold text-white">Lipa Mdogo Mdogo</span>
          </nav>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-sun-500 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-white">
            <CalendarClock className="h-3.5 w-3.5" /> Lipa Mdogo Mdogo · {interestPct}% interest
          </span>
          <h1 className="mt-3 max-w-3xl text-3xl font-black leading-[1.08] tracking-tight sm:text-5xl">
            Own it today. <span className="text-sun-400">Pay small small.</span>
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-ink-200 sm:text-base">
            Kenya&apos;s smart way to buy phones, laptops, TVs and home appliances. Pay just{" "}
            <strong className="text-white">{pct}% deposit</strong> today via M-Pesa, then spread the rest over easy weekly installments for{" "}
            <strong className="text-white">4, 8, 12 or 24 weeks</strong>. No credit checks. Clear{" "}
            <strong className="text-white">{interestPct}% interest</strong> on the financed balance. No hidden fees. Available on eligible
            electronics only — not fashion, beauty or groceries.
          </p>
          <div className="mt-4 flex flex-wrap gap-2 text-xs font-semibold text-ink-100">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
              <Check className="h-3.5 w-3.5 text-emerald-400" /> From {formatKES(LIPA_MIN_ORDER_CENTS)}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
              <Check className="h-3.5 w-3.5 text-emerald-400" /> Up to {formatKES(maxCents)}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1.5">
              <Check className="h-3.5 w-3.5 text-emerald-400" /> Delivered to all 47 counties
            </span>
          </div>
          <div className="mt-6 flex flex-wrap gap-3">
            <Link href="/products" className={buttonClasses("sun", "lg")}>
              Shop gadgets on Lipa Mdogo Mdogo <ArrowRight className="h-4 w-4" />
            </Link>
            <Link href="/deals" className={buttonClasses("outline", "lg", "!border-white/30 !bg-white/10 !text-white hover:!bg-white/20")}>
              See today&apos;s Super Deals
            </Link>
          </div>
          <p className="mt-4 text-[11px] text-ink-300">
            {enabled
              ? `Choose "Lipa Mdogo Mdogo" at checkout. Example: a ${formatKES(2_799_900)} order = ${formatKES(example8.depositCents)} today + ${formatKES(example8.installmentCents)}/week × 8 (total ${formatKES(example8.totalCents)} incl. ${formatKES(example8.interestCents)} interest).`
              : "Lipa Mdogo Mdogo is temporarily unavailable — please check back soon or pay via M-Pesa / on delivery."}
          </p>
        </div>
      </section>

      {/* Trust strip */}
      <section className="container-chap -mt-5 relative z-10">
        <div className="grid grid-cols-2 gap-2.5 rounded-2xl border border-ink-100 bg-white p-3 shadow-pop sm:grid-cols-4">
          {[
            { icon: <CalendarClock className="h-4 w-4" />, title: `${interestPct}% interest`, text: "On the financed balance" },
            { icon: <Wallet className="h-4 w-4" />, title: `${pct}% deposit`, text: "Pay today via M-Pesa" },
            { icon: <Smartphone className="h-4 w-4" />, title: "Weekly M-Pesa", text: "STK Push in seconds" },
            { icon: <Truck className="h-4 w-4" />, title: "Reserved for you", text: "Dispatched once fully paid" },
          ].map((item) => (
            <div key={item.title} className="flex items-center gap-2.5 rounded-xl bg-ink-50/70 px-3 py-2.5">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-white text-brand-600 shadow-card">{item.icon}</span>
              <div className="min-w-0">
                <p className="truncate text-[13px] font-extrabold text-ink-900">{item.title}</p>
                <p className="truncate text-[11px] text-ink-500">{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* How it works */}
      <section className="container-chap py-10 sm:py-12">
        <div className="mx-auto max-w-2xl text-center">
          <span className="text-[11px] font-extrabold uppercase tracking-widest text-brand-600">How Lipa Mdogo Mdogo works</span>
          <h2 className="mt-2 text-2xl font-black tracking-tight text-ink-900 sm:text-3xl">Four simple steps from cart to doorstep</h2>
          <p className="mt-2 text-sm text-ink-500">No paperwork, no loan apps, no credit checks — just your Safaricom M-Pesa line and a plan that fits your pocket.</p>
        </div>
        <ol className="mt-7 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {[
            { n: "1", title: "Pick your gadget", text: "Add any eligible phone, laptop, TV or appliance (orders from KES 1,500 to " + formatKES(maxCents) + ") to your cart." },
            { n: "2", title: "Choose Lipa Mdogo Mdogo", text: `At checkout select Lipa Mdogo Mdogo, pick 4, 8, 12 or 24 weeks, and pay the ${pct}% deposit (${formatKES(example8.depositCents)} on a ${formatKES(2_799_900)} phone) via M-Pesa STK Push.` },
            { n: "3", title: "Pay small small weekly", text: "We send an M-Pesa prompt for each weekly installment and remind you by SMS and email. Pay early anytime." },
            { n: "4", title: "Delivered when fully paid", text: "Your item stays reserved. Once the last installment clears we pack and dispatch to your door, courier or pickup point." },
          ].map((s) => (
            <li key={s.n} className="relative rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
              <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-600 text-sm font-black text-white">{s.n}</span>
              <h3 className="mt-3 text-base font-extrabold text-ink-900">{s.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{s.text}</p>
            </li>
          ))}
        </ol>
      </section>

      {/* Example plans */}
      <section className="container-chap pb-4">
        <div className="overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
          <div className="flex flex-wrap items-end justify-between gap-2 border-b border-ink-100 bg-ink-50/60 px-5 py-4">
            <div>
              <h2 className="text-lg font-extrabold tracking-tight text-ink-900">Real example plans</h2>
              <p className="mt-0.5 text-xs text-ink-500">8-week Lipa Mdogo Mdogo plans at {pct}% deposit · {interestPct}% interest on the financed balance · exact prices confirmed at checkout.</p>
            </div>
            <Link href="/products" className="text-xs font-bold text-brand-600 hover:text-brand-700">
              Shop all products →
            </Link>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-ink-50/40 text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3">Typical order</th>
                  <th className="px-4 py-3 text-right">Order price</th>
                  <th className="px-4 py-3 text-right">Deposit today ({pct}%)</th>
                  <th className="px-4 py-3 text-right">Weekly × 8</th>
                  <th className="px-4 py-3 text-right">Interest ({interestPct}%)</th>
                  <th className="px-5 py-3 text-right">Total you pay</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {EXAMPLE_PRICES.map((cents, i) => {
                  const q = quoteLipaPlan(cents, 8, pct, interestPct);
                  return (
                    <tr key={cents}>
                      <td className="px-5 py-3.5 font-semibold text-ink-800">{SAMPLE_LABELS[i]}</td>
                      <td className="px-4 py-3.5 text-right text-ink-700">{formatKES(cents)}</td>
                      <td className="px-4 py-3.5 text-right font-extrabold text-ink-900">{formatKES(q.depositCents)}</td>
                      <td className="px-4 py-3.5 text-right font-bold text-brand-700">
                        {formatKES(q.installmentCents)} <span className="text-[11px] font-semibold text-ink-400">× {q.weeks}</span>
                      </td>
                      <td className="px-4 py-3.5 text-right font-semibold text-ink-600">{formatKES(q.interestCents)}</td>
                      <td className="px-5 py-3.5 text-right font-extrabold text-ink-900">{formatKES(q.totalCents)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
          <p className="border-t border-ink-100 px-5 py-3 text-[11px] text-ink-400">
            Interest is a flat {interestPct}% of the balance after your deposit. Weekly amounts are rounded up to whole shillings; the final installment is adjusted so
            the installments add up to the financed balance exactly. Terms available: {LIPA_TERM_WEEKS.join(", ")} weeks.
          </p>
        </div>
      </section>

      {/* Eligible gadgets */}
      {gadgets.length > 0 && (
        <ProductRail
          title="Gadgets you can Lipa Mdogo Mdogo"
          subtitle="Phones, laptops, TVs and electronics — own them today from a small deposit"
          href="/products"
          icon={<Sparkles className="h-4 w-4" />}
          products={gadgets}
        />
      )}

      {/* Why + pay on delivery */}
      <section className="container-chap py-8">
        <div className="grid gap-4 lg:grid-cols-3">
          <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card lg:col-span-2">
            <h2 className="text-lg font-extrabold tracking-tight text-ink-900">Why Kenyans choose Lipa Mdogo Mdogo at CHAP</h2>
            <ul className="mt-3 grid gap-3 sm:grid-cols-2">
              {[
                { icon: <BadgeCheck className="h-4 w-4" />, title: "Genuine gadgets, honest prices", text: "Phones, laptops and appliances sourced from authorised distributors and verified suppliers — with warranty." },
                { icon: <ShieldCheck className="h-4 w-4" />, title: "M-Pesa secured", text: "Every installment is collected via a Safaricom STK Push and confirmed server-side. We never ask for your PIN." },
                { icon: <Clock className="h-4 w-4" />, title: "Flexible weekly plan", text: `${pct}% deposit, ${interestPct}% interest on the financed balance, then 4, 8, 12 or 24 weekly payments. Pay early or from your account whenever you like.` },
                { icon: <MapPin className="h-4 w-4" />, title: "Countrywide delivery", text: "Doorstep, courier or pickup point in all 47 counties once your plan is fully paid." },
              ].map((b) => (
                <li key={b.title} className="flex gap-3 rounded-xl bg-ink-50/60 p-3.5">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-lg bg-white text-brand-600 shadow-card">{b.icon}</span>
                  <span>
                    <strong className="block text-sm font-extrabold text-ink-900">{b.title}</strong>
                    <span className="mt-0.5 block text-xs leading-relaxed text-ink-500">{b.text}</span>
                  </span>
                </li>
              ))}
            </ul>
          </div>
          <div className="rounded-2xl bg-ink-950 p-5 text-white">
            <span className="text-[11px] font-extrabold uppercase tracking-widest text-sun-400">Prefer to pay on delivery?</span>
            <h3 className="mt-2 text-lg font-extrabold">Order now, pay when it arrives</h3>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-300">
              In approved counties you can pay cash (or M-Pesa to the rider) when your order arrives — up to{" "}
              {formatKES(settings.codMaxCents)}. High-value orders get a quick confirmation call before dispatch.
            </p>
            <div className="mt-4 flex flex-wrap gap-2">
              <Link href="/pay-on-delivery" className={buttonClasses("sun", "sm")}>
                Pay on delivery details <ArrowRight className="h-3.5 w-3.5" />
              </Link>
              <Link href="/products" className={buttonClasses("outline", "sm", "!border-white/25 !bg-white/10 !text-white hover:!bg-white/20")}>
                Start shopping
              </Link>
            </div>
          </div>
        </div>
      </section>

      {/* FAQs */}
      <section className="container-chap pb-10">
        <div className="mx-auto max-w-3xl">
          <h2 className="text-center text-2xl font-black tracking-tight text-ink-900">Lipa Mdogo Mdogo questions, answered</h2>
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
          <p className="mt-5 text-center text-xs text-ink-400">
            More answers on the <Link href="/faq" className="font-bold text-brand-600 hover:underline">Help Centre</Link> or{" "}
            <a href={whatsappUrl(settings.whatsappNumber, "Hi CHAP! I have a question about Lipa Mdogo Mdogo.")} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 font-bold text-emerald-600 hover:underline">
              <WhatsAppIcon className="h-3.5 w-3.5" /> WhatsApp us
            </a>
            .
          </p>
        </div>
      </section>

      {/* Final CTA */}
      <section className="container-chap">
        <div className="relative overflow-hidden rounded-2xl bg-brand-700 p-6 text-white sm:p-8">
          <div className="relative flex flex-col items-start justify-between gap-4 sm:flex-row sm:items-center">
            <div>
              <h2 className="text-xl font-black tracking-tight sm:text-2xl">That gadget won&apos;t buy itself — Lipa Mdogo Mdogo it.</h2>
              <p className="mt-1 text-sm text-brand-100">Add to cart, choose Lipa Mdogo Mdogo at checkout, pay {pct}% today. It&apos;s that simple.</p>
            </div>
            <div className="flex flex-wrap gap-2">
              <Link href="/products" className={buttonClasses("sun", "lg", "shrink-0")}>
                Shop now <ArrowRight className="h-4 w-4" />
              </Link>
              <Link href="/track" className={buttonClasses("outline", "lg", "shrink-0 !border-white/30 !bg-white/10 !text-white hover:!bg-white/20")}>
                <Clock className="h-4 w-4" /> Track an order
              </Link>
            </div>
          </div>
        </div>
        <p className="mt-3 text-center text-[11px] text-ink-400">
          Lipa Mdogo Mdogo is a CHAP in-house installment plan for eligible electronics (phones, tablets, laptops, computers, TVs, audio, gaming and home appliances). {pct}% deposit required, with {interestPct}% flat interest on the financed balance; available for eligible orders between {formatKES(LIPA_MIN_ORDER_CENTS)} and{" "}
          {formatKES(maxCents)}. Pay on delivery availability varies by county. See <Link href="/terms" className="underline">Terms</Link> and{" "}
          <Link href="/faq" className="underline">FAQs</Link>. {url.replace(/^https?:\/\//, "")}
        </p>
      </section>
    </div>
  );
}

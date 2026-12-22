import type { Metadata } from "next";
import Link from "next/link";
import { HelpCircle, Truck, RotateCcw, ShieldCheck, Wallet } from "lucide-react";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { whatsappUrl as buildWhatsAppUrl } from "@/lib/whatsapp";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { formatKES } from "@/lib/money";
import { PhotoBackdrop } from "@/components/shop/PhotoBackdrop";

export const metadata: Metadata = {
  title: "Help Centre — M-Pesa, Lipa Mdogo Mdogo, Pay on Delivery & Delivery FAQs",
  description:
    "Answers to common questions about shopping on CHAP: M-Pesa payments, Lipa Mdogo Mdogo weekly installments, pay on delivery, delivery across all 47 counties, returns, loyalty points, resellers and suppliers.",
  keywords: ["CHAP FAQ", "Lipa Mdogo Mdogo questions", "M-Pesa payment help Kenya", "pay on delivery Kenya", "CHAP delivery", "CHAP returns", "CHAP help centre"],
  alternates: { canonical: "/faq" },
  openGraph: {
    title: "Help Centre — CHAP Kenya FAQs",
    description: "M-Pesa, Lipa Mdogo Mdogo, pay on delivery, delivery across Kenya, returns and more — answered.",
    url: "/faq",
    images: [{ url: "/banners/hero-super-deals.jpg", alt: "CHAP Help Centre" }],
  },
};

type FaqRow = { id: string; question: string; answer: string; category: string | null };

const FALLBACK_FAQS: FaqRow[] = [
  { id: "f1", category: "Orders & Payment", question: "How do I pay for my order?", answer:
      "You can pay securely with M-Pesa via STK Push — you'll receive a prompt on your phone to enter your M-Pesa PIN. You can also use Lipa Mdogo Mdogo (30% deposit today, then weekly M-Pesa installments with 10% interest on the financed balance), choose pay on delivery (cash on delivery) in approved zones for eligible orders, or pay by manual bank transfer where shown at checkout. We never ask for your M-Pesa PIN on WhatsApp or over the phone." },
  { id: "f-lipa-1", category: "Lipa Mdogo Mdogo & Pay on Delivery", question: "What is Lipa Mdogo Mdogo and how does it work?", answer:
      "Lipa Mdogo Mdogo (\"pay small small\") is CHAP's installment plan for eligible electronics — phones, tablets, laptops, computers, TVs, audio, gaming and home appliances. Add an eligible gadget to your cart, choose Lipa Mdogo Mdogo at checkout, pick a 4, 8, 12 or 24 week plan, and pay a 30% deposit today via M-Pesa. The remaining balance attracts 10% interest and is split into weekly M-Pesa installments. We reserve your item and dispatch it as soon as the plan is fully paid — delivered across all 47 counties. Fashion, beauty, groceries and other non-electronic items are not eligible." },
  { id: "f-lipa-2", category: "Lipa Mdogo Mdogo & Pay on Delivery", question: "Does Lipa Mdogo Mdogo charge interest? Are there any fees?", answer:
      "Lipa Mdogo Mdogo charges 10% flat interest on the financed balance (the amount left after your deposit), with no hidden fees. Your deposit, interest and total payable are shown clearly at checkout before you confirm the plan. It is available on eligible electronics — phones, tablets, laptops, computers, TVs, audio, gaming and home appliances — for orders from KES 1,500 up to KES 300,000." },
  { id: "f-lipa-3", category: "Lipa Mdogo Mdogo & Pay on Delivery", question: "How do I pay my weekly Lipa Mdogo Mdogo installments?", answer:
      "We send an M-Pesa STK Push to your Safaricom number for each installment. You can pay from the secure payment page straight after checkout or anytime from your account order page, and we send email and SMS reminders before each due date. You can also pay an installment early." },
  { id: "f-lipa-4", category: "Lipa Mdogo Mdogo & Pay on Delivery", question: "What happens if I miss an installment or cancel my plan?", answer:
      "If a payment is late we'll remind you by SMS and email; unpaid plans may be cancelled and the reserved item released. You can cancel an active plan before dispatch from your account for a refund of everything you've paid. If you completed the plan and the order is cancelled, our finance team processes a refund to your original payment method." },
  { id: "f-lipa-5", category: "Lipa Mdogo Mdogo & Pay on Delivery", question: "How does pay on delivery work?", answer:
      "Choose Pay on delivery at checkout if your county is eligible and your order is within the limit (up to KES 50,000). You can pay cash or M-Pesa to the rider when your order arrives — inspect your items before paying. Orders of KES 15,000 or more get a quick phone or WhatsApp confirmation before dispatch." },
  {
    id: "f2",
    category: "Orders & Payment",
    question: "My M-Pesa payment is still pending. What should I do?",
    answer:
      "If you didn't receive the STK prompt, wait a few seconds and tap 'Send STK push again' on the payment page. If you entered your PIN but the order still shows pending, tap 'I have paid — check status'. M-Pesa confirmations can take a minute during busy periods. Your order is only marked paid once we receive confirmation from M-Pesa.",
  },
  {
    id: "f3",
    category: "Delivery",
    question: "Do you deliver to my county?",
    answer:
      "Yes — CHAP delivers to all 47 counties in Kenya. Doorstep delivery is available in supported towns and estates, and courier or pickup-station delivery is available countrywide. Choose your county and town at checkout to see available options, timelines and fees.",
  },
  {
    id: "f4",
    category: "Delivery",
    question: "How long does delivery take?",
    answer:
      "Nairobi metro orders typically arrive in 1–2 business days, major towns in 2–3 business days and other counties in 2–4 business days. Items fulfilled by marketplace partners may take slightly longer and may arrive separately at no extra delivery cost.",
  },
  {
    id: "f5",
    category: "Returns & Refunds",
    question: "Can I return a product?",
    answer:
      "Yes — eligible items can be returned within our returns window (typically 7 days from delivery) if unused and in original packaging. Personal care, underwear, perishables, digital products and custom items cannot be returned unless faulty. Start a return from your order page in your account.",
  },
  {
    id: "f6",
    category: "Returns & Refunds",
    question: "How long do refunds take?",
    answer:
      "Once your returned item is received and inspected, approved refunds are processed within 5–10 business days to your original payment method — M-Pesa payments go back to the paying M-Pesa number, and cash-on-delivery orders are refunded via M-Pesa.",
  },
  {
    id: "f7",
    category: "Loyalty & Promotions",
    question: "How do loyalty points work?",
    answer:
      "You earn points on every paid order — 1 point for every KES 100 spent, multiplied as you level up through PLUS and VIP tiers. Each point is worth KES 1 at checkout, and you can redeem up to 20% of your cart subtotal. Points are credited when your order is paid.",
  },
  {
    id: "f8",
    category: "Loyalty & Promotions",
    question: "How do I use a promo code?",
    answer:
      "Enter your coupon code in the cart or at checkout and tap Apply. The discount is validated against the campaign rules (minimum spend, eligible products, expiry) and shown before you pay. Only one coupon can be used per order.",
  },
  {
    id: "f9",
    category: "Resellers & Suppliers",
    question: "How do I become a CHAP reseller?",
    answer:
      "Create an account, then apply on the Resellers page. Once approved, you get a unique referral link and a dashboard to track clicks, orders and commissions. Commission is confirmed after delivery and the return window, then paid via M-Pesa.",
  },
  {
    id: "f10",
    category: "Resellers & Suppliers",
    question: "How do I sell my products on CHAP?",
    answer:
      "Apply through the Suppliers page with your business details. After verification, you can list products in your supplier portal with your wholesale price. CHAP handles customers, payments and marketing, and settles your wholesale price on delivered orders.",
  },
];

export default async function FaqPage() {
  let rows: FaqRow[] = [];
  try {
    rows = await db.fAQ.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { question: "asc" }], select: { id: true, question: true, answer: true, category: true } });
  } catch {
    rows = [];
  }
  if (rows.length === 0) rows = FALLBACK_FAQS;

  const settings = await getSettings();
  const groups = new Map<string, FaqRow[]>();
  for (const r of rows) {
    const key = r.category?.trim() || "General";
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key)!.push(r);
  }

  const jsonLd = {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: rows.map((r) => ({
      "@type": "Question",
      name: r.question,
      acceptedAnswer: { "@type": "Answer", text: r.answer },
    })),
  };
  const whatsappUrl = buildWhatsAppUrl(settings.whatsappNumber, "Hi CHAP, I'd like to place an order / ask a question.");

  return (
    <div className="pb-12">
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(jsonLd) }} />

      <section className="relative overflow-hidden bg-ink-950">
        <PhotoBackdrop image="/banners/page-faq.jpg" variant="hero" />
        <div className="container-chap relative py-10 sm:py-14">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-sun-300">
            <HelpCircle className="h-3.5 w-3.5" /> Help centre
          </span>
          <h1 className="mt-3 text-3xl font-black tracking-tight text-white sm:text-4xl">Frequently asked questions</h1>
          <p className="mt-3 max-w-xl text-sm text-ink-200">Everything you need to know about shopping, paying, delivery and partnering with CHAP.</p>
        </div>
      </section>

      <div className="container-chap py-8">
        <div className="grid gap-6 lg:grid-cols-[1fr_300px]">
          <div className="space-y-8">
            {[...groups.entries()].map(([category, items]) => (
              <section key={category}>
                <h2 className="text-lg font-black tracking-tight text-ink-900">{category}</h2>
                <div className="mt-3 space-y-2.5">
                  {items.map((f) => (
                    <details key={f.id} className="group rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
                      <summary className="flex cursor-pointer list-none items-center justify-between gap-4 text-sm font-extrabold text-ink-900">
                        {f.question}
                        <span className="shrink-0 text-lg leading-none text-brand-600 transition group-open:rotate-45">+</span>
                      </summary>
                      <p className="mt-3 whitespace-pre-line text-sm leading-relaxed text-ink-600">{f.answer}</p>
                    </details>
                  ))}
                </div>
              </section>
            ))}
          </div>

          <aside className="space-y-4">
            <div className="relative overflow-hidden rounded-3xl bg-ink-950 p-6 text-white shadow-pop">
              <PhotoBackdrop image="/banners/page-faq.jpg" variant="vertical" position="object-right" />
              <div className="relative">
              <h2 className="text-base font-extrabold">Still need help?</h2>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-300">Our Kenyan support team is available 7 days a week.</p>
              <div className="mt-4 grid gap-2">
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 text-sm font-extrabold text-white hover:bg-emerald-600">
                  <WhatsAppIcon className="h-4 w-4" /> Chat on WhatsApp
                </a>
                <Link href="/account/support" className="inline-flex h-10 items-center justify-center rounded-xl bg-white/10 text-sm font-bold text-white hover:bg-white/20">
                  Open a support ticket
                </Link>
                <Link href="/track" className="inline-flex h-10 items-center justify-center rounded-xl bg-white/10 text-sm font-bold text-white hover:bg-white/20">
                  Track my order
                </Link>
              </div>
              <p className="mt-4 text-[11px] text-ink-400">
                Call {settings.supportPhone} · {settings.supportEmail}
              </p>
              </div>
            </div>

            <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
              <h3 className="text-sm font-extrabold text-ink-900">Quick links</h3>
              <ul className="mt-3 space-y-2.5 text-sm">
                <li>
                  <Link href="/shipping" className="flex items-center gap-2 text-ink-600 hover:text-brand-600">
                    <Truck className="h-4 w-4 text-ink-400" /> Delivery information
                  </Link>
                </li>
                <li>
                  <Link href="/returns" className="flex items-center gap-2 text-ink-600 hover:text-brand-600">
                    <RotateCcw className="h-4 w-4 text-ink-400" /> Returns &amp; refunds
                  </Link>
                </li>
                <li>
                  <Link href="/account/loyalty" className="flex items-center gap-2 text-ink-600 hover:text-brand-600">
                    <Wallet className="h-4 w-4 text-ink-400" /> Loyalty &amp; rewards
                  </Link>
                </li>
                <li>
                  <Link href="/privacy" className="flex items-center gap-2 text-ink-600 hover:text-brand-600">
                    <ShieldCheck className="h-4 w-4 text-ink-400" /> Privacy policy
                  </Link>
                </li>
              </ul>
              <p className="mt-4 rounded-xl bg-ink-50 px-3 py-2.5 text-[11px] leading-relaxed text-ink-500">
                Pay on delivery (cash on delivery) is available for eligible orders up to {formatKES(settings.codMaxCents)} in approved zones. Orders above{" "}
                {formatKES(settings.codHighRiskCents)} are confirmed by phone before dispatch. Prefer to pay small small?{" "}
                <Link href="/lipa-mdogo-mdogo" className="font-bold text-brand-600 hover:underline">
                  Try Lipa Mdogo Mdogo
                </Link>{" "}
                — {settings.lipaMdogoDepositPct}% deposit, then weekly M-Pesa installments with {settings.lipaMdogoInterestPct}% interest on the financed balance.
              </p>
            </div>
          </aside>
        </div>
      </div>
    </div>
  );
}

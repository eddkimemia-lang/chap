import type { Metadata } from "next";
import Link from "next/link";
import {
  ArrowRight,
  BadgeCheck,
  Building2,
  CheckCircle2,
  ClipboardList,
  FileText,
  Headphones,
  Laptop,
  Printer,
  ShieldCheck,
  Truck,
  Users,
} from "lucide-react";
import { PhotoBackdrop } from "@/components/shop/PhotoBackdrop";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { whatsappUrl as buildWhatsAppUrl } from "@/lib/whatsapp";
import { B2BQuoteForm } from "@/components/shop/PartnerForms";

export const metadata: Metadata = {
  title: "CHAP Business — Corporate & Bulk Procurement in Kenya",
  description:
    "CHAP Business supplies laptops, office equipment, appliances, furniture and more to companies, schools, NGOs and government in all 47 counties. Request a formal quotation.",
  alternates: { canonical: "/b2b" },
};

const useCases = [
  { icon: Laptop, title: "Corporate IT & devices", body: "Laptops, desktops, monitors, printers and accessories for teams and new hires." },
  { icon: Building2, title: "Offices & institutions", body: "Furniture, appliances, pantry supplies, stationery and cleaning equipment in bulk." },
  { icon: Users, title: "NGOs, schools & churches", body: "Project procurement with formal quotations, clear documentation and delivery to site." },
  { icon: ShieldCheck, title: "Staff rewards & branded gifts", body: "Curated gift items, hampers and electronics for staff recognition and incentives." },
];

const process = [
  { icon: ClipboardList, title: "Tell us what you need", body: "Submit your item list, quantities and delivery location. Add specs, LPO or branding notes if you have them." },
  { icon: FileText, title: "Receive a formal quotation", body: "Our business team prices every line and sends a printable quotation within 1 business day." },
  { icon: BadgeCheck, title: "Approve & confirm", body: "Approve the quote, share your LPO where required, and confirm delivery timelines with your account manager." },
  { icon: Truck, title: "We deliver & invoice", body: "Goods are delivered to your office or site anywhere in Kenya, with an invoice for your records." },
];

export default async function B2BPage() {
  const [zones, settings] = await Promise.all([
    db.deliveryZone.findMany({ where: { active: true }, orderBy: { county: "asc" }, select: { county: true } }),
    getSettings(),
  ]);
  const counties = zones.map((z) => z.county);
  const fallbackCounties = counties.length > 0 ? counties : ["Nairobi", "Mombasa", "Kisumu", "Nakuru", "Uasin Gishu"];
  const whatsappUrl = buildWhatsAppUrl(settings.whatsappNumber, "Hi CHAP Business, I'd like to discuss a bulk procurement request.");

  return (
    <div className="pb-10">
      {/* Hero */}
      <section className="relative overflow-hidden bg-ink-950">
        <PhotoBackdrop image="/banners/page-b2b.jpg" variant="hero" />
        <div className="container-chap relative py-12 sm:py-16">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-sky-300">
            <Building2 className="h-3.5 w-3.5" /> CHAP Business · B2B procurement
          </span>
          <h1 className="mt-4 max-w-3xl text-3xl font-black leading-tight tracking-tight text-white sm:text-5xl">
            Procurement made simple for <span className="text-sun-400">Kenyan organisations</span>
          </h1>
          <p className="mt-4 max-w-2xl text-sm leading-relaxed text-ink-200 sm:text-base">
            Bulk pricing, formal quotations and reliable delivery to your office, school, project site or branch network — anywhere in Kenya. One
            partner for devices, appliances, furniture, supplies and more.
          </p>
          <div className="mt-7 flex flex-wrap items-center gap-3">
            <a href="#request-quote" className="inline-flex h-12 items-center gap-2 rounded-xl bg-sun-500 px-6 text-sm font-extrabold text-white transition hover:bg-sun-600">
              Request a quotation <ArrowRight className="h-4 w-4" />
            </a>
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex h-12 items-center gap-2 rounded-xl border border-white/20 px-5 text-sm font-bold text-white transition hover:bg-white/10">
              <WhatsAppIcon className="h-4 w-4" /> Talk to our team on WhatsApp
            </a>
          </div>
          <div className="mt-8 grid max-w-2xl grid-cols-2 gap-3 sm:grid-cols-4">
            {[
              { k: "1 day", v: "quotation turnaround" },
              { k: "47", v: "counties served" },
              { k: "LPO", v: "& invoicing supported" },
              { k: "Bulk", v: "volume pricing" },
            ].map((s) => (
              <div key={s.k} className="rounded-2xl bg-white/5 p-3.5">
                <p className="text-xl font-black text-sun-400">{s.k}</p>
                <p className="mt-0.5 text-[11px] font-semibold text-ink-300">{s.v}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Use cases */}
      <section className="container-chap py-14">
        <div className="mx-auto max-w-2xl text-center">
          <h2 className="text-2xl font-black tracking-tight text-ink-900 sm:text-3xl">What we supply</h2>
          <p className="mt-2 text-sm text-ink-500">From a single bulk order to an ongoing procurement partnership.</p>
        </div>
        <div className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {useCases.map((u) => (
            <div key={u.title} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
              <span className="grid h-11 w-11 place-items-center rounded-xl bg-sky-50 text-sky-600">
                <u.icon className="h-5 w-5" />
              </span>
              <h3 className="mt-4 text-base font-extrabold text-ink-900">{u.title}</h3>
              <p className="mt-1.5 text-sm leading-relaxed text-ink-500">{u.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* Process */}
      <section className="bg-ink-50/70 py-14">
        <div className="container-chap">
          <div className="mx-auto max-w-2xl text-center">
            <h2 className="text-2xl font-black tracking-tight text-ink-900 sm:text-3xl">How procurement works</h2>
            <p className="mt-2 text-sm text-ink-500">Clear steps, formal documents and a real person looking after your account.</p>
          </div>
          <ol className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
            {process.map((s, i) => (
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

      {/* Request form + benefits */}
      <section id="request-quote" className="container-chap scroll-mt-24 py-14">
        <div className="grid gap-8 lg:grid-cols-[1fr_380px]">
          <div className="rounded-3xl border border-ink-100 bg-white p-6 shadow-card sm:p-8">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-sky-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-sky-700">
              <FileText className="h-3.5 w-3.5" /> Request a quotation
            </span>
            <h2 className="mt-3 text-2xl font-black tracking-tight text-ink-900">Tell us what your organisation needs</h2>
            <p className="mt-1.5 text-sm text-ink-500">
              Fill in the form and our business team will respond with a formal quotation within 1 business day. No obligation.
            </p>
            <div className="mt-6">
              <B2BQuoteForm counties={fallbackCounties} />
            </div>
          </div>

          <aside className="space-y-4">
            <div className="relative overflow-hidden rounded-3xl bg-ink-950 p-6 text-white shadow-pop">
              <PhotoBackdrop image="/banners/card-business.jpg" variant="vertical" position="object-right" />
              <div className="relative">
              <h3 className="text-base font-extrabold">Why organisations choose CHAP Business</h3>
              <ul className="mt-4 space-y-3.5 text-sm text-ink-200">
                {[
                  "Genuine products from verified suppliers with warranty support.",
                  "Volume-based pricing and consolidated invoicing.",
                  "Printable, branded quotations for your approval workflows.",
                  "Delivery to offices, branches and project sites across all 47 counties.",
                  "A dedicated account manager for repeat and scheduled orders.",
                ].map((t) => (
                  <li key={t} className="flex gap-2.5">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-sky-300" />
                    <span>{t}</span>
                  </li>
                ))}
              </ul>
              </div>
            </div>
            <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
              <h3 className="flex items-center gap-2 text-sm font-extrabold text-ink-900">
                <Headphones className="h-4 w-4 text-sky-600" /> Prefer to talk first?
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-500">
                Our business desk is available Monday to Saturday. Call{" "}
                <a href={`tel:${settings.supportPhone}`} className="font-bold text-ink-800">
                  {settings.supportPhone}
                </a>{" "}
                or email{" "}
                <a href={`mailto:${settings.supportEmail}`} className="font-bold text-brand-600 hover:underline">
                  {settings.supportEmail}
                </a>
                .
              </p>
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="mt-3 inline-flex h-9 items-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-extrabold text-white hover:bg-emerald-700">
                <WhatsAppIcon className="h-4 w-4" /> WhatsApp business desk
              </a>
            </div>
            <div className="rounded-2xl border border-dashed border-ink-200 bg-white p-5 text-xs leading-relaxed text-ink-500">
              <p className="flex items-center gap-1.5 font-extrabold text-ink-800">
                <Printer className="h-4 w-4 text-ink-400" /> Need to print or save your quotation?
              </p>
              <p className="mt-1">
                After submitting, you&apos;ll get a link to your quote page. Once our team prices it, you can view and print a formal quotation or save
                it as a PDF from your browser.
              </p>
            </div>
          </aside>
        </div>
      </section>

      {/* Footer CTA strip */}
      <section className="container-chap">
        <div className="flex flex-col items-center justify-between gap-4 rounded-3xl border border-ink-100 bg-white p-6 shadow-card sm:flex-row sm:p-8">
          <div>
            <h2 className="text-lg font-black tracking-tight text-ink-900 sm:text-xl">Looking for everyday shopping instead?</h2>
            <p className="mt-1 text-sm text-ink-500">Browse thousands of Super Deals with M-Pesa checkout and countrywide delivery.</p>
          </div>
          <Link href="/products" className="inline-flex h-11 shrink-0 items-center gap-2 rounded-xl bg-ink-950 px-5 text-sm font-bold text-white hover:bg-ink-800">
            Shop the catalogue <ArrowRight className="h-4 w-4" />
          </Link>
        </div>
      </section>
    </div>
  );
}

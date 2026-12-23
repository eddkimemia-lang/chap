import Link from "next/link";
import { Facebook, Instagram, Phone, ShieldCheck, Truck, Twitter, Wallet } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { TikTokIcon } from "@/components/icons/TikTokIcon";
import { getNavCategories } from "@/modules/catalog/queries";
import { getSettings } from "@/lib/settings";
import { SOCIALS } from "@/lib/seo";
import { formatWhatsAppNumber, normalizeWhatsAppNumber, whatsappUrl as buildWhatsAppUrl } from "@/lib/whatsapp";
import { NewsletterForm } from "./NewsletterForm";

export async function Footer() {
  const [categories, settings] = await Promise.all([getNavCategories(), getSettings()]);
  const whatsappUrl = buildWhatsAppUrl(settings.whatsappNumber, "Hi CHAP! I'd like to place an order.");
  const year = new Date().getFullYear();

  return (
    <footer className="relative mt-12 overflow-hidden border-t border-ink-100 bg-ink-950 text-ink-300">
      {/* Photo backdrop: brand gradient + real product artwork, graded dark for legibility */}
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src="/banners/page-content.jpg"
        alt=""
        loading="lazy"
        className="pointer-events-none absolute inset-0 h-full w-full object-cover object-right opacity-60"
      />
      <div className="pointer-events-none absolute inset-0 bg-[linear-gradient(100deg,rgba(5,9,20,0.97)_0%,rgba(5,9,20,0.93)_45%,rgba(5,9,20,0.74)_100%)]" />
      <div className="pointer-events-none absolute inset-x-0 top-0 flex h-1.5">
        <span className="flex-1 bg-brand-500" />
        <span className="w-24 bg-sun-500" />
      </div>

      {/* Trust strip */}
      <div className="relative border-b border-white/10">
        <div className="container-chap grid grid-cols-2 gap-4 py-6 lg:grid-cols-4">
          {[
            { icon: <Truck className="h-5 w-5" />, title: "Nationwide delivery", text: "All 47 counties — doorstep, courier or pickup" },
            { icon: <ShieldCheck className="h-5 w-5" />, title: "M-Pesa & Lipa Mdogo Mdogo", text: "Instant STK Push or weekly installments on eligible electronics" },
            { icon: <Wallet className="h-5 w-5" />, title: "Pay on delivery", text: "Cash or M-Pesa on arrival in approved counties" },
            { icon: <WhatsAppIcon className="h-5 w-5" />, title: "Real human support", text: "WhatsApp & tickets, 7 days a week" },
          ].map((item) => (
            <div key={item.title} className="flex items-start gap-3">
              <span className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-white/10 text-brand-300">{item.icon}</span>
              <div>
                <p className="text-sm font-bold text-white">{item.title}</p>
                <p className="mt-0.5 text-xs leading-relaxed text-ink-400">{item.text}</p>
              </div>
            </div>
          ))}
        </div>
      </div>

      <div className="container-chap relative grid gap-10 py-10 lg:grid-cols-12">
        <div className="lg:col-span-4">
          <Logo variant="light" />
          <p className="mt-4 max-w-sm text-sm leading-relaxed text-ink-400">
            CHAP is Kenya&apos;s smart shopping destination on <strong className="font-bold text-ink-200">chap.co.ke</strong> for Super Deals on electronics, home essentials, sneakers
            and fashion — genuine products, M-Pesa checkout and delivery to all 47 counties.
          </p>
          <div className="mt-5 space-y-2 text-sm">
            <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="flex items-center gap-2 font-semibold text-emerald-400 hover:text-emerald-300">
              <WhatsAppIcon className="h-4 w-4" /> WhatsApp: {formatWhatsAppNumber(settings.whatsappNumber)}
            </a>
            {normalizeWhatsAppNumber(settings.supportPhone) !== normalizeWhatsAppNumber(settings.whatsappNumber) && (
              <p className="flex items-center gap-2 text-ink-400">
                <Phone className="h-4 w-4" /> {settings.supportPhone}
              </p>
            )}
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold uppercase tracking-wider text-ink-500">Follow {SOCIALS.handle}</span>
            <a href={SOCIALS.facebook} target="_blank" rel="noopener noreferrer" aria-label={`Facebook — ${SOCIALS.handle}`} title={`Facebook ${SOCIALS.handle}`} className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-white hover:bg-white/20"><Facebook className="h-4 w-4" /></a>
            <a href={SOCIALS.instagram} target="_blank" rel="noopener noreferrer" aria-label={`Instagram — ${SOCIALS.handle}`} title={`Instagram ${SOCIALS.handle}`} className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-white hover:bg-white/20"><Instagram className="h-4 w-4" /></a>
            <a href={SOCIALS.x} target="_blank" rel="noopener noreferrer" aria-label={`X (Twitter) — ${SOCIALS.handle}`} title={`X ${SOCIALS.handle}`} className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-white hover:bg-white/20"><Twitter className="h-4 w-4" /></a>
            <a href={SOCIALS.tiktok} target="_blank" rel="noopener noreferrer" aria-label={`TikTok — ${SOCIALS.handle}`} title={`TikTok ${SOCIALS.handle}`} className="grid h-8 w-8 place-items-center rounded-lg bg-white/10 text-white hover:bg-white/20"><TikTokIcon className="h-4 w-4" /></a>
          </div>
        </div>

        <div className="grid grid-cols-2 gap-8 sm:grid-cols-3 lg:col-span-5">
          <FooterCol title="Shop">
            {categories.slice(0, 8).map((c) => (
              <FooterLink key={c.id} href={`/category/${c.slug}`}>{c.name}</FooterLink>
            ))}
            <FooterLink href="/deals">Super Deals</FooterLink>
          </FooterCol>
          <FooterCol title="Help & orders">
            <FooterLink href="/track">Track my order</FooterLink>
            <FooterLink href="/lipa-mdogo-mdogo">Lipa Mdogo Mdogo</FooterLink>
            <FooterLink href="/pay-on-delivery">Pay on delivery</FooterLink>
            <FooterLink href="/shipping">Delivery information</FooterLink>
            <FooterLink href="/returns">Returns &amp; refunds</FooterLink>
            <FooterLink href="/faq">FAQs</FooterLink>
            <FooterLink href="/account/support">Contact support</FooterLink>
            <FooterLink href="/blog">Buying guides</FooterLink>
          </FooterCol>
          <FooterCol title="Grow with CHAP">
            <FooterLink href="/resellers">Sell with Chap (Resellers)</FooterLink>
            <FooterLink href="/suppliers">Become a supplier</FooterLink>
            <FooterLink href="/b2b">CHAP Business / B2B</FooterLink>
            <FooterLink href="/privacy">Privacy policy</FooterLink>
            <FooterLink href="/terms">Terms of service</FooterLink>
          </FooterCol>
        </div>

        <div className="lg:col-span-3">
          <p className="text-sm font-bold text-white">Never miss a Super Deal</p>
          <p className="mb-3 mt-1 text-xs text-ink-400">Join our list for flash sales, payday deals and new arrivals.</p>
          <NewsletterForm source="footer" />
        </div>
      </div>

      <div className="relative border-t border-white/10">
        <div className="container-chap flex flex-col items-center justify-between gap-3 py-5 text-xs text-ink-400 sm:flex-row">
          <p className="max-w-md text-xs text-ink-500">
            © {year} CHAP Kenya · <a href="https://chap.co.ke" className="font-semibold text-ink-400 hover:text-white">chap.co.ke</a>. All rights reserved. Prices in Kenyan Shillings (KES). Pay with M-Pesa, Lipa
            Mdogo Mdogo weekly installments, pay on delivery or bank transfer.
          </p>
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-semibold text-ink-400">We accept:</span>
            {["M-PESA", "Lipa Mdogo Mdogo", "Pay on Delivery", "Bank Transfer"].map((m) => (
              <span key={m} className="rounded-md bg-white/10 px-2 py-1 text-[10px] font-bold text-ink-200">{m}</span>
            ))}
          </div>
        </div>
      </div>
    </footer>
  );
}

function FooterCol({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div>
      <p className="mb-3 text-xs font-bold uppercase tracking-wider text-white">{title}</p>
      <ul className="space-y-2 text-sm">{children}</ul>
    </div>
  );
}

function FooterLink({ href, children }: { href: string; children: React.ReactNode }) {
  return (
    <li>
      <Link href={href} className="text-ink-400 transition hover:text-white">
        {children}
      </Link>
    </li>
  );
}

import type { ReactNode } from "react";
import Link from "next/link";
import { BadgeCheck, Heart, ShieldCheck, Sparkles, Truck, Wallet } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { PhotoBackdrop } from "@/components/shop/PhotoBackdrop";

export function AuthShell({
  title,
  subtitle,
  children,
  footer,
}: {
  title: string;
  subtitle: string;
  children: ReactNode;
  footer?: ReactNode;
}) {
  return (
    <div className="container-chap py-8 sm:py-12">
      <div className="mx-auto grid max-w-5xl overflow-hidden rounded-3xl border border-ink-100 bg-white shadow-pop lg:grid-cols-2">
        <div className="p-6 sm:p-8 lg:p-10">
          <Link href="/" className="mb-6 inline-flex lg:hidden" aria-label="CHAP home">
            <Logo height="h-7" />
          </Link>
          <h1 className="text-2xl font-black tracking-tight text-ink-900 sm:text-3xl">{title}</h1>
          <p className="mt-1.5 text-sm text-ink-500">{subtitle}</p>
          <div className="mt-6">{children}</div>
          {footer && <div className="mt-6 border-t border-ink-100 pt-5 text-sm text-ink-500">{footer}</div>}
        </div>

        <aside className="relative hidden flex-col justify-between overflow-hidden border-l border-ink-800 bg-ink-950 p-10 text-white lg:flex">
          <PhotoBackdrop image="/banners/auth-panel.jpg" variant="vertical" position="object-center" />
          <div className="absolute inset-x-0 top-0 z-10 flex h-1.5">
            <span className="flex-1 bg-brand-500" />
            <span className="w-24 bg-sun-500" />
          </div>
          <div className="relative">
            <Link href="/" className="inline-flex items-center" aria-label="CHAP home">
              <Logo variant="light" height="h-7" />
            </Link>
            <p className="mt-8 text-3xl font-black leading-tight tracking-tight">
              Super Deals.
              <br />
              <span className="text-sun-400">Smart Shopping.</span>
            </p>
            <p className="mt-3 max-w-xs text-sm leading-relaxed text-ink-300">
              Kenya&apos;s smart place to shop genuine electronics, home essentials and fashion — with M-Pesa checkout and delivery to all 47 counties.
            </p>
          </div>
          <ul className="relative mt-8 space-y-3 text-sm text-ink-200">
            <li className="flex items-center gap-2.5">
              <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" /> Secure M-Pesa STK Push &amp; verified payments
            </li>
            <li className="flex items-center gap-2.5">
              <Truck className="h-4 w-4 shrink-0 text-brand-400" /> Doorstep, courier or pickup point in 47 counties
            </li>
            <li className="flex items-center gap-2.5">
              <Sparkles className="h-4 w-4 shrink-0 text-sun-400" /> Earn loyalty points on every order
            </li>
            <li className="flex items-center gap-2.5">
              <Wallet className="h-4 w-4 shrink-0 text-emerald-400" /> Reseller commissions paid via M-Pesa after delivery
            </li>
            <li className="flex items-center gap-2.5">
              <BadgeCheck className="h-4 w-4 shrink-0 text-brand-400" /> Genuine products from verified suppliers
            </li>
          </ul>
          <p className="relative mt-8 flex items-center gap-1.5 text-xs text-ink-400">
            <Heart className="h-3.5 w-3.5 text-brand-400" /> Trusted by smart shoppers across Kenya
          </p>
        </aside>
      </div>
    </div>
  );
}

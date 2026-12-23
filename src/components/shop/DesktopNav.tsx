"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

type NavCategory = { id: string; name: string; slug: string; imageUrl?: string | null; icon?: string | null };

const secondaryBase =
  "inline-flex h-9 shrink-0 items-center gap-1.5 whitespace-nowrap rounded-[999px] border px-3.5 text-[13px] font-semibold transition-all duration-200 hover:-translate-y-0.5";

/**
 * Desktop primary navigation with an "All Categories" mega menu.
 * The bar is centred and stays short (no horizontal scrolling); hovering "All Categories"
 * opens a full-width panel with image cards for the main categories.
 */
export function DesktopNav({ categories, festive = false }: { categories: NavCategory[]; festive?: boolean }) {
  const [open, setOpen] = useState(false);
  const rootRef = useRef<HTMLDivElement>(null);
  const pathname = usePathname();

  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: PointerEvent) => {
      if (rootRef.current && !rootRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("pointerdown", onPointerDown);
    document.addEventListener("keydown", onKeyDown);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      document.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const close = () => setOpen(false);
  const isActive = (href: string) => pathname === href || pathname.startsWith(`${href}/`);
  const secondaryClass = (active: boolean) =>
    cn(
      secondaryBase,
      active
        ? "border-brand-200 bg-brand-50 text-brand-700 shadow-sm"
        : "border-transparent text-ink-700 hover:border-ink-200 hover:bg-white hover:text-brand-700 hover:shadow-sm",
    );

  return (
    <div
      ref={rootRef}
      className={cn(
        "relative border-b shadow-[0_4px_18px_-16px_rgba(16,24,40,0.45)] transition-colors",
        festive ? "border-amber-100 bg-[linear-gradient(180deg,#ffffff_0%,#fff9f2_100%)]" : "border-ink-100 bg-white",
      )}
      onMouseEnter={() => setOpen(true)}
      onMouseLeave={() => setOpen(false)}
    >
      {festive && <div aria-hidden="true" className="festive-lights h-[3px] w-full" />}

      <div className="container-chap flex items-center justify-center gap-1.5 py-2">
        <Link
          href="/deals"
          onMouseEnter={close}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[999px] bg-gradient-to-r from-brand-600 via-brand-600 to-brand-500 px-4 text-[13px] font-extrabold text-white shadow-[0_8px_18px_-10px_rgba(0,68,208,0.95)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_22px_-10px_rgba(0,68,208,1)]"
        >
          <span aria-hidden="true" className="text-[15px] leading-none">🔥</span> Super Deals
        </Link>
        <Link
          href="/lipa-mdogo-mdogo"
          onMouseEnter={close}
          className="inline-flex h-9 shrink-0 items-center gap-1.5 rounded-[999px] bg-gradient-to-r from-emerald-600 to-emerald-500 px-4 text-[13px] font-extrabold text-white shadow-[0_8px_18px_-10px_rgba(5,150,105,0.95)] transition-all duration-200 hover:-translate-y-0.5 hover:shadow-[0_12px_22px_-10px_rgba(5,150,105,1)]"
        >
          <span aria-hidden="true" className="text-[15px] leading-none">💳</span> Lipa Mdogo Mdogo
        </Link>

        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-haspopup="true"
          aria-controls="category-mega-menu"
          className={cn(
            secondaryBase,
            "font-bold",
            open
              ? "border-brand-200 bg-brand-50 text-brand-700 shadow-sm"
              : "border-ink-200 bg-white text-ink-800 shadow-card hover:border-brand-200 hover:text-brand-700",
          )}
        >
          <span aria-hidden="true" className="text-[15px] leading-none">🛍️</span> All Categories
          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-200", open && "rotate-180")} />
        </button>

        <span className="mx-0.5 h-5 w-px shrink-0 bg-ink-200/80" aria-hidden="true" />

        <Link href="/products?sort=newest" onMouseEnter={close} className={secondaryClass(false)}>
          <span aria-hidden="true" className="text-[14px] leading-none">✨</span> New Arrivals
        </Link>
        <Link href="/b2b" onMouseEnter={close} className={secondaryClass(isActive("/b2b"))}>
          <span aria-hidden="true" className="text-[14px] leading-none">💼</span> CHAP Business
        </Link>
        <Link
          href="/resellers"
          onMouseEnter={close}
          className={cn(
            secondaryBase,
            "border-emerald-200 bg-emerald-50 font-bold text-emerald-800 hover:border-emerald-300 hover:bg-emerald-100",
            isActive("/resellers") && "border-emerald-300 bg-emerald-100",
          )}
        >
          <span aria-hidden="true" className="text-[14px] leading-none">🚀</span> Sell with Chap
          <ArrowRight className="h-3.5 w-3.5" />
        </Link>
      </div>

      {open && (
        <div
          id="category-mega-menu"
          className={cn(
            "absolute inset-x-0 top-full z-50 max-h-[calc(100vh-var(--chap-header-h,140px)-16px)] overflow-y-auto border-b shadow-[0_28px_54px_-26px_rgba(16,24,40,0.4)]",
            festive
              ? "border-amber-100 bg-[linear-gradient(180deg,#fffdf8_0%,#ffffff_55%)]"
              : "border-ink-100 bg-white",
          )}
        >
          <div className="container-chap grid gap-5 py-5 lg:grid-cols-[230px_1fr] xl:gap-6">
            <div
              className={cn(
                "relative overflow-hidden rounded-2xl p-5 text-white shadow-card",
                festive ? "bg-[linear-gradient(145deg,#0a0f1c_0%,#123b2b_52%,#4c1018_100%)]" : "bg-ink-950",
              )}
            >
              {festive && (
                <>
                  <span className="pointer-events-none absolute -right-10 -top-12 h-36 w-36 rounded-full bg-red-500/30 blur-2xl" aria-hidden="true" />
                  <span className="pointer-events-none absolute -bottom-14 -left-8 h-32 w-32 rounded-full bg-emerald-400/25 blur-2xl" aria-hidden="true" />
                </>
              )}
              <div className="relative">
                <span className="inline-flex items-center gap-1.5 rounded-[999px] bg-white/10 px-2.5 py-1 text-[10px] font-extrabold uppercase tracking-widest text-amber-200">
                  {festive ? "🎄 Festive picks" : "Shop the catalogue"}
                </span>
                <p className="mt-3 text-lg font-black leading-tight">
                  {festive ? "Christmas deals for everyone on your list." : "Everything you need, in one smart place."}
                </p>
                <p className="mt-1.5 text-xs leading-relaxed text-ink-300">
                  {festive
                    ? "Gifts that wow, festive prices that make sense — genuine products delivered across all 47 counties. 🎁"
                    : "Genuine products, M-Pesa checkout and delivery across all 47 counties."}
                </p>
                <div className="mt-4 space-y-1.5">
                  <Link href="/products" onClick={close} className="flex items-center justify-between rounded-[999px] bg-white px-3.5 py-2 text-xs font-extrabold text-ink-900 transition hover:bg-brand-50">
                    Browse all products <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link href="/deals" onClick={close} className="flex items-center justify-between rounded-[999px] px-3.5 py-2 text-xs font-semibold text-ink-200 transition hover:bg-white/10 hover:text-white">
                    {festive ? "🎁 Festive Super Deals" : "Super Deals"} <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                  <Link href="/products?sort=newest" onClick={close} className="flex items-center justify-between rounded-[999px] px-3.5 py-2 text-xs font-semibold text-ink-200 transition hover:bg-white/10 hover:text-white">
                    ✨ New arrivals <ArrowRight className="h-3.5 w-3.5" />
                  </Link>
                </div>
              </div>
            </div>

            <div className="min-w-0">
              <div className="mb-3 flex flex-wrap items-end justify-between gap-2">
                <div>
                  <p className="text-sm font-extrabold text-ink-900">{festive ? "🎁 Shop by category" : "Shop by category"}</p>
                  <p className="text-xs text-ink-500">Main departments — pick a category to explore all products.</p>
                </div>
                <Link href="/products" onClick={close} className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700">
                  View all products <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>

              <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4">
                {categories.map((c) => (
                  <Link
                    key={c.id}
                    href={`/category/${c.slug}`}
                    onClick={close}
                    className="group relative flex h-[108px] flex-col justify-end overflow-hidden rounded-xl border border-ink-100 bg-ink-900 p-3 text-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-pop"
                  >
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={c.imageUrl ?? "/categories/placeholder.svg"}
                      alt=""
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover transition duration-500 group-hover:scale-105"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-ink-950/95 via-ink-950/45 to-ink-950/5 transition group-hover:from-ink-950/95" />
                    <div className="relative flex items-end justify-between gap-2">
                      <span className="line-clamp-2 text-[13px] font-extrabold leading-tight drop-shadow-sm">{c.name}</span>
                      <span className="grid h-6 w-6 shrink-0 place-items-center rounded-[999px] bg-white/15 text-white backdrop-blur-sm transition group-hover:bg-white group-hover:text-ink-900">
                        <ArrowRight className="h-3.5 w-3.5" />
                      </span>
                    </div>
                  </Link>
                ))}
                {categories.length === 0 && <p className="text-sm text-ink-500">Categories are being updated. Browse all products instead.</p>}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

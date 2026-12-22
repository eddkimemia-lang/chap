"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, ChevronDown, Flame, HandCoins, LayoutGrid } from "lucide-react";
import { cn } from "@/lib/utils";

type NavCategory = { id: string; name: string; slug: string };

/**
 * Desktop primary navigation with an "All Categories" mega menu.
 * The bar is centred and stays short (no horizontal scrolling); hovering "All Categories"
 * opens a full-width panel listing the main categories.
 */
export function DesktopNav({ categories }: { categories: NavCategory[] }) {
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
  const linkClass = "shrink-0 whitespace-nowrap rounded-lg px-2.5 py-2 text-[13px] font-semibold text-ink-700 transition hover:bg-brand-50 hover:text-brand-700";

  return (
    <div ref={rootRef} className="relative" onMouseEnter={() => setOpen(true)} onMouseLeave={() => setOpen(false)}>
      <div className="container-chap flex items-center justify-center gap-1 py-1.5">
        <Link href="/deals" className="mr-1 inline-flex shrink-0 items-center gap-1.5 rounded-md bg-brand-600 px-3 py-2 text-[13px] font-extrabold text-white hover:bg-brand-700">
          <Flame className="h-4 w-4" /> Super Deals
        </Link>
        <Link href="/lipa-mdogo-mdogo" className="mr-1 inline-flex shrink-0 items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-2 text-[13px] font-extrabold text-white hover:bg-emerald-700">
          <HandCoins className="h-4 w-4" /> Lipa Mdogo Mdogo
        </Link>

        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-expanded={open}
          aria-haspopup="true"
          aria-controls="category-mega-menu"
          className={cn(
            "inline-flex shrink-0 items-center gap-1.5 rounded-lg px-2.5 py-2 text-[13px] font-bold transition",
            open ? "bg-brand-50 text-brand-700" : "text-ink-800 hover:bg-brand-50 hover:text-brand-700",
          )}
        >
          <LayoutGrid className="h-4 w-4" /> All Categories
          <ChevronDown className={cn("h-3.5 w-3.5 transition-transform duration-200", open && "rotate-180")} />
        </button>

        <span className="mx-1 h-5 w-px shrink-0 bg-ink-200" />
        <Link href="/products?sort=newest" className={linkClass}>
          New Arrivals
        </Link>
        <Link href="/b2b" className={linkClass}>
          CHAP Business
        </Link>
        <Link href="/resellers" className="shrink-0 whitespace-nowrap rounded-lg px-2.5 py-2 text-[13px] font-bold text-emerald-700 hover:bg-emerald-50">
          Sell with Chap →
        </Link>
      </div>

      {open && (
        <div
          id="category-mega-menu"
          className="absolute inset-x-0 top-full z-50 max-h-[calc(100vh-var(--chap-header-h,140px)-16px)] overflow-y-auto border-y border-ink-100 bg-white shadow-[0_24px_48px_-24px_rgba(16,24,40,0.35)]"
        >
          <div className="container-chap grid gap-6 py-6 lg:grid-cols-[210px_1fr]">
            <div className="rounded-2xl bg-ink-950 p-5 text-white">
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-brand-300">Shop the catalogue</p>
              <p className="mt-2 text-lg font-black leading-tight">Everything you need, in one smart place.</p>
              <p className="mt-1.5 text-xs leading-relaxed text-ink-300">Genuine products, M-Pesa checkout and delivery across all 47 counties.</p>
              <div className="mt-4 space-y-1.5">
                <Link href="/products" onClick={close} className="flex items-center justify-between rounded-lg bg-white/10 px-3 py-2 text-xs font-bold text-white hover:bg-white/15">
                  Browse all products <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link href="/deals" onClick={close} className="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold text-ink-200 hover:bg-white/10 hover:text-white">
                  Super Deals <ArrowRight className="h-3.5 w-3.5" />
                </Link>
                <Link href="/products?sort=newest" onClick={close} className="flex items-center justify-between rounded-lg px-3 py-2 text-xs font-semibold text-ink-200 hover:bg-white/10 hover:text-white">
                  New arrivals <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
              {categories.map((c) => (
                <Link
                  key={c.id}
                  href={`/category/${c.slug}`}
                  onClick={close}
                  className="group flex items-center justify-between gap-2 rounded-xl border border-ink-100 bg-white px-4 py-3 text-sm font-bold text-ink-800 shadow-card transition hover:-translate-y-0.5 hover:border-brand-200 hover:bg-brand-50/40 hover:text-brand-700 hover:shadow-pop"
                >
                  <span className="line-clamp-1">{c.name}</span>
                  <ArrowRight className="h-4 w-4 shrink-0 text-ink-300 transition group-hover:translate-x-0.5 group-hover:text-brand-600" />
                </Link>
              ))}
              {categories.length === 0 && <p className="text-sm text-ink-500">Categories are being updated. Browse all products instead.</p>}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

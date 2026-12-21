"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ChevronLeft, ChevronRight, Flame } from "lucide-react";
import { cn } from "@/lib/utils";

export type HeroSlide = {
  id: string;
  eyebrow: string;
  headline: string;
  subheading: string;
  ctaText: string;
  ctaUrl: string;
  secondaryText?: string;
  secondaryUrl?: string;
  endsAt?: number | null;
  image?: string | null;
  theme: number;
};

// Fallback backdrops for slides that have no photo artwork yet.
const THEMES = ["bg-ink-950", "bg-brand-800", "bg-ink-900", "bg-brand-700"];

export function HeroCarousel({ slides, autoplay = true }: { slides: HeroSlide[]; autoplay?: boolean }) {
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!autoplay || slides.length <= 1) return;
    const id = setInterval(() => setIndex((i) => (i + 1) % slides.length), 6500);
    return () => clearInterval(id);
  }, [autoplay, slides.length]);

  if (slides.length === 0) return null;
  const safeIndex = index % slides.length;

  return (
    <div className="relative h-[404px] overflow-hidden rounded-2xl bg-ink-950 shadow-card sm:h-[420px] lg:h-[452px]">
      {slides.map((s, i) => {
        const active = i === safeIndex;
        return (
          <div
            key={s.id}
            className={cn("absolute inset-0 transition-opacity duration-700", active ? "z-10 opacity-100" : "pointer-events-none z-0 opacity-0")}
            aria-hidden={!active}
          >
            {s.image ? (
              // Full-bleed photographic ad background (products live on the right side of the artwork).
              // eslint-disable-next-line @next/next/no-img-element
              <img
                src={s.image}
                alt=""
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-[72%_center]"
              />
            ) : (
              <div className={cn("absolute inset-0", THEMES[s.theme % THEMES.length])} />
            )}

            {/* Legibility scrim: left-to-right on desktop (products on the right stay bright), bottom-up on phones. */}
            <div className="absolute inset-0 bg-[linear-gradient(90deg,rgba(3,7,18,0.95)_0%,rgba(3,7,18,0.82)_30%,rgba(3,7,18,0.32)_50%,rgba(3,7,18,0.04)_66%,rgba(3,7,18,0)_100%)] max-md:bg-[linear-gradient(0deg,rgba(3,7,18,0.96)_0%,rgba(3,7,18,0.84)_52%,rgba(3,7,18,0.42)_100%)]" />
            <div className="absolute inset-x-0 bottom-0 h-20 bg-gradient-to-t from-ink-950/70 to-transparent" />

            {/* Brand keyline: blue + red */}
            <div className="absolute inset-x-0 top-0 z-10 flex h-1.5">
              <span className="flex-1 bg-brand-500" />
              <span className="w-24 bg-sun-500" />
            </div>

            <div className="relative z-10 flex h-full max-w-[66%] flex-col justify-center px-5 pb-10 pt-7 sm:px-8 lg:px-11 max-md:max-w-none">
              <span className="mb-3 inline-flex w-fit items-center gap-1.5 rounded-md border border-white/20 bg-ink-950/45 px-2.5 py-1 text-[11px] font-extrabold uppercase tracking-widest text-white backdrop-blur-sm">
                <Flame className="h-3.5 w-3.5 text-sun-400" /> {s.eyebrow}
              </span>
              <h1 className="text-balance text-[28px] font-black leading-[1.06] tracking-tight text-white drop-shadow-sm sm:text-4xl lg:text-[50px]">
                {s.headline}
              </h1>
              <p className="mt-3 max-w-md text-sm leading-relaxed text-ink-200 sm:text-base">{s.subheading}</p>
              <div className="mt-5 flex flex-wrap items-center gap-2.5 sm:mt-6">
                <Link
                  href={s.ctaUrl}
                  className="inline-flex h-11 items-center gap-2 rounded-md bg-sun-500 px-5 text-sm font-extrabold text-white shadow-lg shadow-ink-950/30 transition hover:bg-sun-600"
                >
                  {s.ctaText} <ArrowRight className="h-4 w-4" />
                </Link>
                {s.secondaryText && s.secondaryUrl && (
                  <Link
                    href={s.secondaryUrl}
                    className="inline-flex h-11 items-center gap-2 rounded-md border border-white/30 bg-ink-950/30 px-5 text-sm font-bold text-white backdrop-blur-sm transition hover:bg-white/10"
                  >
                    {s.secondaryText}
                  </Link>
                )}
              </div>
            </div>
          </div>
        );
      })}

      {slides.length > 1 && (
        <>
          <div className="absolute bottom-4 left-5 z-20 flex items-center gap-1.5 sm:left-8 lg:left-11">
            {slides.map((s, i) => (
              <button
                key={s.id}
                type="button"
                aria-label={`Show slide ${i + 1}`}
                onClick={() => setIndex(i)}
                className={cn("h-1.5 rounded-full transition-all", i === safeIndex ? "w-7 bg-white" : "w-3 bg-white/45 hover:bg-white/75")}
              />
            ))}
          </div>
          <div className="absolute bottom-3 right-4 z-20 flex gap-1.5">
            <button
              type="button"
              aria-label="Previous slide"
              onClick={() => setIndex((i) => (i - 1 + slides.length) % slides.length)}
              className="grid h-9 w-9 place-items-center rounded-md border border-white/25 bg-ink-950/50 text-white backdrop-blur-sm transition hover:bg-ink-950/80"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              aria-label="Next slide"
              onClick={() => setIndex((i) => (i + 1) % slides.length)}
              className="grid h-9 w-9 place-items-center rounded-md border border-white/25 bg-ink-950/50 text-white backdrop-blur-sm transition hover:bg-ink-950/80"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </>
      )}
    </div>
  );
}

"use client";

import { useEffect, useRef, useState } from "react";
import { ChevronLeft, ChevronRight, Expand, X, ZoomIn } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Storefront product gallery: main image with click-zoom, previous/next controls,
 * swipe on touch screens, thumbnail strip, counter and a full-screen viewer.
 */
export function ProductGallery({ images, name }: { images: { url: string; alt: string }[]; name: string }) {
  const imgs = images.length > 0 ? images : [{ url: "/products/placeholder.svg", alt: name }];
  const [idx, setIdx] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [full, setFull] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const safeIdx = ((idx % imgs.length) + imgs.length) % imgs.length;
  const multiple = imgs.length > 1;

  const prev = () => {
    setIdx((i) => (i - 1 + imgs.length) % imgs.length);
    setZoom(false);
  };
  const next = () => {
    setIdx((i) => (i + 1) % imgs.length);
    setZoom(false);
  };
  const select = (index: number) => {
    setIdx(index);
    setZoom(false);
  };

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setFull(false);
      if (!full) return;
      if (e.key === "ArrowRight" && imgs.length > 1) setIdx((i) => (i + 1) % imgs.length);
      if (e.key === "ArrowLeft" && imgs.length > 1) setIdx((i) => (i - 1 + imgs.length) % imgs.length);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [full, imgs.length]);

  useEffect(() => {
    if (!full) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [full]);

  const onTouchStart = (e: React.TouchEvent) => {
    if (!multiple) return;
    touchStartX.current = e.touches[0]?.clientX ?? null;
  };
  const onTouchEnd = (e: React.TouchEvent) => {
    if (!multiple || touchStartX.current === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 40) return;
    if (dx < 0) next();
    else prev();
  };

  return (
    <div role="region" aria-roledescription="carousel" aria-label={`${name} product gallery`}>
      <div
        className="group relative aspect-square overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card"
        onTouchStart={onTouchStart}
        onTouchEnd={onTouchEnd}
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={imgs[safeIdx].url}
          alt={imgs[safeIdx].alt || name}
          onClick={() => setZoom((z) => !z)}
          className={cn(
            "h-full w-full select-none object-contain transition-transform duration-300 ease-out",
            zoom ? "scale-[1.8] cursor-zoom-out" : "cursor-zoom-in",
          )}
        />
        <span className="pointer-events-none absolute left-3 top-3 inline-flex items-center gap-1 rounded-lg bg-white/90 px-2 py-1 text-[11px] font-semibold text-ink-600 shadow-card backdrop-blur">
          <ZoomIn className="h-3.5 w-3.5" /> {zoom ? "Click to zoom out" : "Click image to zoom"}
        </span>
        <button
          type="button"
          onClick={() => setFull(true)}
          aria-label="View full screen"
          className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-xl bg-white/90 text-ink-700 shadow-card backdrop-blur transition hover:bg-white"
        >
          <Expand className="h-4 w-4" />
        </button>
        {multiple && (
          <>
            <button
              type="button"
              onClick={prev}
              aria-label="Previous image"
              className="absolute left-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink-700 shadow-card backdrop-blur transition hover:bg-white sm:opacity-0 sm:group-hover:opacity-100"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={next}
              aria-label="Next image"
              className="absolute right-2 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-white/90 text-ink-700 shadow-card backdrop-blur transition hover:bg-white sm:opacity-0 sm:group-hover:opacity-100"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
            <span className="pointer-events-none absolute bottom-3 left-3 rounded-lg bg-ink-950/80 px-2.5 py-1 text-[11px] font-bold text-white backdrop-blur">
              {safeIdx + 1} / {imgs.length}
            </span>
          </>
        )}
      </div>

      {multiple && (
        <div className="mt-3 flex gap-2.5 overflow-x-auto pb-1 scrollbar-hide" aria-label="Product images">
          {imgs.map((img, i) => (
            <button
              key={`${img.url}-${i}`}
              type="button"
              onClick={() => select(i)}
              aria-label={`View image ${i + 1} of ${imgs.length}`}
              aria-current={i === safeIdx ? "true" : undefined}
              className={cn(
                "aspect-square w-16 shrink-0 overflow-hidden rounded-xl border-2 bg-white p-1 transition sm:w-[74px]",
                i === safeIdx ? "border-brand-600 ring-2 ring-brand-500/15" : "border-ink-100 hover:border-ink-300",
              )}
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={img.url} alt="" loading="lazy" className="h-full w-full object-contain" />
            </button>
          ))}
        </div>
      )}

      {full && (
        <div
          className="fixed inset-0 z-[90] flex flex-col bg-ink-950/95 p-4 backdrop-blur-sm sm:p-6"
          role="dialog"
          aria-modal="true"
          aria-label={`${name} image viewer`}
          onClick={() => setFull(false)}
        >
          <div className="flex items-center justify-between text-white" onClick={(e) => e.stopPropagation()}>
            <span className="text-sm font-semibold">
              {safeIdx + 1} / {imgs.length}
            </span>
            <button
              type="button"
              onClick={() => setFull(false)}
              aria-label="Close viewer"
              className="grid h-10 w-10 place-items-center rounded-xl bg-white/10 hover:bg-white/20"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
          <div
            className="relative flex flex-1 items-center justify-center overflow-hidden"
            onClick={(e) => e.stopPropagation()}
            onTouchStart={onTouchStart}
            onTouchEnd={onTouchEnd}
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={imgs[safeIdx].url}
              alt={imgs[safeIdx].alt || name}
              className="max-h-full max-w-full rounded-2xl bg-white object-contain shadow-2xl"
            />
            {multiple && (
              <>
                <button
                  type="button"
                  onClick={prev}
                  aria-label="Previous image"
                  className="absolute left-1 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25 sm:left-4"
                >
                  <ChevronLeft className="h-5 w-5" />
                </button>
                <button
                  type="button"
                  onClick={next}
                  aria-label="Next image"
                  className="absolute right-1 top-1/2 grid h-11 w-11 -translate-y-1/2 place-items-center rounded-full bg-white/15 text-white hover:bg-white/25 sm:right-4"
                >
                  <ChevronRight className="h-5 w-5" />
                </button>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

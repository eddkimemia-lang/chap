"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Scroll offset (px) past which the announcement/utility rows tuck away. */
const COLLAPSE_AFTER = 96;
/** At or above this offset the page counts as back at the top and the rows return. */
const TOP_ZONE = 12;
/** Duration of the fold/reveal motion (ms) — matches the inline transitions below. */
const FOLD_MS = 380;

type HeaderChromeProps = {
  /** Announcement bar + desktop utility strip — the only rows that fold away on scroll down. */
  top: React.ReactNode;
  /** Main bar: logo, search, account & cart. Always pinned. */
  main: React.ReactNode;
  /** Category navigation. Always pinned. */
  nav: React.ReactNode;
};

/**
 * Fixed site header whose top rows (announcement bar + desktop utility strip)
 * gently fold away once you scroll past COLLAPSE_AFTER, leaving the main bar
 * and category nav pinned. They stay tucked away while you scroll around or
 * back up, and only return when you reach the top of the page again.
 *
 * Smoothness details:
 * - The top wrapper animates its measured pixel height (updated on resize)
 *   instead of relying on grid-row interpolation, which is janky in some
 *   browsers. The content also fades and slides for a soft reveal.
 * - The folded rows are marked `inert` + `aria-hidden` while hidden so
 *   keyboard focus and screen readers skip them; motion is disabled for
 *   reduced-motion users.
 * - A flow spacer reserves the fully expanded height so folding never shifts
 *   page content. The live pinned height is published as `--chap-header-h` and
 *   the fully expanded height as `--chap-header-full-h` on <html>, so in-page
 *   sticky rails stay flush beneath the header.
 */
export function HeaderChrome({ top, main, nav }: HeaderChromeProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [topHeight, setTopHeight] = useState<number | null>(null);

  const headerRef = useRef<HTMLElement>(null);
  const topInnerRef = useRef<HTMLDivElement>(null);
  const mainRef = useRef<HTMLDivElement>(null);
  const navRef = useRef<HTMLDivElement>(null);

  // Fold the top rows once scrolled past the threshold; reveal them only at the top.
  useEffect(() => {
    let collapsedNow = false;
    let frame = 0;

    const setFold = (next: boolean) => {
      if (collapsedNow === next) return;
      collapsedNow = next;
      setCollapsed(next);
    };

    const evaluate = () => {
      frame = 0;
      const y = Math.max(0, window.scrollY);
      if (y <= TOP_ZONE) {
        setScrolled(false);
        setFold(false);
        return;
      }
      setScrolled(true);
      // Stay tucked away while scrolling up too — only the top of the page brings them back.
      if (!collapsedNow && y > COLLAPSE_AFTER) setFold(true);
    };

    const onScroll = () => {
      if (!frame) frame = window.requestAnimationFrame(evaluate);
    };

    // Handles reloads restored part-way down the page.
    evaluate();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => {
      window.removeEventListener("scroll", onScroll);
      if (frame) window.cancelAnimationFrame(frame);
    };
  }, []);

  // Measure the natural height of the foldable top rows for the height transition.
  useEffect(() => {
    const el = topInnerRef.current;
    if (!el) return;
    const publish = () => setTopHeight(Math.round(el.getBoundingClientRect().height));
    publish();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(publish) : null;
    observer?.observe(el);
    window.addEventListener("resize", publish);
    window.addEventListener("load", publish);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", publish);
      window.removeEventListener("load", publish);
    };
  }, []);

  // Publish the live pinned-header height for in-page sticky rails.
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const root = document.documentElement;
    let frame = 0;
    const publish = () => {
      frame = 0;
      root.style.setProperty("--chap-header-h", `${Math.round(el.getBoundingClientRect().height)}px`);
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(publish);
    };
    publish();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(schedule) : null;
    observer?.observe(el);
    window.addEventListener("resize", schedule);
    return () => {
      if (frame) window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener("resize", schedule);
      root.style.removeProperty("--chap-header-h");
    };
  }, []);

  // Keep the flow spacer equal to the fully expanded header height.
  useEffect(() => {
    const topEl = topInnerRef.current;
    const mainEl = mainRef.current;
    const navEl = navRef.current;
    if (!topEl || !mainEl || !navEl) return;
    const root = document.documentElement;
    const measure = () => {
      const full = [topEl, mainEl, navEl].reduce((sum, el) => sum + el.getBoundingClientRect().height, 0);
      root.style.setProperty("--chap-header-full-h", `${Math.round(full)}px`);
    };
    measure();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(measure) : null;
    if (observer) {
      observer.observe(topEl);
      observer.observe(mainEl);
      observer.observe(navEl);
    }
    window.addEventListener("resize", measure);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", measure);
      root.style.removeProperty("--chap-header-full-h");
    };
  }, []);

  return (
    <>
      <header
        ref={headerRef}
        className={cn(
          "fixed inset-x-0 top-0 z-40 bg-white transition-shadow duration-300 motion-reduce:transition-none",
          scrolled && "shadow-[0_10px_24px_-16px_rgba(16,24,40,0.55)]",
        )}
      >
        <div
          aria-hidden={collapsed || undefined}
          inert={collapsed}
          className={cn(
            "overflow-hidden transition-[height,opacity] ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
            collapsed ? "opacity-0" : "opacity-100",
          )}
          style={{
            height: collapsed ? 0 : topHeight ?? undefined,
            transitionDuration: `${FOLD_MS}ms`,
          }}
        >
          <div
            ref={topInnerRef}
            className={cn(
              "transition-transform ease-[cubic-bezier(0.22,1,0.36,1)] motion-reduce:transition-none",
              collapsed ? "-translate-y-2" : "translate-y-0",
            )}
            style={{ transitionDuration: `${FOLD_MS}ms` }}
          >
            {top}
          </div>
        </div>

        <div ref={mainRef}>{main}</div>
        <div ref={navRef}>{nav}</div>
      </header>

      {/* Reserves the expanded header height in normal flow so folding never shifts page content. */}
      <div aria-hidden="true" className="h-[var(--chap-header-full-h)] shrink-0" />
    </>
  );
}

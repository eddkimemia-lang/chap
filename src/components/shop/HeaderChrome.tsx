"use client";

import { useEffect, useRef, useState } from "react";
import { cn } from "@/lib/utils";

/** Scroll offset (px) past which the announcement/utility rows tuck away. */
const COLLAPSE_AFTER = 96;
/** At or above this offset the page counts as back at the top and the rows return. */
const TOP_ZONE = 12;

type HeaderChromeProps = {
  /** Announcement bar + desktop utility strip — the only rows that fold away on scroll down. */
  top: React.ReactNode;
  /** Main bar: logo, search, account & cart. Always pinned. */
  main: React.ReactNode;
  /** Category navigation. Always pinned. */
  nav: React.ReactNode;
};

/**
 * Fixed site header that gently condenses while scrolling:
 * - once the page scrolls past COLLAPSE_AFTER, the announcement bar and desktop
 *   utility strip fold away, leaving the main bar and category nav pinned;
 * - they stay tucked away while you scroll around or back up, and only return
 *   when you reach the top of the page again (back inside TOP_ZONE).
 *
 * The folded rows are marked `inert` while hidden so keyboard focus and screen
 * readers skip them, and all motion is disabled for reduced-motion users.
 * A flow spacer reserves the expanded height so folding never shifts page
 * content. The live pinned height is published as `--chap-header-h` and the
 * fully expanded height as `--chap-header-full-h` on <html>, so in-page sticky
 * rails stay flush beneath the header.
 */
export function HeaderChrome({ top, main, nav }: HeaderChromeProps) {
  const [collapsed, setCollapsed] = useState(false);
  const [scrolled, setScrolled] = useState(false);

  const headerRef = useRef<HTMLElement>(null);
  const topRef = useRef<HTMLDivElement>(null);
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

  // Publish the live pinned-header height for in-page sticky rails.
  useEffect(() => {
    const el = headerRef.current;
    if (!el) return;
    const root = document.documentElement;
    const publish = () => {
      root.style.setProperty("--chap-header-h", `${Math.round(el.getBoundingClientRect().height)}px`);
    };
    publish();
    const observer = typeof ResizeObserver !== "undefined" ? new ResizeObserver(publish) : null;
    observer?.observe(el);
    window.addEventListener("resize", publish);
    return () => {
      observer?.disconnect();
      window.removeEventListener("resize", publish);
      root.style.removeProperty("--chap-header-h");
    };
  }, []);

  // Keep the flow spacer equal to the fully expanded header height.
  useEffect(() => {
    const topEl = topRef.current;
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
            "grid transition-[grid-template-rows] duration-300 ease-[cubic-bezier(0.32,0.72,0,1)] motion-reduce:transition-none",
            collapsed ? "grid-rows-[0fr]" : "grid-rows-[1fr]",
          )}
        >
          <div className="min-h-0 overflow-hidden">
            <div
              ref={topRef}
              className={cn(
                "transition-[opacity,transform] duration-300 ease-out motion-reduce:transition-none",
                collapsed ? "-translate-y-2 opacity-0" : "translate-y-0 opacity-100",
              )}
            >
              {top}
            </div>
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

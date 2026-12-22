"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";

/** Sends one anonymous page_view event per storefront path per browser session. */
export function AnalyticsTracker() {
  const pathname = usePathname();

  useEffect(() => {
    if (!pathname || pathname.startsWith("/api/")) return;
    const path = pathname.split("?")[0];
    if (path.startsWith("/checkout/pay/") || path.startsWith("/checkout/success/")) return;
    try {
      const key = `chap_pv:${path}`;
      if (window.sessionStorage.getItem(key)) return;
      window.sessionStorage.setItem(key, "1");
    } catch {
      /* private browsing / storage disabled — still send the view */
    }

    const payload = JSON.stringify({
      path,
      title: document.title.slice(0, 140),
      referrer: document.referrer ? document.referrer.slice(0, 300) : "",
    });

    const send = () => {
      try {
        const blob = new Blob([payload], { type: "application/json" });
        const sent = typeof navigator.sendBeacon === "function" ? navigator.sendBeacon("/api/analytics/pageview", blob) : false;
        if (!sent) {
          void fetch("/api/analytics/pageview", {
            method: "POST",
            headers: { "content-type": "application/json" },
            body: payload,
            keepalive: true,
          }).catch(() => undefined);
        }
      } catch {
        /* analytics must never break the page */
      }
    };

    const timer = window.setTimeout(send, 250);
    return () => window.clearTimeout(timer);
  }, [pathname]);

  return null;
}

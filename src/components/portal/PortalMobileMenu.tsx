"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState } from "react";
import { ArrowLeft, LogOut, Menu, X } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { PortalNav, type PortalNavGroup } from "./PortalNav";

/**
 * Hamburger button + slide-over navigation drawer for portal pages on small screens.
 * The desktop sidebar is hidden below `lg`, so this keeps every admin page reachable on phones and tablets.
 */
export function PortalMobileMenu({
  groups,
  rootHref,
  portalName,
  userName,
  userEmail,
  roleLabel,
}: {
  groups: PortalNavGroup[];
  rootHref: string;
  portalName: string;
  userName: string;
  userEmail: string;
  roleLabel: string;
}) {
  const [open, setOpen] = useState(false);
  const pathname = usePathname();

  // Close whenever the route changes.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    document.addEventListener("keydown", onKey);
    const prev = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prev;
    };
  }, [open]);

  const initials = userName
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Open ${portalName} navigation`}
        aria-expanded={open}
        aria-controls="portal-mobile-nav"
        className="grid h-9 w-9 shrink-0 place-items-center rounded-lg border border-ink-200 text-ink-700 transition hover:bg-ink-50 lg:hidden"
      >
        <Menu className="h-4 w-4" />
      </button>

      {open && (
        <div className="fixed inset-0 z-[100] lg:hidden" role="dialog" aria-modal="true" aria-label={`${portalName} navigation`}>
          <button type="button" aria-label="Close navigation" className="absolute inset-0 h-full w-full cursor-default bg-ink-950/60 backdrop-blur-sm" onClick={() => setOpen(false)} />
          <div id="portal-mobile-nav" className="absolute inset-y-0 left-0 flex w-[300px] max-w-[86vw] flex-col bg-ink-950 text-white shadow-2xl">
            <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3.5">
              <Link href="/" onClick={() => setOpen(false)} className="inline-flex items-center" aria-label="CHAP home">
                <Logo variant="light" height="h-6" className="px-2 py-1.5" />
              </Link>
              <div className="flex items-center gap-2">
                <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-ink-200">{portalName}</span>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close navigation"
                  className="grid h-8 w-8 place-items-center rounded-lg text-ink-300 transition hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            </div>

            <div className="min-h-0 flex-1">
              <PortalNav groups={groups} rootHref={rootHref} vertical onNavigate={() => setOpen(false)} />
            </div>

            <div className="border-t border-white/10 p-4">
              <div className="flex items-center gap-2.5">
                <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-extrabold">{initials || "U"}</span>
                <div className="min-w-0">
                  <p className="truncate text-sm font-bold">{userName}</p>
                  <p className="truncate text-[11px] text-ink-400">
                    {roleLabel} · {userEmail}
                  </p>
                </div>
              </div>
              <div className="mt-3 flex gap-1.5">
                <Link
                  href="/"
                  onClick={() => setOpen(false)}
                  className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/5 text-[11px] font-bold text-ink-200 hover:bg-white/10 hover:text-white"
                >
                  <ArrowLeft className="h-3.5 w-3.5" /> Store
                </Link>
                <form action="/api/auth/logout" method="post" className="flex-1">
                  <button type="submit" className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-white/5 text-[11px] font-bold text-ink-200 hover:bg-red-500/20 hover:text-red-200">
                    <LogOut className="h-3.5 w-3.5" /> Sign out
                  </button>
                </form>
              </div>
            </div>
          </div>
        </div>
      )}
    </>
  );
}

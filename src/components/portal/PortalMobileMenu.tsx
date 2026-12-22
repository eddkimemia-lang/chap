"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, LogOut, Menu, X } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { PortalNav, type PortalNavGroup } from "./PortalNav";

/**
 * Hamburger button + slide-over navigation drawer for portal pages on phones and tablets.
 * The drawer is rendered through a portal on document.body so the header's backdrop blur
 * cannot trap the fixed overlay inside the header box.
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
  const dialogRef = useRef<HTMLDivElement>(null);
  const closeRef = useRef<HTMLButtonElement>(null);
  const restoreFocusRef = useRef<HTMLElement | null>(null);

  const close = useCallback(() => setOpen(false), []);

  // Close whenever the route changes.
  useEffect(() => {
    setOpen(false);
  }, [pathname]);

  useEffect(() => {
    if (!open) return;
    restoreFocusRef.current = document.activeElement instanceof HTMLElement ? document.activeElement : null;

    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        return;
      }
      if (e.key !== "Tab") return;
      const dialog = dialogRef.current;
      if (!dialog) return;
      const focusables = Array.from(
        dialog.querySelectorAll<HTMLElement>(
          'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])',
        ),
      ).filter((el) => el.offsetParent !== null);
      if (focusables.length === 0) return;
      const first = focusables[0];
      const last = focusables[focusables.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKey);
    const prevBody = document.body.style.overflow;
    const prevHtml = document.documentElement.style.overflow;
    document.body.style.overflow = "hidden";
    document.documentElement.style.overflow = "hidden";

    const focusTimer = window.setTimeout(() => closeRef.current?.focus(), 40);
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = prevBody;
      document.documentElement.style.overflow = prevHtml;
      window.clearTimeout(focusTimer);
      restoreFocusRef.current?.focus?.();
    };
  }, [open]);

  const initials = userName
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("");

  const drawer =
    open && typeof document !== "undefined"
      ? createPortal(
          <div className="fixed inset-0 z-[200] lg:hidden" role="dialog" aria-modal="true" aria-label={`${portalName} navigation`}>
            <button
              type="button"
              aria-label="Close navigation"
              tabIndex={-1}
              className="portal-backdrop-in absolute inset-0 h-full w-full cursor-default bg-ink-950/65"
              onClick={close}
            />
            <div
              ref={dialogRef}
              id="portal-mobile-nav"
              className="portal-drawer-in absolute inset-y-0 left-0 flex w-[min(320px,88vw)] flex-col bg-ink-950 text-white shadow-2xl"
            >
              <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 pb-3.5 pt-[max(0.875rem,env(safe-area-inset-top))]">
                <Link href="/" onClick={close} className="inline-flex items-center" aria-label="CHAP home">
                  <Logo variant="light" height="h-6" className="px-2 py-1.5" />
                </Link>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-ink-200">{portalName}</span>
                  <button
                    ref={closeRef}
                    type="button"
                    onClick={close}
                    aria-label="Close navigation"
                    className="grid h-9 w-9 place-items-center rounded-lg text-ink-200 transition hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>
              </div>

              <div className="min-h-0 flex-1 overflow-hidden">
                <PortalNav groups={groups} rootHref={rootHref} vertical onNavigate={close} />
              </div>

              <div className="border-t border-white/10 p-4 pb-[max(1rem,env(safe-area-inset-bottom))]">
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
                    onClick={close}
                    className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/5 text-[11px] font-bold text-ink-200 hover:bg-white/10 hover:text-white"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" /> Store
                  </Link>
                  <form action="/api/auth/logout" method="post" className="flex-1">
                    <button type="submit" className="inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg bg-white/5 text-[11px] font-bold text-ink-200 hover:bg-red-500/20 hover:text-red-200">
                      <LogOut className="h-3.5 w-3.5" /> Sign out
                    </button>
                  </form>
                </div>
              </div>
            </div>
          </div>,
          document.body,
        )
      : null;

  return (
    <>
      <button
        type="button"
        onClick={() => setOpen(true)}
        aria-label={`Open ${portalName} navigation`}
        aria-expanded={open}
        aria-controls="portal-mobile-nav"
        className="grid h-10 w-10 shrink-0 place-items-center rounded-xl border border-ink-200 text-ink-700 transition hover:bg-ink-50 active:bg-ink-100 lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>
      {drawer}
    </>
  );
}

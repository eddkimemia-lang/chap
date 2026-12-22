import Link from "next/link";
import type { ReactNode } from "react";
import { ArrowLeft, LogOut } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { PortalNav, type PortalNavGroup } from "./PortalNav";
import { PortalMobileMenu } from "./PortalMobileMenu";

export function PortalShell({
  portalName,
  portalTag,
  groups,
  rootHref,
  userName,
  userEmail,
  roleLabel,
  accent = "brand",
  children,
}: {
  portalName: string;
  portalTag?: string;
  groups: PortalNavGroup[];
  rootHref: string;
  userName: string;
  userEmail: string;
  roleLabel: string;
  accent?: "brand" | "ink" | "emerald";
  children: ReactNode;
}) {
  void accent;
  const initials = userName
    .split(/\s+/)
    .slice(0, 2)
    .map((s) => s[0]?.toUpperCase() ?? "")
    .join("");

  return (
    <div className="min-h-screen w-full bg-ink-50/60 lg:flex">
      {/* Sidebar (desktop) */}
      <aside className="hidden flex-col bg-ink-950 text-white lg:sticky lg:top-0 lg:flex lg:h-screen lg:w-64 lg:shrink-0">
        <div className="flex items-center justify-between gap-3 border-b border-white/10 px-4 py-3.5 lg:px-5">
          <Link href="/" className="inline-flex items-center" aria-label="CHAP home">
            <Logo variant="light" height="h-6" className="px-2 py-1.5" />
          </Link>
          <span className="rounded-full bg-white/10 px-2.5 py-0.5 text-[10px] font-extrabold uppercase tracking-widest text-ink-200">{portalName}</span>
        </div>
        <div className="flex-1 overflow-hidden">
          <PortalNav groups={groups} rootHref={rootHref} />
        </div>
        <div className="hidden border-t border-white/10 p-4 lg:block">
          <div className="flex items-center gap-2.5">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-white/10 text-xs font-extrabold">{initials || "U"}</span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold">{userName}</p>
              <p className="truncate text-[11px] text-ink-400">{roleLabel}</p>
            </div>
          </div>
          <div className="mt-3 flex gap-1.5">
            <Link href="/" className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-lg bg-white/5 text-[11px] font-bold text-ink-200 hover:bg-white/10 hover:text-white">
              <ArrowLeft className="h-3.5 w-3.5" /> Store
            </Link>
            <form action="/api/auth/logout" method="post" className="flex-1">
              <button type="submit" className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-white/5 text-[11px] font-bold text-ink-200 hover:bg-red-500/20 hover:text-red-200">
                <LogOut className="h-3.5 w-3.5" /> Sign out
              </button>
            </form>
          </div>
        </div>
      </aside>

      {/* Main */}
      <div className="min-w-0 max-w-full flex-1">
        <header className="sticky top-0 z-30 flex items-center justify-between gap-3 border-b border-ink-100 bg-white/95 px-4 py-3 backdrop-blur sm:px-6 lg:px-8">
          <div className="flex min-w-0 items-center gap-3">
            <PortalMobileMenu
              groups={groups}
              rootHref={rootHref}
              portalName={portalName}
              userName={userName}
              userEmail={userEmail}
              roleLabel={roleLabel}
            />
            <div className="min-w-0">
              <p className="text-[10px] font-extrabold uppercase tracking-widest text-ink-400">{portalTag ?? portalName}</p>
              <p className="truncate text-sm font-extrabold text-ink-900">{userName}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <span className="hidden rounded-full bg-brand-50 px-2.5 py-1 text-[11px] font-bold text-brand-700 sm:inline">{roleLabel}</span>
            <span className="hidden text-xs text-ink-400 md:inline">{userEmail}</span>
            <form action="/api/auth/logout" method="post" className="lg:hidden">
              <button type="submit" aria-label="Sign out" className="grid h-9 w-9 place-items-center rounded-lg border border-ink-200 text-ink-600 hover:bg-ink-50">
                <LogOut className="h-4 w-4" />
              </button>
            </form>
          </div>
        </header>
        <main className="mx-auto w-full min-w-0 max-w-[1680px] overflow-x-clip px-4 py-5 sm:px-6 sm:py-6 lg:px-8 lg:py-8">{children}</main>
      </div>
    </div>
  );
}

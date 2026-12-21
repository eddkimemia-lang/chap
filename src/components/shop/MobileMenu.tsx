"use client";

import { useState } from "react";
import Link from "next/link";
import { ChevronRight, Flame, HandCoins, Heart, LayoutDashboard, LifeBuoy, LogOut, Menu, Package, Store, User, X } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";

type NavCategory = { id: string; name: string; slug: string; children: { id: string; name: string; slug: string }[] };

export function MobileMenu({
  categories,
  isLoggedIn,
  homeHref,
  whatsappUrl,
}: {
  categories: NavCategory[];
  isLoggedIn: boolean;
  homeHref: string;
  whatsappUrl: string;
}) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button
        type="button"
        aria-label="Open menu"
        onClick={() => setOpen(true)}
        className="grid h-10 w-10 place-items-center rounded-xl text-ink-700 hover:bg-ink-100 lg:hidden"
      >
        <Menu className="h-5 w-5" />
      </button>

      {open && (
        <div className="fixed inset-0 z-[70] lg:hidden" role="dialog" aria-modal="true">
          <div className="absolute inset-0 bg-ink-950/50" onClick={() => setOpen(false)} />
          <div className="absolute inset-y-0 left-0 flex w-[86%] max-w-sm flex-col bg-white shadow-2xl">
            <div className="flex items-center justify-between border-b border-ink-100 px-4 py-3.5">
              <Logo />
              <button
                type="button"
                aria-label="Close menu"
                onClick={() => setOpen(false)}
                className="grid h-9 w-9 place-items-center rounded-xl text-ink-500 hover:bg-ink-100"
              >
                <X className="h-5 w-5" />
              </button>
            </div>
            <div className="flex-1 overflow-y-auto px-3 py-4">
              <Link
                href="/deals"
                onClick={() => setOpen(false)}
                className="mb-3 flex items-center justify-between rounded-md bg-brand-600 px-4 py-3 text-sm font-extrabold text-white"
              >
                <span className="inline-flex items-center gap-1.5">
                  <Flame className="h-4 w-4 text-sun-400" /> CHAP Super Deals
                </span>
                <ChevronRight className="h-4 w-4" />
              </Link>
              <Link
                href="/lipa-mdogo-mdogo"
                onClick={() => setOpen(false)}
                className="mb-3 flex items-center justify-between rounded-md bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white"
              >
                <span className="inline-flex items-center gap-1.5">
                  <HandCoins className="h-4 w-4" /> Lipa Mdogo Mdogo — 30% deposit
                </span>
                <ChevronRight className="h-4 w-4" />
              </Link>
              <p className="mb-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-ink-400">Shop by category</p>
              <nav className="mb-4">
                {categories.map((c) => (
                  <div key={c.id} className="border-b border-ink-50 last:border-0">
                    <Link
                      href={`/category/${c.slug}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center justify-between rounded-lg px-2 py-2.5 text-sm font-semibold text-ink-800 hover:bg-ink-50"
                    >
                      {c.name}
                      <ChevronRight className="h-4 w-4 text-ink-300" />
                    </Link>
                    {c.children.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 px-2 pb-2.5">
                        {c.children.slice(0, 6).map((sub) => (
                          <Link
                            key={sub.id}
                            href={`/products?category=${sub.slug}`}
                            onClick={() => setOpen(false)}
                            className="rounded-full bg-ink-50 px-2.5 py-1 text-[11px] font-medium text-ink-600"
                          >
                            {sub.name}
                          </Link>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </nav>
              <p className="mb-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-ink-400">My CHAP</p>
              <div className="mb-4 space-y-0.5">
                <MenuLink href={isLoggedIn ? homeHref : "/login"} onClick={() => setOpen(false)} icon={<User className="h-4 w-4" />}>
                  {isLoggedIn ? "My account" : "Sign in / Create account"}
                </MenuLink>
                {isLoggedIn && (
                  <MenuLink href={homeHref} onClick={() => setOpen(false)} icon={<LayoutDashboard className="h-4 w-4" />}>
                    Dashboard
                  </MenuLink>
                )}
                <MenuLink href="/account/wishlist" onClick={() => setOpen(false)} icon={<Heart className="h-4 w-4" />}>
                  Wishlist
                </MenuLink>
                <MenuLink href="/track" onClick={() => setOpen(false)} icon={<Package className="h-4 w-4" />}>
                  Track my order
                </MenuLink>
                <MenuLink href="/account/support" onClick={() => setOpen(false)} icon={<LifeBuoy className="h-4 w-4" />}>
                  Help & support
                </MenuLink>
              </div>
              <p className="mb-1.5 px-2 text-[11px] font-bold uppercase tracking-wider text-ink-400">Grow with CHAP</p>
              <div className="space-y-0.5">
                <MenuLink href="/resellers" onClick={() => setOpen(false)} icon={<Store className="h-4 w-4" />}>
                  Sell with Chap — Reseller programme
                </MenuLink>
                <MenuLink href="/suppliers" onClick={() => setOpen(false)} icon={<Package className="h-4 w-4" />}>
                  Become a supplier
                </MenuLink>
                <MenuLink href="/b2b" onClick={() => setOpen(false)} icon={<LayoutDashboard className="h-4 w-4" />}>
                  CHAP Business (B2B quotes)
                </MenuLink>
              </div>
            </div>
            <div className="border-t border-ink-100 p-3">
              <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="flex items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 py-3 text-sm font-bold text-white">
                <WhatsAppIcon className="h-4 w-4" /> Order on WhatsApp
              </a>
              {isLoggedIn && (
                <form action="/api/auth/logout" method="post" className="mt-2">
                  <button className="flex w-full items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold text-ink-500 hover:bg-ink-50">
                    <LogOut className="h-3.5 w-3.5" /> Sign out
                  </button>
                </form>
              )}
            </div>
          </div>
        </div>
      )}
    </>
  );
}

function MenuLink({ href, icon, children, onClick }: { href: string; icon: React.ReactNode; children: React.ReactNode; onClick: () => void }) {
  return (
    <Link href={href} onClick={onClick} className="flex items-center gap-2.5 rounded-lg px-2 py-2.5 text-sm font-medium text-ink-700 hover:bg-ink-50">
      <span className="text-ink-400">{icon}</span>
      {children}
    </Link>
  );
}

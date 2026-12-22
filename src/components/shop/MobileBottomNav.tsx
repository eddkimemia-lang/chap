"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { Flame, Home, LayoutGrid, ShoppingCart, User } from "lucide-react";
import { cn } from "@/lib/utils";

/** Fixed bottom navigation for the storefront on phones and small tablets. */
export function MobileBottomNav({
  cartCount,
  accountHref,
  staff = false,
}: {
  cartCount: number;
  accountHref: string;
  staff?: boolean;
}) {
  const pathname = usePathname() || "/";
  const isShop =
    pathname === "/products" ||
    pathname.startsWith("/products?") ||
    pathname.startsWith("/product/") ||
    pathname.startsWith("/category/") ||
    pathname.startsWith("/brands/");
  const isAccount =
    pathname.startsWith("/account") ||
    pathname.startsWith("/admin") ||
    pathname.startsWith("/supplier") ||
    pathname.startsWith("/reseller") ||
    pathname === "/login" ||
    pathname === "/register";

  const items = [
    { href: "/", label: "Home", icon: Home, active: pathname === "/" },
    { href: "/products", label: "Shop", icon: LayoutGrid, active: isShop },
    { href: "/deals", label: "Deals", icon: Flame, active: pathname.startsWith("/deals") },
    { href: "/cart", label: "Cart", icon: ShoppingCart, active: pathname.startsWith("/cart") || pathname.startsWith("/checkout"), badge: cartCount },
    { href: accountHref, label: staff ? "Admin" : "Account", icon: User, active: isAccount },
  ];

  return (
    <nav
      aria-label="Mobile navigation"
      className="no-print fixed inset-x-0 bottom-0 z-40 border-t border-ink-100 bg-white/95 pb-[env(safe-area-inset-bottom)] shadow-[0_-8px_24px_-16px_rgba(16,24,40,0.45)] backdrop-blur-md lg:hidden"
    >
      <div className="mx-auto grid h-[var(--chap-bottom-nav-h)] max-w-lg grid-cols-5">
        {items.map((item) => {
          const Icon = item.icon;
          return (
            <Link
              key={item.label}
              href={item.href}
              aria-current={item.active ? "page" : undefined}
              className={cn(
                "group relative flex flex-col items-center justify-center gap-0.5 text-[10px] font-bold transition-colors",
                item.active ? "text-brand-600" : "text-ink-500 hover:text-ink-900",
              )}
            >
              <span
                className={cn(
                  "relative grid h-7 w-11 place-items-center rounded-full transition-colors",
                  item.active ? "bg-brand-50" : "group-hover:bg-ink-50",
                )}
              >
                <Icon className={cn("h-[19px] w-[19px]", item.active && "stroke-[2.4]")} />
                {!!item.badge && item.badge > 0 && (
                  <span className="absolute -right-0.5 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-sun-500 px-1 text-[9px] font-extrabold leading-none text-white shadow-sm">
                    {item.badge > 99 ? "99+" : item.badge}
                  </span>
                )}
              </span>
              <span className="leading-none">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
}

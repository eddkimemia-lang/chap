"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  BarChart3,
  Bell,
  Boxes,
  ClipboardList,
  FileText,
  FolderTree,
  Gift,
  Globe,
  Heart,
  HelpCircle,
  Image as ImageIcon,
  LayoutDashboard,
  Layers,
  LifeBuoy,
  Link2,
  Mail,
  MapPin,
  Megaphone,
  MessageSquare,
  Package,
  Percent,
  PieChart,
  PlusCircle,
  Receipt,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Star,
  Store,
  Tag,
  Tags,
  Ticket,
  Truck,
  User,
  UserCog,
  Users,
  Wallet,
  Banknote,
  type LucideIcon,
} from "lucide-react";
import { cn } from "@/lib/utils";

const ICONS: Record<string, LucideIcon> = {
  BarChart3,
  Bell,
  Boxes,
  ClipboardList,
  FileText,
  FolderTree,
  Gift,
  Globe,
  Heart,
  HelpCircle,
  Image: ImageIcon,
  LayoutDashboard,
  Layers,
  LifeBuoy,
  Link2,
  Mail,
  MapPin,
  Megaphone,
  MessageSquare,
  Package,
  Percent,
  PieChart,
  PlusCircle,
  Receipt,
  ScrollText,
  Search,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Star,
  Store,
  Tag,
  Tags,
  Ticket,
  Truck,
  User,
  UserCog,
  Users,
  Wallet,
  Banknote,
};

export type PortalNavItem = { href: string; label: string; icon: string; badge?: number };
export type PortalNavGroup = { title?: string; items: PortalNavItem[] };

export function PortalNav({
  groups,
  rootHref,
  vertical = false,
  onNavigate,
}: {
  groups: PortalNavGroup[];
  rootHref: string;
  /** Force the stacked sidebar layout (used inside the mobile drawer, where lg: classes don't apply). */
  vertical?: boolean;
  onNavigate?: () => void;
}) {
  const pathname = usePathname();
  const isActive = (href: string) => (href === rootHref ? pathname === rootHref : pathname === href || pathname.startsWith(`${href}/`));
  return (
    <nav
      className={cn(
        vertical
          ? "flex h-full flex-col gap-0.5 overflow-y-auto p-4"
          : "flex gap-1 overflow-x-auto p-3 lg:h-full lg:flex-col lg:gap-0.5 lg:overflow-x-hidden lg:overflow-y-auto lg:p-4",
      )}
      aria-label="Portal navigation"
    >
      {groups.map((group, gi) => (
        <div key={gi} className={cn("flex shrink-0 gap-1 lg:mt-4 lg:flex-col lg:first:mt-0", vertical && "mt-4 flex-col first:mt-0")}>
          {group.title && (
            <p className={cn("hidden px-3 pb-1.5 text-[10px] font-extrabold uppercase tracking-widest text-ink-500 lg:block", vertical && "block")}>{group.title}</p>
          )}
          {group.items.map((item) => {
            const Icon = ICONS[item.icon] ?? LayoutDashboard;
            const active = isActive(item.href);
            return (
              <Link
                key={item.href}
                href={item.href}
                onClick={onNavigate}
                aria-current={active ? "page" : undefined}
                className={cn(
                  "inline-flex shrink-0 items-center gap-2.5 whitespace-nowrap rounded-xl px-3 py-2 text-[13px] font-semibold transition",
                  active ? "bg-brand-600 text-white shadow-sm shadow-brand-600/30" : "text-ink-300 hover:bg-white/5 hover:text-white",
                )}
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
                {item.badge ? (
                  <span
                    className={cn(
                      "ml-auto rounded-full px-1.5 py-0.5 text-[10px] font-extrabold leading-none",
                      active ? "bg-white/20 text-white" : "bg-sun-500 text-white",
                    )}
                  >
                    {item.badge}
                  </span>
                ) : null}
              </Link>
            );
          })}
        </div>
      ))}
    </nav>
  );
}

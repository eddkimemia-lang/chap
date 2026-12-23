import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import {
  BookOpen,
  CalendarClock,
  ChevronRight,
  Clock,
  FileText,
  Flame,
  HelpCircle,
  Info,
  MapPin,
  RotateCcw,
  Search,
  ShieldCheck,
  ShoppingBag,
  Store,
  Truck,
  Users,
} from "lucide-react";
import { db } from "@/lib/db";
import { readingMinutes } from "@/lib/rich-text";
import { getSettings } from "@/lib/settings";
import { cn, formatDate } from "@/lib/utils";
import { whatsappUrl } from "@/lib/whatsapp";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { BlogDealsSidebar } from "./BlogDeals";
import { NewsletterForm } from "./NewsletterForm";

const BUILTIN_SLUGS = ["about", "shipping", "returns", "privacy", "terms"];

const INFO_LINKS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/about", label: "About CHAP", icon: Info },
  { href: "/shipping", label: "Delivery information", icon: Truck },
  { href: "/returns", label: "Returns & refunds", icon: RotateCcw },
  { href: "/faq", label: "Help centre & FAQs", icon: HelpCircle },
  { href: "/track", label: "Track your order", icon: MapPin },
  { href: "/privacy", label: "Privacy policy", icon: ShieldCheck },
  { href: "/terms", label: "Terms of service", icon: FileText },
];

const EXPLORE_LINKS: { href: string; label: string; icon: LucideIcon }[] = [
  { href: "/deals", label: "Super Deals", icon: Flame },
  { href: "/products", label: "Shop all products", icon: ShoppingBag },
  { href: "/lipa-mdogo-mdogo", label: "Lipa Mdogo Mdogo", icon: CalendarClock },
  { href: "/resellers", label: "Reseller programme", icon: Users },
  { href: "/suppliers", label: "Sell on CHAP", icon: Store },
];

type GuideLink = {
  slug: string;
  title: string;
  coverUrl: string | null;
  publishedAt: Date | null;
  createdAt: Date;
  body: string;
};

export async function ContentSidebar({
  currentPath = "",
  currentSlug = "",
  showSearch = false,
  searchQuery = "",
  className,
}: {
  currentPath?: string;
  currentSlug?: string;
  showSearch?: boolean;
  searchQuery?: string;
  className?: string;
}) {
  const [guides, extraPages, settings] = await Promise.all([
    db.blogPost
      .findMany({
        where: { status: "published", ...(currentSlug ? { slug: { not: currentSlug } } : {}) },
        orderBy: [{ featured: "desc" }, { publishedAt: "desc" }, { createdAt: "desc" }],
        take: 4,
        select: { slug: true, title: true, coverUrl: true, publishedAt: true, createdAt: true, body: true },
      })
      .catch((): GuideLink[] => []),
    db.contentPage
      .findMany({
        where: { slug: { notIn: BUILTIN_SLUGS } },
        orderBy: { updatedAt: "desc" },
        take: 4,
        select: { slug: true, title: true },
      })
      .catch(() => []),
    getSettings(),
  ]);

  const onBlog = currentPath === "/blog" || currentPath.startsWith("/blog/");
  const waHref = whatsappUrl(
    settings.whatsappNumber,
    "Hi CHAP! I'm reading your buying guides and need help choosing a product.",
  );

  return (
    <aside className={cn("sidebar-rail", className)} aria-label="Guides and site navigation">
      {showSearch && (
        <section className="card p-4">
          <label htmlFor="sidebar-blog-search" className="text-[11px] font-extrabold uppercase tracking-widest text-ink-400">
            Search guides
          </label>
          <form action="/blog" method="get" className="mt-2">
            <div className="relative">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
              <input
                id="sidebar-blog-search"
                name="q"
                defaultValue={searchQuery}
                placeholder="Laptops, M-Pesa, TVs…"
                className="input !pl-9"
              />
            </div>
            <button
              type="submit"
              className="mt-2 inline-flex h-9 w-full items-center justify-center rounded-xl bg-ink-900 px-3 text-xs font-extrabold text-white transition hover:bg-ink-800"
            >
              Search guides
            </button>
            {searchQuery && (
              <Link href="/blog" className="mt-2 block text-center text-[11px] font-bold text-brand-600 hover:underline">
                Clear search
              </Link>
            )}
          </form>
        </section>
      )}

      <BlogDealsSidebar />

      <section className="card overflow-hidden">
        <div className="flex items-center justify-between gap-2 border-b border-ink-100 px-4 py-3">
          <h2 className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-ink-500">
            <BookOpen className="h-3.5 w-3.5 text-brand-600" /> Buying guides
          </h2>
          {!onBlog && (
            <Link href="/blog" className="text-[11px] font-bold text-brand-600 hover:underline">
              View all
            </Link>
          )}
        </div>
        {guides.length > 0 ? (
          <div className="divide-y divide-ink-100 p-1.5">
            {guides.map((guide) => (
              <Link
                key={guide.slug}
                href={`/blog/${guide.slug}`}
                className="group flex gap-2.5 rounded-xl p-2 transition hover:bg-ink-50"
              >
                <span className="h-14 w-20 shrink-0 overflow-hidden rounded-lg border border-ink-100 bg-ink-50">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={guide.coverUrl ?? "/banners/blog-default.svg"}
                    alt=""
                    loading="lazy"
                    className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
                  />
                </span>
                <span className="min-w-0 flex-1">
                  <span className="line-clamp-2 block text-xs font-bold leading-snug text-ink-800 group-hover:text-brand-600">
                    {guide.title}
                  </span>
                  <span className="mt-1 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] font-medium text-ink-400">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" /> {readingMinutes(guide.body)} min read
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{formatDate(guide.publishedAt ?? guide.createdAt)}</span>
                  </span>
                </span>
              </Link>
            ))}
          </div>
        ) : (
          <p className="px-4 py-4 text-xs leading-relaxed text-ink-500">
            Fresh buying guides are on the way. Explore our{" "}
            <Link href="/deals" className="font-bold text-brand-600 hover:underline">
              Super Deals
            </Link>{" "}
            in the meantime.
          </p>
        )}
        {!onBlog && guides.length > 0 && (
          <div className="border-t border-ink-100 px-4 py-2.5">
            <Link href="/blog" className="inline-flex items-center gap-1 text-xs font-extrabold text-brand-600 hover:text-brand-700">
              Read all buying guides <ChevronRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        )}
      </section>

      {!onBlog && (
        <section className="card p-4">
          <h2 className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-ink-400">
            <ShoppingBag className="h-3.5 w-3.5 text-brand-600" /> Explore CHAP
          </h2>
          <nav className="mt-2 space-y-0.5" aria-label="Explore CHAP">
            {EXPLORE_LINKS.map((link) => (
              <SidebarLink key={link.href} href={link.href} label={link.label} icon={link.icon} active={currentPath === link.href} />
            ))}
          </nav>
        </section>
      )}

      <section className="card p-4">
        <h2 className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-ink-400">
          <HelpCircle className="h-3.5 w-3.5 text-brand-600" /> Help &amp; information
        </h2>
        <nav className="mt-2 space-y-0.5" aria-label="Help and information pages">
          {INFO_LINKS.map((link) => (
            <SidebarLink key={link.href} href={link.href} label={link.label} icon={link.icon} active={currentPath === link.href} />
          ))}
          {extraPages.map((page) => (
            <SidebarLink
              key={page.slug}
              href={`/l/${page.slug}`}
              label={page.title}
              icon={FileText}
              active={currentPath === `/l/${page.slug}`}
            />
          ))}
        </nav>
      </section>

      <section className="card p-4">
        <h2 className="flex items-center gap-1.5 text-[11px] font-extrabold uppercase tracking-widest text-ink-400">
          <Flame className="h-3.5 w-3.5 text-sun-500" /> Super Deals by email
        </h2>
        <p className="mt-1.5 text-xs leading-relaxed text-ink-500">
          Get limited-time deals, new arrivals and buying tips before they sell out.
        </p>
        <div className="mt-3">
          <NewsletterForm source={onBlog ? "blog-sidebar" : "content-sidebar"} />
        </div>
      </section>

      <section className="overflow-hidden rounded-2xl bg-ink-950 p-4 text-white shadow-card">
        <p className="text-[11px] font-extrabold uppercase tracking-widest text-sun-400">Need a hand?</p>
        <h2 className="mt-1 text-sm font-extrabold tracking-tight">Talk to a real person, 7 days a week.</h2>
        <p className="mt-1 text-[11px] leading-relaxed text-ink-300">
          {settings.supportPhone} · {settings.supportEmail}
        </p>
        <div className="mt-3 flex gap-2">
          <a
            href={waHref}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-9 flex-1 items-center justify-center gap-1.5 rounded-xl bg-emerald-500 px-3 text-xs font-extrabold text-white transition hover:bg-emerald-600"
          >
            <WhatsAppIcon className="h-3.5 w-3.5" /> WhatsApp us
          </a>
          <Link
            href="/faq"
            className="inline-flex h-9 items-center justify-center rounded-xl border border-white/20 px-3 text-xs font-bold text-white transition hover:bg-white/10"
          >
            FAQs
          </Link>
        </div>
      </section>
    </aside>
  );
}

function SidebarLink({
  href,
  label,
  icon: Icon,
  active,
}: {
  href: string;
  label: string;
  icon: LucideIcon;
  active?: boolean;
}) {
  return (
    <Link
      href={href}
      aria-current={active ? "page" : undefined}
      className={cn(
        "flex items-center gap-2 rounded-lg px-2.5 py-2 text-xs font-semibold transition",
        active ? "bg-brand-50 text-brand-700" : "text-ink-600 hover:bg-ink-50 hover:text-ink-900",
      )}
    >
      <Icon className={cn("h-3.5 w-3.5 shrink-0", active ? "text-brand-600" : "text-ink-400")} />
      <span className="min-w-0 flex-1 truncate">{label}</span>
      <ChevronRight className={cn("h-3 w-3 shrink-0", active ? "text-brand-500" : "text-ink-300")} />
    </Link>
  );
}

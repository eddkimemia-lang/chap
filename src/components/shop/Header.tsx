import Link from "next/link";
import { Flame, HandCoins, Heart, Package, ShoppingCart, User, LayoutDashboard, Store, Truck } from "lucide-react";
import { Logo } from "@/components/brand/Logo";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { whatsappUrl as buildWhatsAppUrl } from "@/lib/whatsapp";
import { getNavCategories } from "@/modules/catalog/queries";
import { getSessionUser, isStaff } from "@/lib/auth";
import { getCartCount } from "@/modules/cart/service";
import { getSettings } from "@/lib/settings";
import { clampDepositPct, clampInterestPct } from "@/modules/installments/plans";
import { AnnouncementBar } from "./AnnouncementBar";
import { SearchBar } from "./SearchBar";
import { MobileMenu } from "./MobileMenu";
import { HeaderChrome } from "./HeaderChrome";

export async function Header() {
  const [categories, user, cartCount, settings] = await Promise.all([
    getNavCategories(),
    getSessionUser(),
    getCartCount(),
    getSettings(),
  ]);
  const staff = isStaff(user?.role);
  const accountHref = !user ? "/login" : staff ? "/admin" : user.role === "SUPPLIER" ? "/supplier" : user.role === "RESELLER" ? "/reseller" : "/account";
  const accountLabel = !user ? "Sign in" : staff ? "Admin" : user.role === "SUPPLIER" ? "Supplier hub" : user.role === "RESELLER" ? "Reseller hub" : "Account";
  const depositPct = clampDepositPct(settings.lipaMdogoDepositPct);
  const interestPct = clampInterestPct(settings.lipaMdogoInterestPct);
  const whatsappUrl = buildWhatsAppUrl(settings.whatsappNumber, "Hi CHAP! I'd like to place an order or get help with an order.");

  return (
    <HeaderChrome
      top={
        <>
          <AnnouncementBar
            messages={[
              `Lipa Mdogo Mdogo: ${depositPct}% deposit today, weekly M-Pesa installments — ${interestPct}% interest on the financed balance.`,
              "Super Deals on phones, laptops & home essentials — pay with M-Pesa, on delivery or small small.",
              "Free delivery on eligible orders over KES 10,000. Delivered to all 47 counties.",
              "Own it today from a small deposit — choose Lipa Mdogo Mdogo at checkout. Shop more, save more!",
            ]}
          />

          {/* Utility strip */}
          <div className="hidden border-b border-ink-100 bg-ink-50/70 text-xs text-ink-500 lg:block">
            <div className="container-chap flex h-9 items-center justify-between">
              <p className="font-medium">
                <span className="font-bold text-ink-800">Super Deals. Smart Shopping.</span> Pay with M-Pesa • Delivery to all 47 counties
              </p>
              <div className="flex items-center gap-5">
                <Link href="/track" className="inline-flex items-center gap-1.5 font-medium hover:text-brand-600">
                  <Truck className="h-3.5 w-3.5" /> Track my order
                </Link>
                <Link href="/faq" className="hover:text-brand-600">Help &amp; FAQ</Link>
                <Link href="/suppliers" className="hover:text-brand-600">Sell on CHAP</Link>
                <Link href="/resellers" className="hover:text-brand-600">Reseller programme</Link>
                <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-emerald-600 hover:text-emerald-700">
                  <WhatsAppIcon className="h-3.5 w-3.5" /> WhatsApp support
                </a>
              </div>
            </div>
          </div>
        </>
      }
      main={
        <div className="border-b border-ink-100 bg-white">
          <div className="container-chap flex items-center gap-3 py-3 lg:gap-6">
            <MobileMenu categories={categories} isLoggedIn={!!user} homeHref={accountHref} whatsappUrl={whatsappUrl} />
            <Link href="/" className="shrink-0" aria-label="CHAP home">
              <Logo height="h-9" />
            </Link>
            <SearchBar className="hidden flex-1 md:block" />

            <div className="ml-auto flex items-center gap-1 sm:gap-2">
              <Link href="/track" className="hidden items-center gap-2 rounded-xl px-2.5 py-2 text-sm font-semibold text-ink-700 hover:bg-ink-50 xl:flex" title="Track my order">
                <Package className="h-5 w-5 text-ink-500" />
                <span className="flex flex-col leading-tight">
                  <span className="text-[10px] font-medium uppercase tracking-wide text-ink-400">Track</span>
                  My order
                </span>
              </Link>
              <Link href="/account/wishlist" className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm font-semibold text-ink-700 hover:bg-ink-50" title="Wishlist">
                <Heart className="h-5 w-5 text-ink-500" />
                <span className="hidden flex-col leading-tight xl:flex">
                  <span className="text-[10px] font-medium uppercase tracking-wide text-ink-400">Saved</span>
                  Wishlist
                </span>
              </Link>
              <Link href={accountHref} className="flex items-center gap-2 rounded-xl px-2.5 py-2 text-sm font-semibold text-ink-700 hover:bg-ink-50" title={accountLabel}>
                {staff ? <LayoutDashboard className="h-5 w-5 text-ink-500" /> : user?.role === "SUPPLIER" ? <Store className="h-5 w-5 text-ink-500" /> : <User className="h-5 w-5 text-ink-500" />}
                <span className="hidden flex-col leading-tight xl:flex">
                  <span className="text-[10px] font-medium uppercase tracking-wide text-ink-400">{user ? "Hello," : "My CHAP"}</span>
                  <span className="max-w-[90px] truncate">{accountLabel}</span>
                </span>
              </Link>
              <Link href="/cart" className="relative flex items-center gap-2 rounded-xl bg-brand-50 px-3 py-2 text-sm font-bold text-brand-700 hover:bg-brand-100" title="Cart" aria-label={`Cart, ${cartCount} items`}>
                <span className="relative">
                  <ShoppingCart className="h-5 w-5" />
                  {cartCount > 0 && (
                    <span className="absolute -right-2 -top-2 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-brand-600 px-1 text-[10px] font-extrabold text-white">
                      {cartCount > 99 ? "99+" : cartCount}
                    </span>
                  )}
                </span>
                <span className="hidden sm:inline">Cart</span>
              </Link>
            </div>
          </div>

          {/* Mobile search */}
          <div className="container-chap pb-3 md:hidden">
            <SearchBar />
          </div>
        </div>
      }
      nav={
        <nav className="hidden border-b border-ink-100 bg-white lg:block" aria-label="Categories">
          <div className="container-chap flex items-center gap-1 overflow-x-auto py-1.5 scrollbar-hide">
            <Link
              href="/deals"
              className="mr-1 inline-flex shrink-0 items-center gap-1.5 rounded-md bg-brand-600 px-3 py-2 text-[13px] font-extrabold text-white hover:bg-brand-700"
            >
              <Flame className="h-4 w-4" /> Super Deals
            </Link>
            <Link
              href="/lipa-mdogo-mdogo"
              className="mr-1 inline-flex shrink-0 items-center gap-1.5 rounded-md bg-emerald-600 px-3 py-2 text-[13px] font-extrabold text-white hover:bg-emerald-700"
            >
              <HandCoins className="h-4 w-4" /> Lipa Mdogo Mdogo
            </Link>
            {categories.map((c) => (
              <Link
                key={c.id}
                href={`/category/${c.slug}`}
                className="shrink-0 whitespace-nowrap rounded-lg px-2.5 py-2 text-[13px] font-semibold text-ink-700 transition hover:bg-brand-50 hover:text-brand-700"
              >
                {c.name}
              </Link>
            ))}
            <span className="mx-1 h-5 w-px shrink-0 bg-ink-200" />
            <Link href="/products?sort=newest" className="shrink-0 whitespace-nowrap rounded-lg px-2.5 py-2 text-[13px] font-semibold text-ink-700 hover:bg-brand-50 hover:text-brand-700">
              New Arrivals
            </Link>
            <Link href="/b2b" className="shrink-0 whitespace-nowrap rounded-lg px-2.5 py-2 text-[13px] font-semibold text-ink-700 hover:bg-brand-50 hover:text-brand-700">
              CHAP Business
            </Link>
            <Link href="/resellers" className="ml-auto shrink-0 whitespace-nowrap rounded-lg px-2.5 py-2 text-[13px] font-bold text-emerald-700 hover:bg-emerald-50">
              Sell with Chap →
            </Link>
          </div>
        </nav>
      }
    />
  );
}

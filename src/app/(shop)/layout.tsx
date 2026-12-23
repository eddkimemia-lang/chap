import { Header } from "@/components/shop/Header";
import { Footer } from "@/components/shop/Footer";
import { FloatingWhatsApp } from "@/components/shop/FloatingWhatsApp";
import { FestiveSnow } from "@/components/shop/FestiveSnow";
import { MobileBottomNav } from "@/components/shop/MobileBottomNav";
import { AnalyticsTracker } from "@/components/shop/AnalyticsTracker";
import { getSessionUser, isStaff } from "@/lib/auth";
import { getCartCount } from "@/modules/cart/service";

export default async function ShopLayout({ children }: { children: React.ReactNode }) {
  const [user, cartCount] = await Promise.all([getSessionUser(), getCartCount()]);
  const staff = isStaff(user?.role);
  const accountHref = !user
    ? "/login"
    : staff
      ? "/admin"
      : user.role === "SUPPLIER"
        ? "/supplier"
        : user.role === "RESELLER"
          ? "/reseller"
          : "/account";

  return (
    <div className="flex min-h-screen flex-col pb-[calc(var(--chap-bottom-nav-h)+env(safe-area-inset-bottom))] lg:pb-0">
      <FestiveSnow />
      <Header />
      <main className="flex-1">{children}</main>
      <Footer />
      <FloatingWhatsApp />
      <MobileBottomNav cartCount={cartCount} accountHref={accountHref} staff={staff} />
      <AnalyticsTracker />
    </div>
  );
}

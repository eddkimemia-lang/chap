import type { Metadata } from "next";
import type { ReactNode } from "react";
import { isStaff, requireUser } from "@/lib/auth";
import { PortalShell } from "@/components/portal/PortalShell";
import type { PortalNavGroup } from "@/components/portal/PortalNav";
import { VerifyEmailBanner } from "@/components/account/VerifyEmailBanner";
import { roleLabel } from "@/lib/status";

export const metadata: Metadata = {
  title: "My Account",
  robots: { index: false, follow: true },
};

export default async function AccountLayout({ children }: { children: ReactNode }) {
  const user = await requireUser("/account");

  const items: PortalNavGroup["items"] = [
    { href: "/account", label: "Overview", icon: "LayoutDashboard" },
    { href: "/account/orders", label: "My orders", icon: "Package" },
    { href: "/account/wishlist", label: "Wishlist", icon: "Heart" },
    { href: "/account/addresses", label: "Addresses", icon: "MapPin" },
    { href: "/account/loyalty", label: "Loyalty & rewards", icon: "Gift" },
    { href: "/account/referrals", label: "Invite & earn", icon: "Users" },
    { href: "/account/support", label: "Support tickets", icon: "LifeBuoy" },
    { href: "/account/profile", label: "Profile & security", icon: "User" },
  ];
  if (isStaff(user.role)) items.push({ href: "/admin", label: "Admin portal", icon: "ShieldCheck" });
  else if (user.role === "SUPPLIER") items.push({ href: "/supplier", label: "Supplier portal", icon: "Store" });
  else if (user.role === "RESELLER") items.push({ href: "/reseller", label: "Reseller portal", icon: "Link2" });

  const groups: PortalNavGroup[] = [{ title: "Shopping", items }];

  return (
    <PortalShell
      portalName="Account"
      portalTag="CHAP Shopper"
      groups={groups}
      rootHref="/account"
      userName={user.name}
      userEmail={user.email}
      roleLabel={roleLabel[user.role] ?? user.role}
    >
      {!user.emailVerifiedAt && <VerifyEmailBanner email={user.email} />}
      {children}
    </PortalShell>
  );
}

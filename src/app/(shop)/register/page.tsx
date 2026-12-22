import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { getSettings } from "@/lib/settings";
import { resolveReferralCode } from "@/modules/referrals/service";
import { AuthShell } from "@/components/shop/AuthShell";
import { RegisterForm } from "@/components/shop/AuthForms";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Create a free CHAP account to get 10% off your first order, check out faster, track orders, save your wishlist and earn loyalty points on every purchase.",
  alternates: { canonical: "/register" },
};

type Props = { searchParams: Promise<{ next?: string; ref?: string }> };

export default async function RegisterPage({ searchParams }: Props) {
  const sp = await searchParams;
  const user = await getSessionUser();
  if (user) redirect("/account");

  const next = sp.next && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : undefined;
  const settings = await getSettings();
  const referrer = settings.referralEnabled ? await resolveReferralCode(typeof sp.ref === "string" ? sp.ref : null) : null;
  const welcomePct = referrer ? settings.referralFriendDiscountPct : settings.welcomeDiscountPct;
  const offer = {
    welcomePct,
    minSpendCents: settings.welcomeMinSubtotalCents,
    maxDiscountCents: settings.welcomeMaxDiscountCents,
    referralCode: referrer?.code ?? null,
    referrerName: referrer?.name.split(" ")[0] ?? null,
  };

  return (
    <AuthShell
      title="Create your CHAP account"
      subtitle={
        referrer
          ? `${offer.referrerName} invited you — enjoy ${welcomePct}% off your first order plus faster checkout and loyalty rewards.`
          : welcomePct > 0
            ? `Get ${welcomePct}% off your first order plus faster checkout, order tracking, wishlists and loyalty rewards.`
            : "Shop smarter — faster checkout, order tracking, wishlists and loyalty rewards."
      }
      footer={
        <>
          Already have an account?{" "}
          <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-bold text-brand-600 hover:text-brand-700">
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm next={next} offer={offer} />
    </AuthShell>
  );
}

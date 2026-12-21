import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser } from "@/lib/auth";
import { AuthShell } from "@/components/shop/AuthShell";
import { RegisterForm } from "@/components/shop/AuthForms";

export const metadata: Metadata = {
  title: "Create Account",
  description: "Create a free CHAP account to check out faster, track orders, save your wishlist and earn loyalty points on every purchase.",
  alternates: { canonical: "/register" },
};

type Props = { searchParams: Promise<{ next?: string }> };

export default async function RegisterPage({ searchParams }: Props) {
  const sp = await searchParams;
  const user = await getSessionUser();
  if (user) redirect("/account");

  const next = sp.next && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : undefined;

  return (
    <AuthShell
      title="Create your CHAP account"
      subtitle="Shop smarter — faster checkout, order tracking, wishlists and loyalty rewards."
      footer={
        <>
          Already have an account?{" "}
          <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-bold text-brand-600 hover:text-brand-700">
            Sign in
          </Link>
        </>
      }
    >
      <RegisterForm next={next} />
    </AuthShell>
  );
}

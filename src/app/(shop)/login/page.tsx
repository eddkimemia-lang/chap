import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { getSessionUser, isStaff } from "@/lib/auth";
import { AuthShell } from "@/components/shop/AuthShell";
import { LoginForm } from "@/components/shop/AuthForms";

export const metadata: Metadata = {
  title: "Sign In",
  description: "Sign in to your CHAP account to track orders, manage your wishlist, earn loyalty points and access your portal.",
  alternates: { canonical: "/login" },
};

type Props = { searchParams: Promise<{ next?: string; reset?: string }> };

export default async function LoginPage({ searchParams }: Props) {
  const sp = await searchParams;
  const user = await getSessionUser();
  if (user) {
    if (isStaff(user.role)) redirect("/admin");
    if (user.role === "SUPPLIER") redirect("/supplier");
    if (user.role === "RESELLER") redirect("/reseller");
    redirect("/account");
  }

  const next = sp.next && sp.next.startsWith("/") && !sp.next.startsWith("//") ? sp.next : undefined;
  const notice = sp.reset === "1" ? "Your password has been reset. Sign in with your new password." : undefined;

  return (
    <AuthShell
      title="Welcome back"
      subtitle="Sign in to your CHAP account to continue shopping."
      footer={
        <>
          New to CHAP?{" "}
          <Link href={next ? `/register?next=${encodeURIComponent(next)}` : "/register"} className="font-bold text-brand-600 hover:text-brand-700">
            Create an account
          </Link>
        </>
      }
    >
      <LoginForm next={next} notice={notice} />
    </AuthShell>
  );
}

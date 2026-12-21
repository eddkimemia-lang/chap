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
  const showDemo = process.env.NODE_ENV !== "production";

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
      {showDemo && (
        <div className="mt-5 rounded-xl border border-dashed border-ink-200 bg-ink-50/60 p-3.5 text-xs text-ink-500">
          <p className="font-bold text-ink-700">Demo accounts (created by the seed)</p>
          <ul className="mt-1.5 space-y-0.5">
            <li>
              Customer: <code className="rounded bg-white px-1 py-0.5">john.kamau@gmail.com</code> · password <code className="rounded bg-white px-1 py-0.5">Customer@2026</code>
            </li>
            <li>
              Admin: <code className="rounded bg-white px-1 py-0.5">admin@chap.co.ke</code> · password <code className="rounded bg-white px-1 py-0.5">Admin@2026</code>
            </li>
            <li>
              Supplier: <code className="rounded bg-white px-1 py-0.5">orders@sokonited.co.ke</code> · password <code className="rounded bg-white px-1 py-0.5">Supplier@2026</code>
            </li>
            <li>
              Reseller: <code className="rounded bg-white px-1 py-0.5">grace.wanjiku.reseller@gmail.com</code> · password <code className="rounded bg-white px-1 py-0.5">Reseller@2026</code>
            </li>
          </ul>
        </div>
      )}
    </AuthShell>
  );
}

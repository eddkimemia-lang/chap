import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2, Clock, Info, XCircle } from "lucide-react";
import { getSessionUser } from "@/lib/auth";
import { AuthShell } from "@/components/shop/AuthShell";
import { buttonClasses } from "@/components/ui/Button";

export const metadata: Metadata = {
  title: "Email verification",
  description: "Confirm your CHAP email address.",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ status?: string }> };

export default async function VerifyEmailPage({ searchParams }: Props) {
  const sp = await searchParams;
  const status = sp.status === "success" || sp.status === "already" || sp.status === "error" ? sp.status : "invalid";
  const user = await getSessionUser();

  const copy = {
    success: {
      title: "Email verified!",
      subtitle: "Your CHAP account is now fully verified. Welcome to Super Deals.",
      icon: <CheckCircle2 className="h-7 w-7 text-emerald-600" />,
      tint: "bg-emerald-50 border-emerald-200",
      body: "Your welcome discount and referral link are ready in your account. Start shopping and use your personal welcome code at checkout.",
    },
    already: {
      title: "Already verified",
      subtitle: "This email address has already been confirmed.",
      icon: <Info className="h-7 w-7 text-brand-600" />,
      tint: "bg-brand-50 border-brand-200",
      body: "No further action is needed. You can sign in or go straight to your account.",
    },
    invalid: {
      title: "Link invalid or expired",
      subtitle: "We couldn't verify this link.",
      icon: <Clock className="h-7 w-7 text-amber-600" />,
      tint: "bg-amber-50 border-amber-200",
      body: "Verification links expire after 24 hours and can only be used once. Sign in and request a new verification email from your account.",
    },
    error: {
      title: "Something went wrong",
      subtitle: "We couldn't complete verification right now.",
      icon: <XCircle className="h-7 w-7 text-red-600" />,
      tint: "bg-red-50 border-red-200",
      body: "Please try the link again in a moment. If it still fails, sign in and request a new verification email.",
    },
  }[status];

  return (
    <AuthShell
      title={copy.title}
      subtitle={copy.subtitle}
      footer={
        user ? (
          <Link href="/account" className="font-bold text-brand-600 hover:text-brand-700">
            Go to my account →
          </Link>
        ) : (
          <>
            Need help?{" "}
            <Link href="/login" className="font-bold text-brand-600 hover:text-brand-700">
              Sign in to your account
            </Link>
          </>
        )
      }
    >
      <div className={`flex items-start gap-3 rounded-2xl border p-4 text-sm text-ink-700 ${copy.tint}`}>
        <span className="mt-0.5 shrink-0">{copy.icon}</span>
        <p className="leading-relaxed">{copy.body}</p>
      </div>
      <div className="mt-5 flex flex-wrap gap-2.5">
        {user ? (
          <>
            <Link href="/account" className={buttonClasses("primary", "md")}>
              Go to my account
            </Link>
            <Link href="/products" className={buttonClasses("outline", "md")}>
              Start shopping
            </Link>
          </>
        ) : (
          <>
            <Link href="/login" className={buttonClasses("primary", "md")}>
              Sign in
            </Link>
            <Link href="/products" className={buttonClasses("outline", "md")}>
              Browse products
            </Link>
          </>
        )}
      </div>
    </AuthShell>
  );
}

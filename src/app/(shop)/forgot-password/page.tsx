import type { Metadata } from "next";
import Link from "next/link";
import { AuthShell } from "@/components/shop/AuthShell";
import { ForgotForm } from "@/components/shop/AuthForms";

export const metadata: Metadata = {
  title: "Forgot Password",
  description: "Reset your CHAP account password.",
  alternates: { canonical: "/forgot-password" },
};

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Forgot your password?"
      subtitle="No worries — enter your email address and we'll send you a secure link to reset it."
      footer={
        <>
          Remembered it?{" "}
          <Link href="/login" className="font-bold text-brand-600 hover:text-brand-700">
            Back to sign in
          </Link>
        </>
      }
    >
      <ForgotForm />
    </AuthShell>
  );
}

import type { Metadata } from "next";
import Link from "next/link";
import { verifyResetToken } from "@/lib/reset-token";
import { AuthShell } from "@/components/shop/AuthShell";
import { ResetForm } from "@/components/shop/AuthForms";
import { Notice } from "@/components/ui/Misc";

export const metadata: Metadata = {
  title: "Reset Password",
  robots: { index: false, follow: false },
};

type Props = { searchParams: Promise<{ token?: string }> };

export default async function ResetPasswordPage({ searchParams }: Props) {
  const sp = await searchParams;
  const token = sp.token ?? "";
  const valid = verifyResetToken(token) !== null;

  return (
    <AuthShell
      title="Choose a new password"
      subtitle="Pick a strong password you haven't used before."
      footer={
        <>
          Need a new link?{" "}
          <Link href="/forgot-password" className="font-bold text-brand-600 hover:text-brand-700">
            Request another reset email
          </Link>
        </>
      }
    >
      {valid ? (
        <ResetForm token={token} />
      ) : (
        <Notice tone="warning" title="This reset link is invalid or has expired">
          Reset links are valid for 1 hour.{" "}
          <Link href="/forgot-password" className="font-bold underline">
            Request a new password reset link
          </Link>
          .
        </Notice>
      )}
    </AuthShell>
  );
}

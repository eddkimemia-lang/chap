"use client";

import { useActionState } from "react";
import { Mail } from "lucide-react";
import { resendVerificationEmailAction, type AuthFormState } from "@/app/actions/auth";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { cn } from "@/lib/utils";

/** Shown in the customer portal until the account email is verified. */
export function VerifyEmailBanner({ email }: { email: string }) {
  const [state, formAction] = useActionState<AuthFormState, FormData>(resendVerificationEmailAction, null);
  return (
    <div className="mb-6 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-900">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-start gap-3">
          <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-amber-100 text-amber-700">
            <Mail className="h-4 w-4" />
          </span>
          <div>
            <p className="font-extrabold">Verify your email address</p>
            <p className="mt-0.5 text-xs leading-relaxed text-amber-800">
              We sent a verification link to <strong>{email}</strong>. Click it within 24 hours to secure your account and confirm your welcome discount.
            </p>
          </div>
        </div>
        <form action={formAction} className="shrink-0">
          <SubmitButton variant="outline" size="sm" pendingText="Sending…" className="!border-amber-300 !bg-white !text-amber-900 hover:!bg-amber-100">
            Resend verification email
          </SubmitButton>
        </form>
      </div>
      {state && (
        <p role="status" className={cn("mt-3 rounded-xl px-3 py-2 text-xs font-semibold", state.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700")}>
          {state.message}
        </p>
      )}
    </div>
  );
}

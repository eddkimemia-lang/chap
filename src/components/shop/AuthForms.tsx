"use client";

import { useActionState } from "react";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import {
  forgotPasswordAction,
  loginAction,
  registerAction,
  resetPasswordAction,
  type AuthFormState,
} from "@/app/actions/auth";
import { Field } from "@/components/ui/Form";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { formatKES } from "@/lib/money";

function ErrorBox({ message }: { message?: string | null }) {
  if (!message) return null;
  return (
    <div role="alert" className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800">
      {message}
    </div>
  );
}

function SuccessBox({ title, message }: { title: string; message: string }) {
  return (
    <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-4 text-sm text-emerald-900">
      <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
      <div>
        <p className="font-bold">{title}</p>
        <p className="mt-0.5">{message}</p>
      </div>
    </div>
  );
}

// ─── Login ───────────────────────────────────────────────────────────────────

export function LoginForm({ next, notice }: { next?: string; notice?: string }) {
  const [state, formAction] = useActionState<AuthFormState, FormData>(loginAction, null);
  return (
    <form action={formAction} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      {notice && <div className="rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</div>}
      {state && !state.ok && <ErrorBox message={state.message} />}
      <Field label="Email address" htmlFor="login-email" required>
        <input id="login-email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" className="input" />
      </Field>
      <Field label="Password" htmlFor="login-password" required>
        <PasswordInput id="login-password" name="password" required autoComplete="current-password" placeholder="Your password" />
      </Field>
      <div className="flex items-center justify-between text-sm">
        <Link href="/forgot-password" className="font-semibold text-brand-600 hover:text-brand-700">
          Forgot password?
        </Link>
        <span className="text-xs text-ink-400">Secure sign-in</span>
      </div>
      <SubmitButton className="w-full" size="lg" pendingText="Signing in…">
        Sign in
      </SubmitButton>
    </form>
  );
}

// ─── Register ────────────────────────────────────────────────────────────────

export type RegisterOffer = {
  welcomePct: number;
  minSpendCents: number;
  maxDiscountCents: number;
  referralCode?: string | null;
  referrerName?: string | null;
};

export function RegisterForm({ next, offer }: { next?: string; offer?: RegisterOffer }) {
  const [state, formAction] = useActionState<AuthFormState, FormData>(registerAction, null);
  const hasOffer = !!offer && offer.welcomePct > 0;
  return (
    <form action={formAction} className="space-y-4">
      {next && <input type="hidden" name="next" value={next} />}
      {offer?.referralCode && <input type="hidden" name="ref" value={offer.referralCode} />}
      {state && !state.ok && <ErrorBox message={state.message} />}
      {hasOffer && offer && (
        <div className="rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-900">
          <p className="font-extrabold">
            {offer.referrerName ? `${offer.referrerName} invited you: ` : "Welcome offer: "}
            {offer.welcomePct}% off your first order
          </p>
          <p className="mt-0.5 text-xs leading-relaxed text-emerald-800">
            We&apos;ll email your personal one-time code right after sign-up. Minimum spend {formatKES(offer.minSpendCents)}
            {offer.maxDiscountCents > 0 ? ` · max discount ${formatKES(offer.maxDiscountCents)}` : ""}. Valid on your first order.
          </p>
        </div>
      )}
      <Field label="Full name" htmlFor="reg-name" required>
        <input id="reg-name" name="name" required autoComplete="name" placeholder="e.g. Jane Wanjiku" className="input" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Email address" htmlFor="reg-email" required>
          <input id="reg-email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" className="input" />
        </Field>
        <Field label="Phone number" htmlFor="reg-phone" required hint="For delivery & M-Pesa">
          <input id="reg-phone" name="phone" type="tel" required autoComplete="tel" placeholder="0712 345 678" className="input" />
        </Field>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Password" htmlFor="reg-password" required hint="At least 8 characters, letters & numbers">
          <PasswordInput id="reg-password" name="password" required minLength={8} autoComplete="new-password" placeholder="Create a password" />
        </Field>
        <Field label="Confirm password" htmlFor="reg-confirm" required>
          <PasswordInput id="reg-confirm" name="confirmPassword" required minLength={8} autoComplete="new-password" placeholder="Re-enter your password" />
        </Field>
      </div>
      <label className="flex items-start gap-2.5 text-sm text-ink-600">
        <input type="checkbox" name="newsletter" className="mt-0.5 h-4 w-4 rounded border-ink-300 accent-brand-600" />
        <span>Send me Super Deals, flash sales and new arrivals by email. I can unsubscribe anytime.</span>
      </label>
      <SubmitButton className="w-full" size="lg" pendingText="Creating your account…">
        Create my account
      </SubmitButton>
      <p className="text-xs text-ink-400">
        By creating an account you agree to our{" "}
        <Link href="/terms" className="underline hover:text-ink-700">
          Terms of Service
        </Link>{" "}
        and{" "}
        <Link href="/privacy" className="underline hover:text-ink-700">
          Privacy Policy
        </Link>
        .
      </p>
    </form>
  );
}

// ─── Forgot password ─────────────────────────────────────────────────────────

export function ForgotForm() {
  const [state, formAction] = useActionState<AuthFormState, FormData>(forgotPasswordAction, null);
  if (state?.ok) {
    return (
      <div className="space-y-4">
        <SuccessBox title="Check your inbox" message={state.message} />
        <Link href="/login" className="inline-flex text-sm font-bold text-brand-600 hover:text-brand-700">
          ← Back to sign in
        </Link>
      </div>
    );
  }
  return (
    <form action={formAction} className="space-y-4">
      {state && !state.ok && <ErrorBox message={state.message} />}
      <Field label="Email address" htmlFor="forgot-email" required hint="Enter the email you registered with and we'll send a reset link.">
        <input id="forgot-email" name="email" type="email" required autoComplete="email" placeholder="you@example.com" className="input" />
      </Field>
      <SubmitButton className="w-full" size="lg" pendingText="Sending reset link…">
        Send reset link
      </SubmitButton>
    </form>
  );
}

// ─── Reset password ──────────────────────────────────────────────────────────

export function ResetForm({ token }: { token: string }) {
  const [state, formAction] = useActionState<AuthFormState, FormData>(resetPasswordAction, null);
  if (state?.ok) {
    return (
      <div className="space-y-4">
        <SuccessBox title="Password updated" message={state.message} />
        <Link
          href="/login"
          className="inline-flex h-11 items-center justify-center rounded-xl bg-brand-600 px-5 text-sm font-bold text-white hover:bg-brand-700"
        >
          Sign in with your new password
        </Link>
      </div>
    );
  }
  return (
    <form action={formAction} className="space-y-4">
      <input type="hidden" name="token" value={token} />
      {state && !state.ok && <ErrorBox message={state.message} />}
      <Field label="New password" htmlFor="reset-password" required hint="At least 8 characters, including letters and numbers.">
        <PasswordInput id="reset-password" name="password" required minLength={8} autoComplete="new-password" placeholder="New password" />
      </Field>
      <Field label="Confirm new password" htmlFor="reset-confirm" required>
        <PasswordInput id="reset-confirm" name="confirmPassword" required minLength={8} autoComplete="new-password" placeholder="Confirm new password" />
      </Field>
      <SubmitButton className="w-full" size="lg" pendingText="Updating password…">
        Update password
      </SubmitButton>
    </form>
  );
}

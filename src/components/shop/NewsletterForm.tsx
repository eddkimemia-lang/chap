"use client";

import { useActionState } from "react";
import { CheckCircle2, Mail } from "lucide-react";
import { subscribeNewsletterAction, type NewsletterState } from "@/app/actions/newsletter";
import { SubmitButton } from "@/components/ui/SubmitButton";

export function NewsletterForm({ source = "footer" }: { source?: string }) {
  const [state, formAction] = useActionState<NewsletterState, FormData>(subscribeNewsletterAction, null);

  if (state?.ok) {
    return (
      <div className="flex items-start gap-2 rounded-xl bg-emerald-50 px-4 py-3 text-sm text-emerald-800">
        <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0" />
        <span>{state.message}</span>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-2">
      <input type="hidden" name="source" value={source} />
      <div className="flex overflow-hidden rounded-xl border border-ink-200 bg-white focus-within:border-brand-500 focus-within:ring-4 focus-within:ring-brand-500/10">
        <span className="grid w-10 place-items-center text-ink-400">
          <Mail className="h-4 w-4" />
        </span>
        <input
          type="email"
          name="email"
          required
          placeholder="Your email address"
          aria-label="Email address"
          className="h-11 w-full bg-transparent pr-2 text-sm outline-none placeholder:text-ink-400"
        />
      </div>
      <input
        type="tel"
        name="phone"
        placeholder="Phone number (optional, for SMS deals)"
        aria-label="Phone number"
        className="h-11 w-full rounded-xl border border-ink-200 bg-white px-3.5 text-sm outline-none placeholder:text-ink-400 focus:border-brand-500 focus:ring-4 focus:ring-brand-500/10"
      />
      <SubmitButton variant="primary" size="md" className="w-full" pendingText="Subscribing…">
        Get Super Deals in your inbox
      </SubmitButton>
      {state && !state.ok && <p className="text-xs font-medium text-red-600">{state.message}</p>}
      <p className="text-[11px] leading-relaxed text-ink-400">
        By subscribing you consent to receive marketing emails and SMS from CHAP. You can opt out at any time. See our Privacy Policy.
      </p>
    </form>
  );
}

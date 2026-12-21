"use client";

import { useActionState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, Tag, X } from "lucide-react";
import { applyCouponAction, removeCouponAction } from "@/app/actions/cart";
import type { CartMutationResult } from "@/modules/cart/service";

export function CouponForm({ appliedCode, invalidMessage }: { appliedCode: string | null; invalidMessage: string | null }) {
  const router = useRouter();
  const [state, formAction, pending] = useActionState<CartMutationResult | null, FormData>(applyCouponAction, null);
  const [removing, startRemove] = useTransition();

  if (appliedCode) {
    return (
      <div className="flex items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2.5">
        <span className="inline-flex items-center gap-1.5 text-sm font-bold text-emerald-800">
          <Check className="h-4 w-4" /> Coupon {appliedCode} applied
        </span>
        <button
          type="button"
          disabled={removing}
          onClick={() =>
            startRemove(async () => {
              await removeCouponAction();
              router.refresh();
            })
          }
          className="inline-flex items-center gap-1 text-xs font-bold text-emerald-800 underline underline-offset-2 hover:text-emerald-950 disabled:opacity-50"
        >
          {removing ? <Loader2 className="h-3 w-3 animate-spin" /> : <X className="h-3 w-3" />} Remove
        </button>
      </div>
    );
  }

  return (
    <div>
      <form action={formAction} className="flex gap-2">
        <div className="relative flex-1">
          <Tag className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
          <input
            name="code"
            placeholder="Promo code"
            aria-label="Promo code"
            autoComplete="off"
            className="input !pl-9 uppercase placeholder:normal-case"
          />
        </div>
        <button
          type="submit"
          disabled={pending}
          className="inline-flex h-11 shrink-0 items-center gap-1.5 rounded-xl border border-ink-200 bg-white px-4 text-sm font-bold text-ink-800 hover:bg-ink-50 disabled:opacity-60"
        >
          {pending && <Loader2 className="h-4 w-4 animate-spin" />} Apply
        </button>
      </form>
      {(state && !state.ok && state.message) || invalidMessage ? (
        <p className="mt-1.5 text-xs font-medium text-red-600">{state && !state.ok ? state.message : invalidMessage}</p>
      ) : null}
    </div>
  );
}

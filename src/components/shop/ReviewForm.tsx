"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Star } from "lucide-react";
import { submitReviewAction, type ReviewState } from "@/app/actions/reviews";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { cn } from "@/lib/utils";

export function ReviewForm({ productId, slug, isLoggedIn }: { productId: string; slug: string; isLoggedIn: boolean }) {
  const [state, formAction] = useActionState<ReviewState, FormData>(submitReviewAction, null);
  const [rating, setRating] = useState(5);

  if (!isLoggedIn) {
    return (
      <div className="rounded-2xl border border-dashed border-ink-200 bg-ink-50/50 p-5 text-center">
        <p className="text-sm font-semibold text-ink-800">Bought this product? Share your experience.</p>
        <Link
          href={`/login?next=${encodeURIComponent(`/product/${slug}#reviews`)}`}
          className="mt-3 inline-flex h-10 items-center rounded-xl bg-brand-600 px-4 text-sm font-bold text-white hover:bg-brand-700"
        >
          Sign in to write a review
        </Link>
      </div>
    );
  }

  if (state?.ok) {
    return (
      <div className="flex items-start gap-3 rounded-2xl border border-emerald-200 bg-emerald-50 p-5 text-sm text-emerald-900">
        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0" />
        <div>
          <p className="font-bold">Review submitted</p>
          <p className="mt-0.5">{state.message}</p>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
      <input type="hidden" name="productId" value={productId} />
      <input type="hidden" name="rating" value={rating} />
      <p className="text-sm font-extrabold text-ink-900">Write a review</p>
      <div className="mt-3">
        <p className="label">Your rating</p>
        <div className="flex items-center gap-1">
          {[1, 2, 3, 4, 5].map((n) => (
            <button
              key={n}
              type="button"
              onClick={() => setRating(n)}
              aria-label={`${n} star${n > 1 ? "s" : ""}`}
              className="rounded-md p-0.5 transition hover:scale-110"
            >
              <Star className={cn("h-7 w-7", n <= rating ? "fill-gold-500 text-gold-500" : "fill-ink-100 text-ink-200")} />
            </button>
          ))}
          <span className="ml-2 text-xs font-semibold text-ink-500">{rating} / 5</span>
        </div>
      </div>
      <div className="mt-3">
        <label htmlFor="review-title" className="label">Title</label>
        <input id="review-title" name="title" required minLength={3} maxLength={90} placeholder="Summarise your experience" className="input" />
      </div>
      <div className="mt-3">
        <label htmlFor="review-body" className="label">Your review</label>
        <textarea
          id="review-body"
          name="body"
          required
          minLength={10}
          maxLength={2000}
          rows={4}
          placeholder="What did you like or dislike? How is the quality?"
          className="input"
        />
      </div>
      {state && !state.ok && <p className="mt-2 text-xs font-medium text-red-600">{state.message}</p>}
      <div className="mt-4">
        <SubmitButton pendingText="Submitting…">Submit review</SubmitButton>
        <p className="mt-2 text-[11px] text-ink-400">Reviews are moderated before publishing. Verified purchases are labelled.</p>
      </div>
    </form>
  );
}

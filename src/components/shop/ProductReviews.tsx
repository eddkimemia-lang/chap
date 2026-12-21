import { BadgeCheck } from "lucide-react";
import { Stars } from "@/components/ui/Misc";
import { formatDate } from "@/lib/utils";
import { ReviewForm } from "./ReviewForm";

type ReviewItem = {
  id: string;
  name: string;
  rating: number;
  title: string | null;
  body: string;
  verifiedPurchase: boolean;
  adminResponse: string | null;
  createdAt: string;
};

export function ProductReviews({
  productId,
  slug,
  reviews,
  breakdown,
  ratingAvg,
  reviewCount,
  isLoggedIn,
}: {
  productId: string;
  slug: string;
  reviews: ReviewItem[];
  breakdown: { star: number; count: number }[];
  ratingAvg: number;
  reviewCount: number;
  isLoggedIn: boolean;
}) {
  const total = breakdown.reduce((s, b) => s + b.count, 0);

  return (
    <section id="reviews" className="scroll-mt-56 border-t border-ink-100 pt-8">
      <h2 className="text-xl font-extrabold tracking-tight text-ink-900 sm:text-2xl">Customer reviews</h2>
      <div className="mt-5 grid gap-6 lg:grid-cols-[300px_1fr]">
        <div>
          <div className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
            <div className="flex items-end gap-2">
              <span className="text-4xl font-black leading-none text-ink-900">{reviewCount > 0 ? ratingAvg.toFixed(1) : "—"}</span>
              <span className="pb-0.5 text-sm text-ink-500">out of 5</span>
            </div>
            <Stars rating={ratingAvg} size={18} className="mt-2" />
            <p className="mt-1 text-xs text-ink-500">Based on {reviewCount} verified rating{reviewCount === 1 ? "" : "s"}</p>
            <div className="mt-4 space-y-1.5">
              {breakdown.map((b) => {
                const pct = total > 0 ? Math.round((b.count / total) * 100) : 0;
                return (
                  <div key={b.star} className="flex items-center gap-2 text-xs text-ink-600">
                    <span className="w-7 font-semibold">{b.star}★</span>
                    <span className="h-2 flex-1 overflow-hidden rounded-full bg-ink-100">
                      <span className="block h-full rounded-full bg-sun-500" style={{ width: `${pct}%` }} />
                    </span>
                    <span className="w-6 text-right tabular-nums text-ink-400">{b.count}</span>
                  </div>
                );
              })}
            </div>
          </div>
          <div className="mt-4">
            <ReviewForm productId={productId} slug={slug} isLoggedIn={isLoggedIn} />
          </div>
        </div>

        <div>
          {reviews.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-ink-200 bg-ink-50/40 p-8 text-center text-sm text-ink-500">
              No reviews yet. Be the first to review this product after purchase.
            </div>
          ) : (
            <ul className="space-y-4">
              {reviews.map((r) => (
                <li key={r.id} className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div className="flex items-center gap-2.5">
                      <span className="grid h-9 w-9 place-items-center rounded-full bg-brand-50 text-sm font-extrabold text-brand-700">
                        {r.name.slice(0, 1).toUpperCase()}
                      </span>
                      <div>
                        <p className="text-sm font-bold text-ink-900">
                          {r.name}
                          {r.verifiedPurchase && (
                            <span className="ml-2 inline-flex items-center gap-1 rounded-full bg-emerald-50 px-2 py-0.5 text-[10px] font-bold text-emerald-700">
                              <BadgeCheck className="h-3 w-3" /> Verified purchase
                            </span>
                          )}
                        </p>
                        <p className="text-[11px] text-ink-400">{formatDate(r.createdAt)}</p>
                      </div>
                    </div>
                    <Stars rating={r.rating} size={14} />
                  </div>
                  {r.title && <h3 className="mt-3 text-sm font-extrabold text-ink-900">{r.title}</h3>}
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink-600">{r.body}</p>
                  {r.adminResponse && (
                    <div className="mt-3 rounded-xl bg-ink-50 px-4 py-3 text-sm text-ink-700">
                      <p className="mb-0.5 text-[11px] font-bold uppercase tracking-wider text-ink-400">Response from CHAP</p>
                      {r.adminResponse}
                    </div>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

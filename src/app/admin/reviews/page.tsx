import Link from "next/link";
import type { ReviewStatus } from "@prisma/client";
import { BadgeCheck, MessageSquare, Star } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, cn } from "@/lib/utils";
import { reviewStatusLabel, reviewStatusTone } from "@/lib/status";
import { moderateReviewAction, respondReviewAction } from "@/app/actions/admin-marketing";
import { PageHeader, EmptyState, Stars } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { SchemaForm } from "@/components/ui/SchemaForm";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Reviews" };

const TABS: { value: string; label: string }[] = [
  { value: "", label: "All" },
  { value: "PENDING", label: "Pending moderation" },
  { value: "APPROVED", label: "Published" },
  { value: "REJECTED", label: "Rejected" },
];

type Props = { searchParams: Promise<{ status?: string }> };

export default async function AdminReviewsPage({ searchParams }: Props) {
  await requireRole(STAFF_ROLES, "/admin/reviews");
  const sp = await searchParams;
  const status = TABS.find((t) => t.value === sp.status)?.value ?? "";
  const validStatus = status && ["PENDING", "APPROVED", "REJECTED"].includes(status) ? (status as ReviewStatus) : undefined;

  const [reviews, counts] = await Promise.all([
    db.review.findMany({
      where: validStatus ? { status: validStatus } : {},
      orderBy: [{ createdAt: "desc" }],
      take: 60,
      include: { product: { select: { id: true, name: true, slug: true, ratingAvg: true, ratingCount: true } }, user: { select: { name: true, email: true } } },
    }),
    db.review.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const total = counts.reduce((s, c) => s + c._count._all, 0);
  const countFor = (s: string) => (s ? (counts.find((c) => c.status === s)?._count._all ?? 0) : total);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Product reviews"
        description="Moderate customer reviews before they appear on product pages. Approved ratings update the product's average rating automatically."
      />

      <div className="flex flex-wrap items-center gap-1.5">
        {TABS.map((t) => (
          <Link
            key={t.value || "all"}
            href={t.value ? `/admin/reviews?status=${t.value}` : "/admin/reviews"}
            className={cn("rounded-full px-3 py-1.5 text-xs font-bold transition", status === t.value ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}
          >
            {t.label} <span className={status === t.value ? "text-white/70" : "text-ink-400"}>{countFor(t.value)}</span>
          </Link>
        ))}
        <span className="ml-auto text-[11px] text-ink-400">Auto-approval is controlled in Settings</span>
      </div>

      {reviews.length === 0 ? (
        <EmptyState icon={<Star className="h-5 w-5" />} title="No reviews in this view" description="Customer reviews submitted on product pages will appear here for moderation." />
      ) : (
        <div className="space-y-4">
          {reviews.map((r) => (
            <article key={r.id} className="card p-5">
              <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <Stars rating={r.rating} size={15} />
                    <Badge tone={reviewStatusTone[r.status]}>{reviewStatusLabel[r.status]}</Badge>
                    {r.verifiedPurchase && (
                      <Badge tone="success">
                        <BadgeCheck className="h-3 w-3" /> Verified purchase
                      </Badge>
                    )}
                    <span className="text-[11px] text-ink-400">{formatDate(r.createdAt, true)}</span>
                  </div>
                  {r.title && <h2 className="mt-1.5 text-base font-extrabold text-ink-900">{r.title}</h2>}
                  <p className="mt-1 whitespace-pre-line text-sm leading-relaxed text-ink-700">{r.body}</p>
                  <p className="mt-2 text-xs text-ink-500">
                    By <strong className="text-ink-800">{r.name}</strong>
                    {r.user ? ` (${r.user.email})` : " · guest"}
                    {" · "}on{" "}
                    <Link href={`/product/${r.product.slug}`} target="_blank" className="font-bold text-brand-600 hover:underline">
                      {r.product.name}
                    </Link>{" "}
                    <span className="text-ink-400">
                      (rating {r.product.ratingAvg.toFixed(1)} from {r.product.ratingCount})
                    </span>
                  </p>
                </div>

                <div className="flex shrink-0 flex-col gap-2 lg:w-[300px]">
                  <div className="flex flex-wrap gap-1.5 lg:justify-end">
                    {r.status !== "APPROVED" && (
                      <ActionButton action={moderateReviewAction} payload={{ reviewId: r.id, action: "APPROVE" }} label="Approve & publish" variant="primary" size="xs" />
                    )}
                    {r.status !== "REJECTED" && (
                      <ActionButton action={moderateReviewAction} payload={{ reviewId: r.id, action: "REJECT" }} label="Reject" variant="outline" size="xs" />
                    )}
                    <ActionButton action={moderateReviewAction} payload={{ reviewId: r.id, action: "DELETE" }} label="Delete" variant="ghost" size="xs" confirm="Permanently delete this review?" />
                  </div>
                  <details className="rounded-xl border border-ink-100 bg-ink-50/50 p-3">
                    <summary className="flex cursor-pointer items-center gap-1.5 text-xs font-bold text-ink-700">
                      <MessageSquare className="h-3.5 w-3.5" /> {r.adminResponse ? "Edit CHAP response" : "Respond as CHAP"}
                    </summary>
                    <div className="mt-3">
                      <SchemaForm
                        action={respondReviewAction}
                        columns={1}
                        size="sm"
                        fields={[
                          { name: "reviewId", type: "hidden", defaultValue: r.id },
                          { name: "response", label: "Public response", type: "textarea", defaultValue: r.adminResponse ?? "", rows: 3, placeholder: "Thank you for your feedback…" },
                        ]}
                        submitLabel="Save response"
                        pendingText="Saving…"
                      />
                    </div>
                  </details>
                </div>
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}

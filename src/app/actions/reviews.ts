"use server";

import { headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getClientIp, getSessionUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { getSettings } from "@/lib/settings";
import { invalidateTtl } from "@/lib/ttl-cache";

export type ReviewState = { ok: boolean; message: string } | null;

export async function submitReviewAction(_prev: ReviewState, formData: FormData): Promise<ReviewState> {
  const user = await getSessionUser();
  if (!user) return { ok: false, message: "Please sign in to write a review" };

  const ip = getClientIp(await headers());
  const limit = rateLimit(`review:${user.id}:${ip}`, 5, 60 * 60_000);
  if (!limit.ok) return { ok: false, message: "You're reviewing too quickly. Please try again later." };

  const productId = String(formData.get("productId") ?? "");
  const rating = Number(formData.get("rating") ?? 0);
  const title = String(formData.get("title") ?? "").trim();
  const body = String(formData.get("body") ?? "").trim();

  if (!Number.isInteger(rating) || rating < 1 || rating > 5) return { ok: false, message: "Please select a star rating" };
  if (title.length < 3 || title.length > 90) return { ok: false, message: "Title must be between 3 and 90 characters" };
  if (body.length < 10) return { ok: false, message: "Review must be at least 10 characters" };
  if (body.length > 2000) return { ok: false, message: "Review is too long (max 2000 characters)" };

  const product = await db.product.findFirst({ where: { id: productId, status: "ACTIVE" }, select: { id: true, slug: true } });
  if (!product) return { ok: false, message: "Product not found" };

  const recent = await db.review.findFirst({
    where: { productId, userId: user.id, createdAt: { gte: new Date(Date.now() - 90 * 24 * 60 * 60 * 1000) } },
  });
  if (recent) return { ok: false, message: "You have already reviewed this product recently" };

  const purchased = await db.orderItem.findFirst({
    where: { productId, order: { userId: user.id, status: "DELIVERED" } },
    select: { id: true },
  });

  const settings = await getSettings();
  const status = settings.autoApproveReviews ? "APPROVED" : "PENDING";

  await db.review.create({
    data: {
      productId,
      userId: user.id,
      name: user.name,
      rating,
      title,
      body,
      verifiedPurchase: !!purchased,
      status,
    },
  });

  if (status === "APPROVED") {
    const agg = await db.review.aggregate({ where: { productId, status: "APPROVED" }, _avg: { rating: true }, _count: { _all: true } });
    await db.product.update({
      where: { id: productId },
      data: { ratingAvg: Math.round((agg._avg.rating ?? 0) * 10) / 10, ratingCount: agg._count._all },
    });
  }

  revalidatePath(`/product/${product.slug}`);
  invalidateTtl("catalog:");
  return {
    ok: true,
    message:
      status === "APPROVED"
        ? "Thank you! Your review is now live."
        : "Thank you! Your review has been submitted and will appear once moderated.",
  };
}

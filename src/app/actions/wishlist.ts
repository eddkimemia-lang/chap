"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getSessionUser } from "@/lib/auth";

export async function toggleWishlistAction(productId: string): Promise<{ ok: boolean; message: string; inWishlist?: boolean; requiresAuth?: boolean }> {
  const user = await getSessionUser();
  if (!user) return { ok: false, message: "Sign in to save products to your wishlist", requiresAuth: true };
  const existing = await db.wishlistItem.findUnique({ where: { userId_productId: { userId: user.id, productId } } });
  if (existing) {
    await db.wishlistItem.delete({ where: { id: existing.id } });
    await db.product.update({ where: { id: productId }, data: { wishlistCount: { decrement: 1 } } }).catch(() => undefined);
    revalidatePath("/account/wishlist");
    revalidatePath("/", "layout");
    return { ok: true, message: "Removed from wishlist", inWishlist: false };
  }
  const product = await db.product.findFirst({ where: { id: productId, status: "ACTIVE" }, select: { id: true } });
  if (!product) return { ok: false, message: "Product not available" };
  await db.wishlistItem.create({ data: { userId: user.id, productId } });
  await db.product.update({ where: { id: productId }, data: { wishlistCount: { increment: 1 } } }).catch(() => undefined);
  revalidatePath("/account/wishlist");
  revalidatePath("/", "layout");
  return { ok: true, message: "Saved to wishlist", inWishlist: true };
}

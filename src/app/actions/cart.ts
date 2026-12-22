"use server";

import { revalidatePath } from "next/cache";
import {
  addItemToCart,
  addItemsToCart,
  applyCouponToCart,
  removeCartItem,
  removeCouponFromCart,
  updateCartItemQuantity,
  type CartMutationResult,
} from "@/modules/cart/service";

function revalidateCart() {
  revalidatePath("/", "layout");
}

export async function addToCartAction(productId: string, variantId: string | null, quantity = 1): Promise<CartMutationResult> {
  const res = await addItemToCart(productId, variantId, quantity);
  if (res.ok) revalidateCart();
  return res;
}

export async function addItemsToCartAction(items: { productId: string; quantity?: number }[]): Promise<CartMutationResult> {
  if (!Array.isArray(items) || items.length === 0) return { ok: false, message: "No items to add" };
  const clean = items
    .slice(0, 20)
    .map((item) => ({
      productId: String(item?.productId ?? ""),
      quantity: Math.max(1, Math.min(10, Math.floor(Number(item?.quantity ?? 1) || 1))),
    }))
    .filter((item) => item.productId.length > 0);
  if (clean.length === 0) return { ok: false, message: "No items to add" };
  const res = await addItemsToCart(clean);
  if (res.ok) revalidateCart();
  return res;
}

export async function updateCartItemAction(itemId: string, quantity: number): Promise<CartMutationResult> {
  const res = await updateCartItemQuantity(itemId, quantity);
  revalidateCart();
  return res;
}

export async function removeCartItemAction(itemId: string): Promise<CartMutationResult> {
  const res = await removeCartItem(itemId);
  revalidateCart();
  return res;
}

export async function applyCouponAction(_prev: CartMutationResult | null, formData: FormData): Promise<CartMutationResult> {
  const code = String(formData.get("code") ?? "");
  const res = await applyCouponToCart(code);
  revalidateCart();
  return res;
}

export async function removeCouponAction(): Promise<CartMutationResult> {
  const res = await removeCouponFromCart();
  revalidateCart();
  return res;
}

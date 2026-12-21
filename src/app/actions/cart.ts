"use server";

import { revalidatePath } from "next/cache";
import {
  addItemToCart,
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
  revalidateCart();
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

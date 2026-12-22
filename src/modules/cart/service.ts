import "server-only";
import { cache } from "react";
import { randomBytes } from "node:crypto";
import { cookies } from "next/headers";
import { after } from "next/server";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { CART_COOKIE, getSessionUser } from "@/lib/auth";
import { getActiveDealMap } from "@/modules/catalog/queries";
import { isLipaEligibleCategory } from "@/modules/installments/eligibility";
import { validateCouponForCart } from "@/modules/marketing/service";

const cartInclude = {
  items: {
    orderBy: { createdAt: "asc" as const },
    include: {
      product: {
        include: {
          images: { orderBy: { sortOrder: "asc" as const }, take: 1, select: { url: true, alt: true } },
          supplier: { select: { businessName: true } },
          category: { select: { id: true, name: true, slug: true, parent: { select: { slug: true } } } },
        },
      },
      variant: true,
    },
  },
} satisfies Prisma.CartInclude;

type CartWithItems = Prisma.CartGetPayload<{ include: typeof cartInclude }>;

export type CartLine = {
  itemId: string;
  productId: string;
  variantId: string | null;
  name: string;
  slug: string;
  image: string;
  variantName: string | null;
  unitPriceCents: number;
  compareAtCents: number | null;
  quantity: number;
  lineTotalCents: number;
  stock: number;
  categoryId: string;
  categoryName: string | null;
  /** Lipa Mdogo Mdogo is only offered on electronics categories. */
  lipaEligible: boolean;
  weightGrams: number;
  fulfilmentType: "OWNED" | "SUPPLIER";
  supplierName: string | null;
};

export type CartSummary = {
  cartId: string | null;
  items: CartLine[];
  count: number;
  subtotalCents: number;
  savingsCents: number;
  couponCode: string | null;
  couponDiscountCents: number;
  freeShipping: boolean;
  couponMessage: string | null;
};

export const EMPTY_CART: CartSummary = {
  cartId: null,
  items: [],
  count: 0,
  subtotalCents: 0,
  savingsCents: 0,
  couponCode: null,
  couponDiscountCents: 0,
  freeShipping: false,
  couponMessage: null,
};

export type CartMutationResult = { ok: boolean; message: string };

function cookieOptions() {
  return {
    httpOnly: true,
    sameSite: "lax" as const,
    secure: process.env.NODE_ENV === "production",
    path: "/",
    maxAge: 60 * 60 * 24 * 60,
  };
}

// ─── Read side ───────────────────────────────────────────────────────────────

async function loadCartByToken(token: string | undefined): Promise<CartWithItems | null> {
  if (!token) return null;
  const cart = await db.cart.findUnique({ where: { token }, include: cartInclude, relationLoadStrategy: "join" });
  if (!cart || cart.status !== "ACTIVE") return null;
  return cart;
}

async function buildSummary(cart: CartWithItems | null, ctx: { userId: string | null; email: string | null }): Promise<CartSummary> {
  if (!cart) return EMPTY_CART;
  const deals = await getActiveDealMap();
  const items: CartLine[] = [];

  for (const item of cart.items) {
    const p = item.product;
    if (p.status !== "ACTIVE") continue;
    const v = item.variant;
    if (v && !v.active) continue;
    const deal = deals.get(p.id);
    const dealActive = !!deal && deal.dealPriceCents < p.priceCents;
    const unitPriceCents = v?.priceCents ?? (dealActive && deal ? deal.dealPriceCents : p.priceCents);
    const compareAtCents = v
      ? v.compareAtCents && v.compareAtCents > unitPriceCents
        ? v.compareAtCents
        : null
      : dealActive
        ? Math.max(p.compareAtCents ?? 0, p.priceCents)
        : p.compareAtCents && p.compareAtCents > unitPriceCents
          ? p.compareAtCents
          : null;
    items.push({
      itemId: item.id,
      productId: p.id,
      variantId: v?.id ?? null,
      name: p.name,
      slug: p.slug,
      image: p.images[0]?.url ?? "/products/placeholder.svg",
      variantName: v?.name ?? null,
      unitPriceCents,
      compareAtCents,
      quantity: item.quantity,
      lineTotalCents: unitPriceCents * item.quantity,
      stock: v ? v.stock : p.stock,
      categoryId: p.category.id,
      categoryName: p.category.name,
      lipaEligible: isLipaEligibleCategory(p.category),
      weightGrams: p.weightGrams,
      fulfilmentType: p.source === "SUPPLIER" && p.supplierId ? "SUPPLIER" : "OWNED",
      supplierName: p.source === "SUPPLIER" ? p.supplier?.businessName ?? null : null,
    });
  }

  const subtotalCents = items.reduce((s, i) => s + i.lineTotalCents, 0);
  const savingsCents = items.reduce((s, i) => s + (i.compareAtCents ? (i.compareAtCents - i.unitPriceCents) * i.quantity : 0), 0);

  let couponCode: string | null = null;
  let couponDiscountCents = 0;
  let freeShipping = false;
  let couponMessage: string | null = null;

  if (cart.couponCode && items.length > 0) {
    const validation = await validateCouponForCart(
      cart.couponCode,
      items.map((i) => ({ categoryId: i.categoryId, lineTotalCents: i.lineTotalCents })),
      subtotalCents,
      ctx,
    );
    if (validation.ok) {
      couponCode = cart.couponCode;
      couponDiscountCents = validation.discountCents;
      freeShipping = validation.freeShipping;
    } else {
      couponMessage = validation.reason ?? "Coupon is no longer valid";
    }
  }

  return {
    cartId: cart.id,
    items,
    count: items.reduce((s, i) => s + i.quantity, 0),
    subtotalCents,
    savingsCents,
    couponCode,
    couponDiscountCents,
    freeShipping,
    couponMessage,
  };
}

/** Read-only cart summary for pages/layouts. */
export async function getCartSummary(): Promise<CartSummary> {
  const store = await cookies();
  const cart = await loadCartByToken(store.get(CART_COOKIE)?.value);
  if (!cart) return EMPTY_CART;
  const user = await getSessionUser();
  return buildSummary(cart, { userId: user?.id ?? null, email: user?.email ?? null });
}

/** Request-level cached so the header, layout bottom nav and pages share one count query. */
export const getCartCount = cache(async (): Promise<number> => {
  const store = await cookies();
  const token = store.get(CART_COOKIE)?.value;
  if (!token) return 0;
  const cart = await db.cart.findUnique({
    where: { token },
    select: { id: true, status: true, items: { select: { quantity: true } } },
    relationLoadStrategy: "join",
  });
  if (!cart || cart.status !== "ACTIVE") return 0;
  return cart.items.reduce((s, i) => s + i.quantity, 0);
});

// ─── Write side (server actions) ─────────────────────────────────────────────

async function getOrCreateCart(): Promise<{ id: string; token: string }> {
  const store = await cookies();
  const token = store.get(CART_COOKIE)?.value;
  if (token) {
    const existing = await db.cart.findFirst({ where: { token, status: "ACTIVE" }, select: { id: true, token: true } });
    if (existing) {
      const user = await getSessionUser();
      if (user) {
        await db.cart.updateMany({ where: { id: existing.id, userId: null }, data: { userId: user.id } });
      }
      return existing;
    }
  }
  const user = await getSessionUser();
  const newToken = randomBytes(24).toString("hex");
  const cart = await db.cart.create({ data: { token: newToken, userId: user?.id ?? null }, select: { id: true, token: true } });
  store.set(CART_COOKIE, cart.token, cookieOptions());
  return cart;
}

async function getTokenCart(): Promise<{ id: string; token: string } | null> {
  const store = await cookies();
  const token = store.get(CART_COOKIE)?.value;
  if (!token) return null;
  return db.cart.findFirst({ where: { token, status: "ACTIVE" }, select: { id: true, token: true } });
}

export async function addItemToCart(productId: string, variantId: string | null, quantity: number): Promise<CartMutationResult> {
  const qty = Math.max(1, Math.min(10, Math.floor(quantity || 1)));
  const store = await cookies();
  const token = store.get(CART_COOKIE)?.value;

  // Product validation and cart lookup are independent — fetch them in one round trip.
  const [product, existingCart] = await Promise.all([
    db.product.findUnique({
      where: { id: productId },
      select: {
        id: true,
        status: true,
        stock: true,
        priceCents: true,
        variants: { where: { active: true }, select: { id: true, stock: true, priceCents: true } },
      },
    }),
    token
      ? db.cart.findFirst({ where: { token, status: "ACTIVE" }, select: { id: true, token: true, userId: true } })
      : Promise.resolve(null),
  ]);
  if (!product || product.status !== "ACTIVE") return { ok: false, message: "This product is not available" };

  let variant: { id: string; stock: number; priceCents: number | null } | null = null;
  if (variantId) {
    variant = product.variants.find((v) => v.id === variantId) ?? null;
    if (!variant) return { ok: false, message: "Please choose a valid option" };
  } else if (product.variants.length > 0) {
    return { ok: false, message: "Please select a variant option first" };
  }

  const stock = variant ? variant.stock : product.stock;
  if (stock <= 0) return { ok: false, message: "Sorry, this item is out of stock" };

  let cart = existingCart;
  if (!cart) {
    const user = await getSessionUser();
    const newToken = randomBytes(24).toString("hex");
    cart = await db.cart.create({
      data: { token: newToken, userId: user?.id ?? null },
      select: { id: true, token: true, userId: true },
    });
    store.set(CART_COOKIE, cart.token, cookieOptions());
  } else if (!cart.userId) {
    const user = await getSessionUser();
    if (user) await db.cart.updateMany({ where: { id: cart.id, userId: null }, data: { userId: user.id } });
  }
  const cartId = cart.id;
  const cartUserId = cart.userId ?? null;

  const existing = await db.cartItem.findFirst({
    where: { cartId, productId, variantId: variant?.id ?? null },
    select: { id: true, quantity: true },
  });
  const unitPriceCents = variant?.priceCents ?? product.priceCents;

  if (existing) {
    const nextQty = Math.min(stock, existing.quantity + qty);
    await db.cartItem.update({ where: { id: existing.id }, data: { quantity: nextQty, unitPriceCents } });
    return { ok: true, message: nextQty < existing.quantity + qty ? `Only ${stock} available — cart updated` : "Cart updated" };
  }
  await db.cartItem.create({
    data: { cartId, productId, variantId: variant?.id ?? null, quantity: Math.min(qty, stock), unitPriceCents },
  });

  // Analytics is non-critical: write it after the action response so the button feels instant.
  const sessionKey = store.get("chap_vid")?.value ?? null;
  after(async () => {
    try {
      await db.analyticsEvent.create({
        data: {
          type: "add_to_cart",
          productId,
          userId: cartUserId,
          sessionKey,
          meta: { quantity: qty, variantId: variant?.id ?? null },
        },
      });
    } catch {
      /* non-critical */
    }
  });
  return { ok: true, message: "Added to cart" };
}

/**
 * Add several (variant-less) products in a single server action round trip.
 * Used by bundles and "Frequently bought together" so multi-item adds are fast.
 */
export async function addItemsToCart(items: { productId: string; quantity: number }[]): Promise<CartMutationResult> {
  const qtyByProduct = new Map<string, number>();
  for (const item of items ?? []) {
    if (!item?.productId) continue;
    const qty = Math.max(1, Math.min(10, Math.floor(Number(item.quantity) || 1)));
    qtyByProduct.set(item.productId, Math.min(10, (qtyByProduct.get(item.productId) ?? 0) + qty));
  }
  if (qtyByProduct.size === 0) return { ok: false, message: "No items to add" };
  const productIds = [...qtyByProduct.keys()];
  const store = await cookies();
  const token = store.get(CART_COOKIE)?.value;

  const [products, existingCart] = await Promise.all([
    db.product.findMany({
      where: { id: { in: productIds }, status: "ACTIVE" },
      select: {
        id: true,
        stock: true,
        priceCents: true,
        variants: { where: { active: true }, select: { id: true } },
      },
    }),
    token
      ? db.cart.findFirst({ where: { token, status: "ACTIVE" }, select: { id: true, token: true, userId: true } })
      : Promise.resolve(null),
  ]);
  const byId = new Map(products.map((p) => [p.id, p]));
  const valid: { productId: string; quantity: number; priceCents: number; stock: number }[] = [];
  let skipped = 0;
  let reason = "";
  for (const [productId, quantity] of qtyByProduct) {
    const product = byId.get(productId);
    if (!product) {
      skipped++;
      reason ||= "Some items are unavailable";
      continue;
    }
    if (product.variants.length > 0) {
      skipped++;
      reason ||= "Some items need an option selected";
      continue;
    }
    if (product.stock <= 0) {
      skipped++;
      continue;
    }
    valid.push({ productId, quantity: Math.min(quantity, product.stock), priceCents: product.priceCents, stock: product.stock });
  }
  if (valid.length === 0) return { ok: false, message: reason || "Sorry, these items are out of stock" };

  let cart = existingCart;
  if (!cart) {
    const user = await getSessionUser();
    const newToken = randomBytes(24).toString("hex");
    cart = await db.cart.create({
      data: { token: newToken, userId: user?.id ?? null },
      select: { id: true, token: true, userId: true },
    });
    store.set(CART_COOKIE, cart.token, cookieOptions());
  } else if (!cart.userId) {
    const user = await getSessionUser();
    if (user) await db.cart.updateMany({ where: { id: cart.id, userId: null }, data: { userId: user.id } });
  }
  const cartId = cart.id;
  const cartUserId = cart.userId ?? null;

  const existingItems = await db.cartItem.findMany({
    where: { cartId, variantId: null, productId: { in: valid.map((v) => v.productId) } },
    select: { id: true, productId: true, quantity: true },
  });
  const existingByProduct = new Map(existingItems.map((item) => [item.productId, item]));
  const ops: Prisma.PrismaPromise<unknown>[] = [];
  let adjusted = false;
  for (const item of valid) {
    const existingItem = existingByProduct.get(item.productId);
    if (existingItem) {
      const wanted = existingItem.quantity + item.quantity;
      const nextQty = Math.min(item.stock, wanted);
      if (nextQty < wanted) adjusted = true;
      ops.push(db.cartItem.update({ where: { id: existingItem.id }, data: { quantity: nextQty, unitPriceCents: item.priceCents } }));
    } else {
      ops.push(
        db.cartItem.create({
          data: { cartId, productId: item.productId, variantId: null, quantity: item.quantity, unitPriceCents: item.priceCents },
        }),
      );
    }
  }
  if (ops.length) await db.$transaction(ops);

  const sessionKey = store.get("chap_vid")?.value ?? null;
  after(async () => {
    try {
      await db.analyticsEvent.createMany({
        data: valid.map((item) => ({
          type: "add_to_cart",
          productId: item.productId,
          userId: cartUserId,
          sessionKey,
          meta: { quantity: item.quantity, variantId: null },
        })),
      });
    } catch {
      /* non-critical */
    }
  });

  if (skipped > 0) {
    return { ok: true, message: `${valid.length} of ${qtyByProduct.size} items added to cart${reason ? ` — ${reason}` : ""}` };
  }
  return {
    ok: true,
    message: `${valid.length} item${valid.length === 1 ? "" : "s"} added to cart${adjusted ? " — quantities adjusted to available stock" : ""}`,
  };
}

export async function updateCartItemQuantity(itemId: string, quantity: number): Promise<CartMutationResult> {
  const cart = await getTokenCart();
  if (!cart) return { ok: false, message: "Cart not found" };
  const item = await db.cartItem.findFirst({
    where: { id: itemId, cartId: cart.id },
    include: { product: { select: { stock: true } }, variant: { select: { stock: true } } },
  });
  if (!item) return { ok: false, message: "Item not found in your cart" };
  const qty = Math.floor(quantity);
  if (qty <= 0) {
    await db.cartItem.delete({ where: { id: item.id } });
    return { ok: true, message: "Item removed" };
  }
  const stock = item.variant ? item.variant.stock : item.product.stock;
  const next = Math.min(Math.max(1, qty), Math.max(1, stock), 10);
  await db.cartItem.update({ where: { id: item.id }, data: { quantity: next } });
  return { ok: true, message: next < qty ? `Only ${stock} available` : "Cart updated" };
}

export async function removeCartItem(itemId: string): Promise<CartMutationResult> {
  const cart = await getTokenCart();
  if (!cart) return { ok: false, message: "Cart not found" };
  await db.cartItem.deleteMany({ where: { id: itemId, cartId: cart.id } });
  return { ok: true, message: "Item removed" };
}

export async function applyCouponToCart(code: string): Promise<CartMutationResult> {
  const cart = await getOrCreateCart();
  const full = await db.cart.findUnique({ where: { id: cart.id }, include: cartInclude });
  if (!full) return { ok: false, message: "Cart not found" };
  const user = await getSessionUser();
  const deals = await getActiveDealMap();
  const lines = full.items
    .filter((i) => i.product.status === "ACTIVE")
    .map((i) => {
      const deal = deals.get(i.productId);
      const unit = i.variant?.priceCents ?? (deal && deal.dealPriceCents < i.product.priceCents ? deal.dealPriceCents : i.product.priceCents);
      return { categoryId: i.product.categoryId, lineTotalCents: unit * i.quantity };
    });
  const subtotal = lines.reduce((s, l) => s + l.lineTotalCents, 0);
  const result = await validateCouponForCart(code, lines, subtotal, { userId: user?.id ?? null, email: user?.email ?? null });
  if (!result.ok) return { ok: false, message: result.reason ?? "Coupon not valid" };
  await db.cart.update({ where: { id: cart.id }, data: { couponCode: result.coupon!.code } });
  return { ok: true, message: `Coupon ${result.coupon!.code} applied` };
}

export async function removeCouponFromCart(): Promise<CartMutationResult> {
  const cart = await getTokenCart();
  if (!cart) return { ok: false, message: "Cart not found" };
  await db.cart.update({ where: { id: cart.id }, data: { couponCode: null } });
  return { ok: true, message: "Coupon removed" };
}

/**
 * Called right after login/registration: attaches the guest cart to the user
 * and merges it with any existing server-side cart for that user.
 */
export async function mergeCartsOnLogin(userId: string): Promise<void> {
  const store = await cookies();
  const token = store.get(CART_COOKIE)?.value;
  const guestCart = token ? await db.cart.findFirst({ where: { token, status: "ACTIVE" }, include: { items: true } }) : null;
  const userCart = await db.cart.findFirst({
    where: { userId, status: "ACTIVE", ...(guestCart ? { id: { not: guestCart.id } } : {}) },
    include: { items: true },
    orderBy: { updatedAt: "desc" },
  });

  if (guestCart && !userCart) {
    await db.cart.update({ where: { id: guestCart.id }, data: { userId } });
    return;
  }
  if (guestCart && userCart) {
    for (const item of guestCart.items) {
      const existing = userCart.items.find((i) => i.productId === item.productId && (i.variantId ?? null) === (item.variantId ?? null));
      if (existing) {
        await db.cartItem.update({ where: { id: existing.id }, data: { quantity: Math.min(10, existing.quantity + item.quantity) } });
      } else {
        await db.cartItem.create({
          data: { cartId: userCart.id, productId: item.productId, variantId: item.variantId, quantity: item.quantity, unitPriceCents: item.unitPriceCents },
        });
      }
    }
    if (userCart.couponCode == null && guestCart.couponCode) {
      await db.cart.update({ where: { id: userCart.id }, data: { couponCode: guestCart.couponCode } });
    }
    await db.cart.delete({ where: { id: guestCart.id } });
    store.set(CART_COOKIE, userCart.token, cookieOptions());
    return;
  }
  if (!guestCart && userCart) {
    // Signed in on a new device — restore the customer's saved cart
    store.set(CART_COOKIE, userCart.token, cookieOptions());
  }
}

export function clearCartCookie(): void {
  // Only callable from a Server Action / Route Handler
  cookies().then((store) => store.delete(CART_COOKIE)).catch(() => undefined);
}

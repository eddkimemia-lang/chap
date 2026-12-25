import Link from "next/link";
import { Heart } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { cardSelect, getActiveDealMap, toCard, type ProductCard as ProductCardData } from "@/modules/catalog/queries";
import { ProductCard } from "@/components/shop/ProductCard";
import { WishlistRemoveButton } from "@/components/account/AccountForms";
import { buttonClasses } from "@/components/ui/Button";

export default async function AccountWishlistPage() {
  const user = await requireUser("/account/wishlist");
  const [items, deals] = await Promise.all([
    db.wishlistItem.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      select: { id: true, product: { select: cardSelect } },
    }),
    getActiveDealMap(),
  ]);

  const active: ProductCardData[] = items.filter((i) => i.product.status === "ACTIVE").map((i) => toCard(i.product, deals));
  const unavailableCount = items.length - active.length;

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-ink-900">My wishlist</h1>
          <p className="mt-1 text-sm text-ink-500">
            {active.length} saved product{active.length === 1 ? "" : "s"}
            {unavailableCount > 0 ? ` · ${unavailableCount} no longer available` : ""}
          </p>
        </div>
        <Link href="/products" className={buttonClasses("outline", "sm")}>
          Browse products
        </Link>
      </div>

      {active.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-ink-200 bg-white p-10 text-center">
          <Heart className="mx-auto h-9 w-9 text-ink-300" />
          <h2 className="mt-3 text-base font-extrabold text-ink-900">Your wishlist is empty</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-ink-500">Tap the heart on any product to save it here and come back to it later.</p>
          <Link href="/deals" className={buttonClasses("primary", "md", "mt-5")}>
            Discover Super Deals
          </Link>
        </div>
      ) : (
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
          {active.map((p) => (
            <div key={p.id} className="relative">
              <ProductCard product={p} />
              <div className="absolute right-2.5 top-2.5 z-10">
                <WishlistRemoveButton productId={p.id} />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

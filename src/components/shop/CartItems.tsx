"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2, Minus, Plus, ShoppingBag, Trash2, TriangleAlert } from "lucide-react";
import { removeCartItemAction, updateCartItemAction } from "@/app/actions/cart";
import type { CartLine } from "@/modules/cart/service";
import { formatKES } from "@/lib/money";
import { cn } from "@/lib/utils";

export function CartItems({ items }: { items: CartLine[] }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [busyId, setBusyId] = useState<string | null>(null);
  const [error, setError] = useState<string | null>(null);

  const run = (id: string, fn: () => Promise<{ ok: boolean; message: string }>) => {
    setError(null);
    setBusyId(id);
    startTransition(async () => {
      const res = await fn();
      if (!res.ok) setError(res.message);
      setBusyId(null);
      router.refresh();
    });
  };

  return (
    <div className="space-y-3">
      {error && <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700">{error}</p>}
      {items.map((item) => {
        const busy = pending && busyId === item.itemId;
        const maxQty = Math.max(1, Math.min(10, item.stock));
        const overStock = item.quantity > item.stock;
        const out = item.stock <= 0;
        return (
          <div
            key={item.itemId}
            className={cn(
              "flex gap-3 rounded-2xl border bg-white p-3 shadow-card sm:gap-4 sm:p-4",
              overStock || out ? "border-amber-300" : "border-ink-100",
            )}
          >
            <Link
              href={`/product/${item.slug}`}
              className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-ink-100 bg-ink-50 sm:h-28 sm:w-28"
            >
              {/* eslint-disable-next-line @next/next/no-img-element */}
              <img src={item.image} alt={item.name} className="h-full w-full object-cover" />
            </Link>

            <div className="flex min-w-0 flex-1 flex-col">
              <div className="flex items-start justify-between gap-2">
                <div className="min-w-0">
                  <Link
                    href={`/product/${item.slug}`}
                    className="line-clamp-2 text-sm font-bold leading-snug text-ink-900 hover:text-brand-600 sm:text-[15px]"
                  >
                    {item.name}
                  </Link>
                  {item.variantName && <p className="mt-0.5 text-xs text-ink-500">Option: {item.variantName}</p>}
                  <p className="mt-0.5 text-[11px] text-ink-400">
                    {item.supplierName ? `Sold by ${item.supplierName} · fulfilled via CHAP` : "Sold by CHAP"}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => run(item.itemId, () => removeCartItemAction(item.itemId))}
                  disabled={busy}
                  aria-label={`Remove ${item.name} from cart`}
                  className="grid h-8 w-8 shrink-0 place-items-center rounded-lg text-ink-400 transition hover:bg-red-50 hover:text-red-600 disabled:opacity-50"
                >
                  {busy ? <Loader2 className="h-4 w-4 animate-spin" /> : <Trash2 className="h-4 w-4" />}
                </button>
              </div>

              <div className="mt-auto flex flex-wrap items-end justify-between gap-2 pt-2">
                <div className="flex items-center gap-2">
                  <div className="flex h-9 items-center rounded-lg border border-ink-200 bg-white">
                    <button
                      type="button"
                      aria-label="Decrease quantity"
                      disabled={busy || item.quantity <= 1}
                      onClick={() => run(item.itemId, () => updateCartItemAction(item.itemId, item.quantity - 1))}
                      className="grid h-full w-9 place-items-center text-ink-600 hover:text-ink-900 disabled:opacity-30"
                    >
                      <Minus className="h-3.5 w-3.5" />
                    </button>
                    <span className="w-8 text-center text-sm font-extrabold tabular-nums">{item.quantity}</span>
                    <button
                      type="button"
                      aria-label="Increase quantity"
                      disabled={busy || item.quantity >= maxQty}
                      onClick={() => run(item.itemId, () => updateCartItemAction(item.itemId, item.quantity + 1))}
                      className="grid h-full w-9 place-items-center text-ink-600 hover:text-ink-900 disabled:opacity-30"
                    >
                      <Plus className="h-3.5 w-3.5" />
                    </button>
                  </div>
                  <div className="text-xs">
                    <p className="font-semibold text-ink-700">{formatKES(item.unitPriceCents)} each</p>
                    {item.compareAtCents && item.compareAtCents > item.unitPriceCents && (
                      <p className="text-ink-400 line-through">{formatKES(item.compareAtCents)}</p>
                    )}
                  </div>
                </div>
                <p className="text-base font-black text-ink-900">{formatKES(item.lineTotalCents)}</p>
              </div>

              {(out || overStock) && (
                <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs font-semibold text-amber-800">
                  <TriangleAlert className="h-3.5 w-3.5 shrink-0" />
                  {out ? "This item is out of stock — please remove it to continue." : `Only ${item.stock} left in stock. Reduce quantity to continue.`}
                </p>
              )}
            </div>
          </div>
        );
      })}

      {items.length === 0 && (
        <div className="rounded-2xl border border-dashed border-ink-200 p-10 text-center">
          <ShoppingBag className="mx-auto h-8 w-8 text-ink-300" />
          <p className="mt-2 text-sm font-semibold text-ink-600">Your cart is empty</p>
        </div>
      )}
    </div>
  );
}

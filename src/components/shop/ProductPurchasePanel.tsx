"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { ArrowRight, CalendarClock, Check, Heart, Loader2, Minus, Plus, ShieldCheck, ShoppingCart, Truck, Undo2, Zap } from "lucide-react";
import { addToCartAction } from "@/app/actions/cart";
import { toggleWishlistAction } from "@/app/actions/wishlist";
import { Countdown } from "./Countdown";
import { Price } from "@/components/ui/Misc";
import { buttonClasses } from "@/components/ui/Button";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { formatKES } from "@/lib/money";
import { cn } from "@/lib/utils";
import { whatsappUrl } from "@/lib/whatsapp";
import { quoteLipaPlan } from "@/modules/installments/plans";

export type PurchaseVariant = {
  id: string;
  name: string;
  options: { name: string; value: string }[];
  priceCents: number | null;
  compareAtCents: number | null;
  stock: number;
  imageUrl: string | null;
};

export function ProductPurchasePanel({
  productId,
  slug,
  name,
  productUrl,
  whatsappNumber,
  basePriceCents,
  baseCompareAtCents,
  dealPriceCents,
  dealEndsAt,
  stock,
  variants,
  isWishlisted,
  lipa,
}: {
  productId: string;
  slug: string;
  name: string;
  productUrl: string;
  whatsappNumber: string;
  basePriceCents: number;
  baseCompareAtCents: number | null;
  dealPriceCents: number | null;
  dealEndsAt: number | null;
  stock: number;
  variants: PurchaseVariant[];
  isWishlisted: boolean;
  lipa?: { enabled: boolean; eligible?: boolean; depositPct: number; interestPct: number; maxCents: number; minCents: number };
}) {
  const router = useRouter();
  const firstAvailable = variants.find((v) => v.stock > 0) ?? variants[0] ?? null;
  const [variantId, setVariantId] = useState<string | null>(firstAvailable?.id ?? null);
  const selected = variants.find((v) => v.id === variantId) ?? null;
  const [qty, setQty] = useState(1);
  const [pendingAction, setPendingAction] = useState<"add" | "buy" | null>(null);
  const [message, setMessage] = useState<{ ok: boolean; text: string } | null>(null);
  const [wish, setWish] = useState(isWishlisted);
  const [wishPending, startWish] = useTransition();

  const dealActive = dealPriceCents !== null && dealPriceCents < basePriceCents;
  const hasOwnVariantPrice = !!selected?.priceCents;
  const unitPrice = selected?.priceCents ?? (dealActive ? dealPriceCents! : basePriceCents);
  const compareAt = hasOwnVariantPrice
    ? selected?.compareAtCents && selected.compareAtCents > unitPrice
      ? selected.compareAtCents
      : null
    : dealActive
      ? Math.max(baseCompareAtCents ?? 0, basePriceCents)
      : baseCompareAtCents && baseCompareAtCents > unitPrice
        ? baseCompareAtCents
        : null;
  const currentStock = selected ? selected.stock : stock;
  const showDeal = dealActive && !hasOwnVariantPrice && dealEndsAt !== null;
  const maxQty = Math.max(1, Math.min(10, currentStock));
  const out = currentStock <= 0;
  const lipaQuote =
    lipa && lipa.enabled && lipa.eligible !== false && unitPrice >= lipa.minCents && (lipa.maxCents <= 0 || unitPrice <= lipa.maxCents)
      ? quoteLipaPlan(unitPrice, 8, lipa.depositPct, lipa.interestPct)
      : null;
  const selectedLabel = selected ? ` — ${selected.name}` : "";
  const waOrderHref = whatsappUrl(
    whatsappNumber,
    out
      ? `Hi CHAP! Is ${name}${selectedLabel} back in stock? Please let me know when I can order.`
      : `Hi CHAP! I'd like to order:\n\n• ${name}${selectedLabel}\n• Quantity: ${qty}\n• Total: ${formatKES(unitPrice * qty)}\n• Link: ${productUrl}\n\nPlease confirm availability, delivery and payment options.`,
  );

  const submit = async (buyNow: boolean) => {
    if (pendingAction) return;
    setMessage(null);
    if (variants.length > 0 && !variantId) {
      setMessage({ ok: false, text: "Please choose an option first" });
      return;
    }
    if (out) {
      setMessage({ ok: false, text: "This option is out of stock" });
      return;
    }
    setPendingAction(buyNow ? "buy" : "add");
    let res: Awaited<ReturnType<typeof addToCartAction>>;
    try {
      res = await addToCartAction(productId, variants.length > 0 ? variantId : null, qty);
    } catch {
      res = { ok: false, message: "Could not add to cart. Please try again." };
    }
    setPendingAction(null);
    if (res.ok) {
      if (buyNow) {
        setMessage({ ok: true, text: "Added — taking you to checkout…" });
        router.push("/checkout");
      } else {
        setMessage({ ok: true, text: res.message });
        router.refresh();
      }
    } else {
      setMessage({ ok: false, text: res.message });
    }
  };

  const onWish = () => {
    startWish(async () => {
      const res = await toggleWishlistAction(productId);
      if (res.requiresAuth) {
        router.push(`/login?next=/product/${slug}`);
        return;
      }
      if (res.ok) {
        setWish(!!res.inWishlist);
        setMessage({ ok: true, text: res.message });
      } else {
        setMessage({ ok: false, text: res.message });
      }
    });
  };

  return (
    <div>
      {/* Price */}
      <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card sm:p-5">
        <div className="flex flex-wrap items-end justify-between gap-3">
          <Price priceCents={unitPrice} compareAtCents={compareAt} size="xl" />
          {currentStock > 0 ? (
            <span className={cn("inline-flex items-center gap-1.5 text-xs font-bold", currentStock <= 5 ? "text-amber-600" : "text-emerald-600")}>
              <span className={cn("h-2 w-2 rounded-full", currentStock <= 5 ? "bg-amber-500" : "bg-emerald-500")} />
              {currentStock <= 5 ? `Only ${currentStock} left — order soon` : "In stock"}
            </span>
          ) : (
            <span className="inline-flex items-center gap-1.5 text-xs font-bold text-red-600">
              <span className="h-2 w-2 rounded-full bg-red-500" /> Out of stock
            </span>
          )}
        </div>
        {compareAt && compareAt > unitPrice && (
          <p className="mt-1.5 text-xs font-semibold text-emerald-700">
            You save {formatKES(compareAt - unitPrice)} ({Math.round(((compareAt - unitPrice) / compareAt) * 100)}%)
          </p>
        )}
        {showDeal && (
          <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-xl bg-brand-50 px-3.5 py-3">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-wider text-brand-700">Super Deal price</p>
              <p className="text-xs text-ink-500">Was {formatKES(basePriceCents)} — offer ends soon</p>
            </div>
            <Countdown endsAt={dealEndsAt!} compact className="text-xs" />
          </div>
        )}
      </div>

      {/* Variants */}
      {variants.length > 0 && (
        <div className="mt-5">
          <div className="mb-2 flex items-center justify-between">
            <p className="text-sm font-bold text-ink-900">Choose an option</p>
            {selected && <span className="text-xs text-ink-500">Selected: <span className="font-semibold text-ink-800">{selected.name}</span></span>}
          </div>
          <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
            {variants.map((v) => {
              const active = v.id === variantId;
              const vPrice = v.priceCents ?? (dealActive ? dealPriceCents! : basePriceCents);
              return (
                <button
                  key={v.id}
                  type="button"
                  onClick={() => {
                    setVariantId(v.id);
                    setQty(1);
                    setMessage(null);
                  }}
                  disabled={v.stock <= 0}
                  className={cn(
                    "rounded-xl border-2 px-3 py-2.5 text-left transition",
                    active ? "border-brand-600 bg-brand-50/70 ring-2 ring-brand-500/15" : "border-ink-200 bg-white hover:border-ink-300",
                    v.stock <= 0 && "cursor-not-allowed opacity-50 line-through",
                  )}
                >
                  <span className="block text-sm font-bold text-ink-900">{v.name}</span>
                  <span className="mt-0.5 block text-xs font-semibold text-ink-500">
                    {formatKES(vPrice)}
                    {v.stock <= 0 && " · Out of stock"}
                  </span>
                </button>
              );
            })}
          </div>
        </div>
      )}

      {/* Quantity + actions */}
      <div className="mt-5 flex flex-wrap items-center gap-3">
        <div className="flex h-12 items-center rounded-xl border border-ink-200 bg-white">
          <button
            type="button"
            aria-label="Decrease quantity"
            onClick={() => setQty((q) => Math.max(1, q - 1))}
            disabled={qty <= 1}
            className="grid h-full w-11 place-items-center text-ink-600 hover:text-ink-900 disabled:opacity-30"
          >
            <Minus className="h-4 w-4" />
          </button>
          <span className="w-10 text-center text-sm font-extrabold tabular-nums">{qty}</span>
          <button
            type="button"
            aria-label="Increase quantity"
            onClick={() => setQty((q) => Math.min(maxQty, q + 1))}
            disabled={qty >= maxQty}
            className="grid h-full w-11 place-items-center text-ink-600 hover:text-ink-900 disabled:opacity-30"
          >
            <Plus className="h-4 w-4" />
          </button>
        </div>
        <button
          type="button"
          onClick={() => submit(false)}
          disabled={pendingAction !== null || out}
          className={buttonClasses("primary", "lg", "min-w-[160px] flex-1")}
        >
          {pendingAction === "add" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
          {out ? "Out of stock" : pendingAction === "add" ? "Adding…" : "Add to cart"}
        </button>
        <button
          type="button"
          onClick={() => submit(true)}
          disabled={pendingAction !== null || out}
          className={buttonClasses("sun", "lg", "min-w-[140px] flex-1 sm:flex-none")}
        >
          {pendingAction === "buy" ? <Loader2 className="h-4 w-4 animate-spin" /> : <Zap className="h-4 w-4" />}
          {pendingAction === "buy" ? "Taking you to checkout…" : "Buy now"}
        </button>
        <button
          type="button"
          onClick={onWish}
          disabled={wishPending}
          aria-label={wish ? "Remove from wishlist" : "Save to wishlist"}
          className={buttonClasses("outline", "lg", "!px-4")}
          title={wish ? "Saved to wishlist" : "Save to wishlist"}
        >
          {wishPending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Heart className={cn("h-5 w-5", wish && "fill-brand-600 text-brand-600")} />}
        </button>
      </div>

      <a
        href={waOrderHref}
        target="_blank"
        rel="noopener noreferrer"
        className={buttonClasses("outline", "lg", "mt-3 w-full !border-[#25D366]/60 !bg-[#25D366]/10 !text-[#0B7A3E] hover:!bg-[#25D366]/20")}
      >
        <WhatsAppIcon className="h-5 w-5 text-[#25D366]" />
        {out ? "Ask about this item on WhatsApp" : "Order on WhatsApp"}
      </a>

      {message && (
        <p className={cn("mt-3 flex items-center gap-1.5 rounded-xl px-3.5 py-2.5 text-sm font-semibold", message.ok ? "bg-emerald-50 text-emerald-800" : "bg-red-50 text-red-700")}>
          {message.ok && <Check className="h-4 w-4" />} {message.text}
        </p>
      )}

      {/* Trust list */}
      <ul className="mt-5 grid gap-2 text-[13px] text-ink-600 sm:grid-cols-2">
        <li className="flex items-center gap-2"><ShieldCheck className="h-4 w-4 text-emerald-600" /> Genuine product with warranty</li>
        <li className="flex items-center gap-2"><Truck className="h-4 w-4 text-brand-600" /> Delivery to all 47 counties</li>
        <li className="flex items-center gap-2"><Undo2 className="h-4 w-4 text-ink-500" /> Easy returns within the return window</li>
        <li className="flex items-center gap-2"><Check className="h-4 w-4 text-emerald-600" /> Pay with M-Pesa{lipaQuote ? ", Lipa Mdogo Mdogo" : ""} or on delivery</li>
      </ul>

      {lipaQuote && (
        <div className="mt-5 rounded-2xl border-2 border-brand-100 bg-brand-50/60 p-4">
          <div className="flex items-start gap-3">
            <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-brand-600 text-white">
              <CalendarClock className="h-4 w-4" />
            </span>
            <div className="min-w-0">
              <p className="flex flex-wrap items-center gap-2 text-sm font-extrabold text-ink-900">
                Lipa Mdogo Mdogo
                <span className="rounded-full bg-white px-2 py-0.5 text-[10px] font-bold uppercase tracking-wide text-brand-700">{lipaQuote.interestPct}% interest</span>
              </p>
              <p className="mt-1 text-xs leading-relaxed text-ink-600">
                Own it today: pay a <strong className="text-ink-900">{formatKES(lipaQuote.depositCents)}</strong> deposit ({lipaQuote.depositPct}%), then{" "}
                <strong className="text-ink-900">{formatKES(lipaQuote.installmentCents)}/week</strong> for {lipaQuote.weeks} weeks via M-Pesa. Total payable{" "}
                <strong className="text-ink-900">{formatKES(lipaQuote.totalCents)}</strong> (incl. {formatKES(lipaQuote.interestCents)} interest). Choose{" "}
                <strong className="text-ink-800">Lipa Mdogo Mdogo</strong> at checkout — we reserve your item and deliver once fully paid.
              </p>
              <Link href="/lipa-mdogo-mdogo" className="mt-1.5 inline-flex items-center gap-1 text-xs font-bold text-brand-700 hover:text-brand-800">
                How Lipa Mdogo Mdogo works <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
        </div>
      )}

      {/* Sticky mobile bar */}
      <div className="fixed inset-x-0 bottom-[calc(var(--chap-bottom-nav-h)+env(safe-area-inset-bottom))] z-30 border-t border-ink-100 bg-white/95 p-3 shadow-[0_-6px_18px_-14px_rgba(16,24,40,0.45)] backdrop-blur lg:hidden">
        <div className="mx-auto flex max-w-xl items-center gap-3">
          <div className="min-w-0">
            <p className="truncate text-base font-black leading-none text-ink-900">{formatKES(unitPrice)}</p>
            {compareAt && compareAt > unitPrice && <p className="mt-1 text-[11px] text-ink-400 line-through">{formatKES(compareAt)}</p>}
          </div>
          <button type="button" onClick={() => submit(false)} disabled={pendingAction !== null || out} className={buttonClasses("primary", "md", "flex-1")}>
            {pendingAction === "add" ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
            {out ? "Out of stock" : pendingAction === "add" ? "Adding…" : "Add to cart"}
          </button>
        </div>
      </div>
    </div>
  );
}

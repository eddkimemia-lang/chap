import Link from "next/link";
import { Flame } from "lucide-react";
import type { ProductCard as ProductCardData } from "@/modules/catalog/queries";
import { Price, Stars } from "@/components/ui/Misc";
import { buttonClasses } from "@/components/ui/Button";
import { Countdown } from "./Countdown";
import { QuickAddButton } from "./QuickAddButton";
import { cn } from "@/lib/utils";
import { conditionLabel } from "@/lib/status";

export function ProductCard({ product, className, refCode }: { product: ProductCardData; className?: string; refCode?: string }) {
  const href = `/product/${product.slug}${refCode ? `?ref=${refCode}` : ""}`;
  const out = product.stock <= 0;

  return (
    <div
      className={cn(
        "group relative flex h-full flex-col overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-ink-200 hover:shadow-pop",
        className,
      )}
    >
      <Link href={href} className="relative block aspect-square overflow-hidden bg-ink-50" aria-label={product.name}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img
          src={product.image}
          alt={product.imageAlt}
          loading="lazy"
          decoding="async"
          className={cn("h-full w-full object-cover transition duration-500 group-hover:scale-105", out && "opacity-60 grayscale")}
        />
        <div className="absolute left-2.5 top-2.5 flex flex-col items-start gap-1.5">
          {product.isDeal && (
            <span className="inline-flex items-center gap-1 rounded-md bg-brand-600 px-2 py-1 text-[10px] font-extrabold uppercase tracking-wide text-white">
              <Flame className="h-3 w-3" /> Super Deal
            </span>
          )}
          {product.discountPct > 0 && (
            <span className="rounded-md bg-sun-500 px-2 py-1 text-[11px] font-extrabold leading-none text-white">-{product.discountPct}%</span>
          )}
        </div>
        {product.condition !== "NEW" && (
          <span className="absolute right-2.5 top-2.5 rounded-lg bg-ink-900/85 px-2 py-1 text-[10px] font-bold uppercase tracking-wide text-white">
            {conditionLabel[product.condition] ?? product.condition}
          </span>
        )}
        {out && (
          <span className="absolute inset-x-0 bottom-0 bg-ink-900/80 py-1.5 text-center text-xs font-bold uppercase tracking-wide text-white">
            Out of stock
          </span>
        )}
      </Link>

      <div className="flex flex-1 flex-col p-3.5">
        <p className="truncate text-[11px] font-semibold uppercase tracking-wide text-ink-400">
          {product.brandName ?? product.categoryName ?? "CHAP"}
        </p>
        <Link href={href} className="mt-0.5">
          <h3 className="line-clamp-2 min-h-[2.5rem] text-sm font-semibold leading-snug text-ink-900 transition-colors group-hover:text-brand-600">
            {product.name}
          </h3>
        </Link>
        <div className="mt-1.5 flex items-center gap-1.5">
          <Stars rating={product.ratingAvg} size={12} />
          <span className="text-[11px] text-ink-400">{product.ratingCount > 0 ? `(${product.ratingCount})` : "New"}</span>
        </div>

        <div className="mt-auto pt-2.5">
          <Price priceCents={product.priceCents} compareAtCents={product.compareAtCents} size="md" />
          {product.isDeal && product.dealEndsAt && <Countdown endsAt={product.dealEndsAt} compact className="mt-1.5" />}
          <div className="mt-2.5">
            {product.hasVariants ? (
              <Link href={href} className={buttonClasses("secondary", "sm", "w-full")}>
                Choose options
              </Link>
            ) : (
              <QuickAddButton productId={product.id} disabled={out} />
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

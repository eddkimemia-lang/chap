import Link from "next/link";
import { ArrowRight } from "lucide-react";
import type { ReactNode } from "react";
import type { ProductCard as ProductCardData } from "@/modules/catalog/queries";
import { ProductCard } from "./ProductCard";
import { cn } from "@/lib/utils";

export function SectionHeader({
  title,
  subtitle,
  href,
  linkLabel = "See all",
  icon,
  className,
}: {
  title: string;
  subtitle?: string;
  href?: string;
  linkLabel?: string;
  icon?: ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("mb-4 flex items-end justify-between gap-4", className)}>
      <div className="flex items-center gap-2.5">
        {icon && <span className="grid h-9 w-9 place-items-center rounded-xl bg-brand-50 text-brand-600">{icon}</span>}
        <div>
          <h2 className="text-lg font-extrabold tracking-tight text-ink-900 sm:text-xl">{title}</h2>
          {subtitle && <p className="text-xs text-ink-500 sm:text-sm">{subtitle}</p>}
        </div>
      </div>
      {href && (
        <Link href={href} className="inline-flex shrink-0 items-center gap-1 text-sm font-semibold text-brand-600 hover:text-brand-700">
          {linkLabel} <ArrowRight className="h-4 w-4" />
        </Link>
      )}
    </div>
  );
}

export function ProductGrid({ products, className, cols = 4 }: { products: ProductCardData[]; className?: string; cols?: 3 | 4 | 5 }) {
  const colClass = cols === 5 ? "grid-cols-2 sm:grid-cols-3 lg:grid-cols-5" : cols === 3 ? "grid-cols-2 sm:grid-cols-3" : "grid-cols-2 sm:grid-cols-3 lg:grid-cols-4";
  return (
    <div className={cn("grid gap-3 sm:gap-4", colClass, className)}>
      {products.map((p) => (
        <ProductCard key={p.id} product={p} />
      ))}
    </div>
  );
}

export function ProductRail({
  title,
  subtitle,
  href,
  linkLabel,
  icon,
  products,
  cols = 5,
  className,
}: {
  title: string;
  subtitle?: string;
  href?: string;
  linkLabel?: string;
  icon?: ReactNode;
  products: ProductCardData[];
  cols?: 3 | 4 | 5;
  className?: string;
}) {
  if (products.length === 0) return null;
  return (
    <section className={cn("container-chap py-6 sm:py-8", className)}>
      <SectionHeader title={title} subtitle={subtitle} href={href} linkLabel={linkLabel} icon={icon} />
      <ProductGrid products={products} cols={cols} />
    </section>
  );
}

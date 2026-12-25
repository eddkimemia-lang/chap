import Link from "next/link";
import type { ReactNode } from "react";
import { ChevronLeft, ChevronRight, Star } from "lucide-react";
import { cn } from "@/lib/utils";
import { formatKES, discountPct } from "@/lib/money";

// ─── Stars ───────────────────────────────────────────────────────────────────

export function Stars({ rating, size = 14, className }: { rating: number; size?: number; className?: string }) {
  const rounded = Math.round(rating * 2) / 2;
  return (
    <span className={cn("inline-flex items-center gap-0.5", className)} aria-label={`Rated ${rating.toFixed(1)} out of 5`}>
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          style={{ width: size, height: size }}
          className={cn(
            i <= rounded ? "fill-gold-500 text-gold-500" : i - 0.5 === rounded ? "fill-gold-500/50 text-gold-500" : "fill-ink-200 text-ink-200",
          )}
        />
      ))}
    </span>
  );
}

// ─── Price ───────────────────────────────────────────────────────────────────

export function Price({
  priceCents,
  compareAtCents,
  size = "md",
  showBadge = true,
  className,
}: {
  priceCents: number;
  compareAtCents?: number | null;
  size?: "sm" | "md" | "lg" | "xl";
  showBadge?: boolean;
  className?: string;
}) {
  const pct = discountPct(priceCents, compareAtCents);
  const priceClass =
    size === "xl"
      ? "text-3xl font-black"
      : size === "lg"
        ? "text-2xl font-extrabold"
        : size === "sm"
          ? "text-sm font-bold"
          : "text-base font-extrabold";
  return (
    <span className={cn("flex flex-wrap items-baseline gap-x-2 gap-y-0.5", className)}>
      <span className={cn(priceClass, pct > 0 ? "text-brand-600" : "text-ink-900")}>{formatKES(priceCents)}</span>
      {pct > 0 && compareAtCents && (
        <span className={cn("text-ink-400 line-through", size === "xl" || size === "lg" ? "text-base" : "text-xs")}>
          {formatKES(compareAtCents)}
        </span>
      )}
      {showBadge && pct > 0 && (
        <span className="rounded-md bg-brand-600 px-1.5 py-0.5 text-[10px] font-bold leading-none text-white">-{pct}%</span>
      )}
    </span>
  );
}

// ─── Empty state ─────────────────────────────────────────────────────────────

export function EmptyState({
  icon,
  title,
  description,
  action,
}: {
  icon?: ReactNode;
  title: string;
  description?: string;
  action?: ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-ink-200 bg-ink-50/40 px-6 py-12 text-center">
      {icon && <div className="mb-3 grid h-12 w-12 place-items-center rounded-2xl bg-white text-ink-400 shadow-card">{icon}</div>}
      <h3 className="text-base font-bold text-ink-900">{title}</h3>
      {description && <p className="mt-1 max-w-md text-sm text-ink-500">{description}</p>}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

// ─── Pagination ──────────────────────────────────────────────────────────────

export function Pagination({
  page,
  pages,
  basePath,
  query,
}: {
  page: number;
  pages: number;
  basePath: string;
  query?: Record<string, string | string[] | undefined>;
}) {
  if (pages <= 1) return null;
  const buildHref = (p: number) => {
    const sp = new URLSearchParams();
    for (const [k, v] of Object.entries(query ?? {})) {
      if (v === undefined || v === null || v === "" || k === "page") continue;
      if (Array.isArray(v)) v.forEach((x) => sp.append(k, x));
      else sp.set(k, String(v));
    }
    sp.set("page", String(p));
    // Page 1 is the clean entry point: dropping `r` lets the next refresh/visit reshuffle.
    if (p <= 1) sp.delete("r");
    return `${basePath}?${sp.toString()}`;
  };
  const windowStart = Math.max(1, Math.min(page - 2, pages - 4));
  const windowEnd = Math.min(pages, Math.max(page + 2, 5));
  const nums: number[] = [];
  for (let i = windowStart; i <= windowEnd; i++) nums.push(i);

  return (
    <nav className="mt-8 flex items-center justify-center gap-1.5" aria-label="Pagination">
      <Link
        href={buildHref(Math.max(1, page - 1))}
        aria-disabled={page <= 1}
        className={cn(
          "grid h-10 w-10 place-items-center rounded-xl border border-ink-200 text-ink-600 hover:bg-ink-50",
          page <= 1 && "pointer-events-none opacity-40",
        )}
      >
        <ChevronLeft className="h-4 w-4" />
      </Link>
      {windowStart > 1 && <span className="px-1 text-ink-400">…</span>}
      {nums.map((n) => (
        <Link
          key={n}
          href={buildHref(n)}
          className={cn(
            "grid h-10 min-w-10 place-items-center rounded-xl border px-3 text-sm font-semibold",
            n === page ? "border-brand-600 bg-brand-600 text-white" : "border-ink-200 text-ink-700 hover:bg-ink-50",
          )}
        >
          {n}
        </Link>
      ))}
      {windowEnd < pages && <span className="px-1 text-ink-400">…</span>}
      <Link
        href={buildHref(Math.min(pages, page + 1))}
        aria-disabled={page >= pages}
        className={cn(
          "grid h-10 w-10 place-items-center rounded-xl border border-ink-200 text-ink-600 hover:bg-ink-50",
          page >= pages && "pointer-events-none opacity-40",
        )}
      >
        <ChevronRight className="h-4 w-4" />
      </Link>
    </nav>
  );
}

// ─── Page header (portals) ───────────────────────────────────────────────────

export function PageHeader({
  title,
  description,
  actions,
}: {
  title: string;
  description?: string;
  actions?: ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
      <div className="min-w-0">
        <h1 className="break-words text-xl font-extrabold tracking-tight text-ink-900 sm:text-2xl">{title}</h1>
        {description && <p className="mt-1 max-w-3xl text-sm text-ink-500">{description}</p>}
      </div>
      {actions && <div className="flex shrink-0 flex-wrap items-center gap-2">{actions}</div>}
    </div>
  );
}

// ─── Alert / notice ──────────────────────────────────────────────────────────

export function Notice({
  tone = "info",
  title,
  children,
  className,
}: {
  tone?: "info" | "success" | "warning" | "danger";
  title?: string;
  children?: ReactNode;
  className?: string;
}) {
  const tones = {
    info: "border-sky-200 bg-sky-50 text-sky-900",
    success: "border-emerald-200 bg-emerald-50 text-emerald-900",
    warning: "border-amber-200 bg-amber-50 text-amber-900",
    danger: "border-red-200 bg-red-50 text-red-900",
  };
  return (
    <div className={cn("rounded-xl border px-4 py-3 text-sm", tones[tone], className)}>
      {title && <p className="font-bold">{title}</p>}
      {children && <div className={cn(title && "mt-0.5", "opacity-90")}>{children}</div>}
    </div>
  );
}

// ─── Stat card ───────────────────────────────────────────────────────────────

export function StatCard({
  label,
  value,
  hint,
  icon,
  tone = "default",
}: {
  label: string;
  value: ReactNode;
  hint?: ReactNode;
  icon?: ReactNode;
  tone?: "default" | "brand" | "success" | "warning" | "danger" | "info";
}) {
  const tones = {
    default: "bg-ink-50 text-ink-600",
    brand: "bg-brand-50 text-brand-600",
    success: "bg-emerald-50 text-emerald-600",
    warning: "bg-amber-50 text-amber-600",
    danger: "bg-red-50 text-red-600",
    info: "bg-sky-50 text-sky-600",
  };
  return (
    <div className="card p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div className="min-w-0">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">{label}</p>
          <p className="mt-1.5 truncate text-xl font-extrabold tracking-tight text-ink-900 sm:text-2xl">{value}</p>
          {hint && <p className="mt-1 text-xs text-ink-500">{hint}</p>}
        </div>
        {icon && <div className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl", tones[tone])}>{icon}</div>}
      </div>
    </div>
  );
}

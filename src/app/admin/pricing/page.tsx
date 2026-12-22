import Link from "next/link";
import { AlertTriangle, ArrowRight, Calculator, CheckCircle2, Info, Search, TrendingDown, TrendingUp } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { cn } from "@/lib/utils";
import { computePricing, type PricingResult } from "@/modules/pricing/engine";
import { setProductPriceAction } from "@/app/actions/admin";
import { PageHeader, StatCard, Notice, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { SchemaForm } from "@/components/ui/SchemaForm";

export const metadata = { title: "Pricing engine" };

type FilterKey = "all" | "issues" | "loss" | "below" | "low" | "healthy";

function classify(r: PricingResult): "loss" | "below" | "low" | "healthy" {
  if (r.flags.lossMaking) return "loss";
  if (r.flags.belowMinMargin) return "below";
  if (r.flags.lowMargin) return "low";
  return "healthy";
}

const FILTERS: { value: FilterKey; label: string }[] = [
  { value: "all", label: "All products" },
  { value: "issues", label: "Needs attention" },
  { value: "loss", label: "Loss-making" },
  { value: "below", label: "Below min margin" },
  { value: "low", label: "Low margin" },
  { value: "healthy", label: "Healthy" },
];

type Props = { searchParams: Promise<{ focus?: string; filter?: string; q?: string }> };

export default async function AdminPricingPage({ searchParams }: Props) {
  const user = await requireRole(STAFF_ROLES, "/admin/pricing");
  const sp = await searchParams;
  const focusId = typeof sp.focus === "string" ? sp.focus : "";
  const filter = (FILTERS.find((f) => f.value === sp.filter)?.value ?? "all") as FilterKey;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 80).toLowerCase();

  const settings = await getSettings();
  const products = await db.product.findMany({
    where: { costCents: { not: null }, status: { in: ["ACTIVE", "PENDING_REVIEW", "DRAFT"] } },
    orderBy: { updatedAt: "desc" },
    take: 600,
    select: {
      id: true,
      name: true,
      slug: true,
      status: true,
      priceCents: true,
      costCents: true,
      resellerCommissionPct: true,
      minMarginPct: true,
      stock: true,
      category: { select: { name: true, minMarginPct: true } },
    },
  });

  const rows = products
    .map((p) => {
      const r = computePricing({
        costCents: p.costCents ?? 0,
        sellingPriceCents: p.priceCents,
        paymentFeePct: settings.paymentFeePct,
        resellerCommissionPct: p.resellerCommissionPct ?? settings.defaultResellerCommissionPct,
        deliverySubsidyCents: settings.deliverySubsidyCents,
        minMarginPct: p.minMarginPct ?? p.category.minMarginPct,
      });
      return { p, r, bucket: classify(r) };
    })
    .filter((row) => row.r.flags.hasCost);

  const counts = {
    all: rows.length,
    loss: rows.filter((x) => x.bucket === "loss").length,
    below: rows.filter((x) => x.bucket === "below").length,
    low: rows.filter((x) => x.bucket === "low").length,
    healthy: rows.filter((x) => x.bucket === "healthy").length,
  };
  const issues = counts.loss + counts.below + counts.low;
  const countFor = (f: FilterKey) => (f === "all" ? counts.all : f === "issues" ? issues : counts[f]);

  const filtered = rows
    .filter((row) => {
      if (filter === "issues") return row.bucket !== "healthy";
      if (filter !== "all") return row.bucket === filter;
      return true;
    })
    .filter((row) => !q || row.p.name.toLowerCase().includes(q) || row.p.category.name.toLowerCase().includes(q))
    .sort((a, b) => a.r.contributionMarginPct - b.r.contributionMarginPct);

  const focused = focusId ? rows.find((x) => x.p.id === focusId) : undefined;
  const avgContributionMarginPct = rows.length > 0 ? rows.reduce((s, x) => s + x.r.contributionMarginPct, 0) / rows.length : 0;
  const totalUnitContributionCents = rows.reduce((s, x) => s + x.r.contributionProfitCents, 0);
  const atRiskRevenueCents = rows.filter((x) => x.bucket === "loss" || x.bucket === "below").reduce((s, x) => s + x.r.effectivePriceCents, 0);

  const chipHref = (f: FilterKey) => {
    const params = new URLSearchParams();
    if (f !== "all") params.set("filter", f);
    if (q) params.set("q", q);
    return `/admin/pricing${params.toString() ? `?${params.toString()}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Pricing & profitability engine"
        description="Every product's true contribution profit after cost, payment fees, reseller commission and delivery subsidy — with the lowest safe price and a recommended retail price."
      />

      <div className="rounded-2xl bg-ink-950 p-5 text-xs leading-relaxed text-ink-300 sm:flex sm:items-start sm:gap-4">
        <Calculator className="mt-0.5 hidden h-5 w-5 shrink-0 text-sun-400 sm:block" />
        <div>
          <p className="text-sm font-extrabold text-white">How the engine calculates profit</p>
          <p className="mt-1">
            <span className="font-semibold text-white">Contribution profit</span> = selling price − cost of goods − payment fees ({settings.paymentFeePct}%) − reseller commission (default{" "}
            {settings.defaultResellerCommissionPct}% or product override) − delivery subsidy ({formatKES(settings.deliverySubsidyCents)}).{" "}
            <span className="font-semibold text-white">Minimum price</span> is the lowest price that still clears the category&apos;s minimum contribution margin, and{" "}
            <span className="font-semibold text-white">suggested price</span> rounds that up to the next KES 50. The gross price spread is not profit.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Loss-making products" value={counts.loss} hint="Contribution profit is below zero at current price" icon={<TrendingDown className="h-5 w-5" />} tone={counts.loss > 0 ? "danger" : "success"} />
        <StatCard label="Below / low margin" value={counts.below + counts.low} hint={`${counts.below} below the floor · ${counts.low} within 4 pts of the floor`} icon={<AlertTriangle className="h-5 w-5" />} tone={counts.below + counts.low > 0 ? "warning" : "success"} />
        <StatCard label="Avg contribution margin" value={`${avgContributionMarginPct.toFixed(1)}%`} hint={`${counts.healthy} of ${counts.all} products healthy`} icon={<TrendingUp className="h-5 w-5" />} tone="brand" />
        <StatCard label="Revenue exposed to low margin" value={formatKES(atRiskRevenueCents)} hint="List price of loss-making + below-floor products (per unit)" icon={<Info className="h-5 w-5" />} tone={atRiskRevenueCents > 0 ? "warning" : "success"} />
      </div>

      {focused && (
        <section className="card overflow-hidden">
          <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-100 px-5 py-4">
            <div>
              <p className="text-[11px] font-extrabold uppercase tracking-widest text-brand-600">Focused product</p>
              <h2 className="text-base font-extrabold text-ink-900">{focused.p.name}</h2>
              <p className="text-xs text-ink-500">
                {focused.p.category.name} · stock {focused.p.stock}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <Badge tone={focused.bucket === "loss" ? "danger" : focused.bucket === "below" ? "warning" : focused.bucket === "low" ? "warning" : "success"}>
                {focused.bucket === "loss" ? "Loss-making" : focused.bucket === "below" ? "Below minimum margin" : focused.bucket === "low" ? "Low margin" : "Healthy margin"}
              </Badge>
              <Link href={`/admin/products/${focused.p.id}`} className="inline-flex h-8 items-center gap-1 rounded-lg border border-ink-200 px-3 text-xs font-bold text-ink-700 hover:bg-ink-50">
                Edit product <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>
          </div>
          <div className="grid grid-cols-1 gap-6 p-5 lg:grid-cols-[1.2fr_1fr]">
            <dl className="space-y-1.5 text-sm">
              <div className="flex justify-between">
                <dt className="text-ink-600">Current selling price</dt>
                <dd className="font-bold text-ink-900">{formatKES(focused.r.effectivePriceCents)}</dd>
              </div>
              <div className="flex justify-between">
                <dt className="text-ink-600">Cost of goods</dt>
                <dd className="font-semibold text-ink-800">− {formatKES(focused.p.costCents ?? 0)}</dd>
              </div>
              <div className="flex justify-between border-t border-ink-100 pt-1.5 text-xs">
                <dt className="text-ink-500">Gross spread ({focused.r.grossMarginPct.toFixed(1)}%)</dt>
                <dd className="font-semibold text-ink-700">{formatKES(focused.r.grossSpreadCents)}</dd>
              </div>
              <div className="flex justify-between text-xs">
                <dt className="text-ink-500">Payment fees ({settings.paymentFeePct}%)</dt>
                <dd className="font-semibold text-ink-700">− {formatKES(focused.r.paymentFeeCents)}</dd>
              </div>
              <div className="flex justify-between text-xs">
                <dt className="text-ink-500">Reseller commission ({focused.p.resellerCommissionPct ?? settings.defaultResellerCommissionPct}%)</dt>
                <dd className="font-semibold text-ink-700">− {formatKES(focused.r.resellerCommissionCents)}</dd>
              </div>
              <div className="flex justify-between text-xs">
                <dt className="text-ink-500">Delivery subsidy / fixed variable</dt>
                <dd className="font-semibold text-ink-700">− {formatKES(focused.r.fixedVariableCents)}</dd>
              </div>
              <div className="flex justify-between border-t border-ink-100 pt-1.5">
                <dt className="font-bold text-ink-800">Contribution profit per unit</dt>
                <dd className={cn("font-extrabold", focused.r.contributionProfitCents >= 0 ? "text-emerald-700" : "text-red-600")}>
                  {formatKES(focused.r.contributionProfitCents)} ({focused.r.contributionMarginPct.toFixed(1)}%)
                </dd>
              </div>
              <div className="grid grid-cols-3 gap-2 pt-2 text-center">
                <div className="rounded-xl bg-ink-50 p-2">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-ink-400">Break-even</p>
                  <p className="text-xs font-extrabold text-ink-900">{formatKES(focused.r.floorPriceCents)}</p>
                </div>
                <div className="rounded-xl bg-amber-50 p-2">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-amber-700/70">Min price</p>
                  <p className="text-xs font-extrabold text-amber-900">{formatKES(focused.r.minPriceCents)}</p>
                </div>
                <div className="rounded-xl bg-emerald-50 p-2">
                  <p className="text-[10px] font-bold uppercase tracking-wide text-emerald-700/70">Suggested</p>
                  <p className="text-xs font-extrabold text-emerald-800">{formatKES(focused.r.suggestedPriceCents)}</p>
                </div>
              </div>
            </dl>
            <div className="rounded-2xl border border-ink-100 bg-ink-50/50 p-4">
              <h3 className="text-sm font-extrabold text-ink-900">Apply a new price</h3>
              <p className="mb-3 mt-0.5 text-[11px] text-ink-500">
                Max safe discount at the current price: <strong className="text-ink-800">{focused.r.maxSafeDiscountPct}%</strong>. Below-floor prices need a Super Admin override and are
                recorded in the audit log.
              </p>
              <SchemaForm
                action={setProductPriceAction}
                columns={1}
                size="sm"
                fields={[
                  { name: "productId", type: "hidden", defaultValue: focused.p.id },
                  { name: "priceKes", label: "New selling price (KES)", type: "number", required: true, step: "0.01", min: 1, defaultValue: Math.max(focused.p.priceCents, focused.r.suggestedPriceCents || focused.p.priceCents) / 100 },
                  ...(user.role === "SUPER_ADMIN" ? [{ name: "approveBelowFloor", label: "Approve below-floor price", type: "checkbox" as const, defaultValue: false }] : []),
                ]}
                submitLabel="Update price"
                pendingText="Updating…"
                variant="primary"
              />
            </div>
          </div>
        </section>
      )}

      <div className="card p-4">
        <div className="flex flex-wrap gap-1.5">
          {FILTERS.map((f) => (
            <Link
              key={f.value}
              href={chipHref(f.value)}
              className={cn("rounded-full px-3 py-1.5 text-xs font-bold transition", filter === f.value ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}
            >
              {f.label} <span className={filter === f.value ? "text-white/70" : "text-ink-400"}>{countFor(f.value)}</span>
            </Link>
          ))}
        </div>
        <form method="get" className="mt-3 flex gap-2">
          {filter !== "all" && <input type="hidden" name="filter" value={filter} />}
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input name="q" defaultValue={q} placeholder="Search product or category" className="input pl-9" aria-label="Search products" />
          </div>
          <button type="submit" className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-ink-900 px-4 text-sm font-bold text-white hover:bg-ink-800">
            Search
          </button>
        </form>
      </div>

      <section className="card overflow-hidden">
        {filtered.length === 0 ? (
          <div className="p-5">
            <EmptyState
              icon={issues === 0 && filter !== "all" ? <CheckCircle2 className="h-5 w-5" /> : <Calculator className="h-5 w-5" />}
              title={rows.length === 0 ? "No products with a cost price yet" : "Nothing matches this view"}
              description={
                rows.length === 0
                  ? "Add a cost price to your products (or approve supplier submissions) and the pricing engine will calculate margins, floors and suggested prices here."
                  : "Try a different filter or search term."
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1040px] text-sm">
              <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-3 py-3 text-right">Price</th>
                  <th className="px-3 py-3 text-right">Cost</th>
                  <th className="px-3 py-3 text-right">Fees</th>
                  <th className="px-3 py-3 text-right">Contribution / unit</th>
                  <th className="px-3 py-3 text-right">Margin</th>
                  <th className="px-3 py-3 text-right">Min price</th>
                  <th className="px-3 py-3 text-right">Suggested</th>
                  <th className="px-5 py-3 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {filtered.map(({ p, r, bucket }) => (
                  <tr key={p.id} className={cn("hover:bg-ink-50/40", focusId === p.id && "bg-brand-50/40")}>
                    <td className="px-5 py-3">
                      <Link href={`/admin/pricing?focus=${p.id}&filter=${filter}`} className="line-clamp-1 font-bold text-ink-900 hover:text-brand-600">
                        {p.name}
                      </Link>
                      <p className="text-[11px] text-ink-500">
                        {p.category.name} · {p.status.toLowerCase()}
                      </p>
                    </td>
                    <td className="px-3 py-3 text-right font-bold text-ink-900">{formatKES(p.priceCents)}</td>
                    <td className="px-3 py-3 text-right text-ink-600">{formatKES(p.costCents ?? 0)}</td>
                    <td className="px-3 py-3 text-right text-ink-500">{formatKES(r.paymentFeeCents + r.resellerCommissionCents + r.fixedVariableCents)}</td>
                    <td className={cn("px-3 py-3 text-right font-extrabold", r.contributionProfitCents >= 0 ? "text-emerald-700" : "text-red-600")}>{formatKES(r.contributionProfitCents)}</td>
                    <td className="px-3 py-3 text-right">
                      <span className={cn("font-bold", bucket === "loss" ? "text-red-600" : bucket === "below" || bucket === "low" ? "text-amber-600" : "text-emerald-700")}>{r.contributionMarginPct.toFixed(1)}%</span>
                    </td>
                    <td className="px-3 py-3 text-right text-ink-600">{formatKES(r.minPriceCents)}</td>
                    <td className="px-3 py-3 text-right font-semibold text-emerald-700">{formatKES(r.suggestedPriceCents)}</td>
                    <td className="px-5 py-3 text-right">
                      <Link href={`/admin/products/${p.id}`} className="text-xs font-bold text-brand-600 hover:underline">
                        Edit →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
      <p className="text-[11px] text-ink-400">
        {rows.length} product{rows.length === 1 ? "" : "s"} with a cost price · unit contribution sum {formatKES(totalUnitContributionCents)} · pricing rules from store settings & category
        minimum margins.
      </p>
    </div>
  );
}

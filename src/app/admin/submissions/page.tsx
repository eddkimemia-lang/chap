import Link from "next/link";
import type { ProductStatus } from "@prisma/client";
import { CheckCircle2, ClipboardList, Store, XCircle } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { formatDate, cn } from "@/lib/utils";
import { productStatusLabel, productStatusTone, supplierStatusLabel, supplierStatusTone } from "@/lib/status";
import { computePricing } from "@/modules/pricing/engine";
import { approveSupplierProductAction, rejectProductFormAction } from "@/app/actions/admin";
import { PageHeader, Notice, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { SchemaForm } from "@/components/ui/SchemaForm";

export const metadata = { title: "Product submissions" };

const TABS: { value: string; label: string }[] = [
  { value: "PENDING_REVIEW", label: "Pending review" },
  { value: "ACTIVE", label: "Approved" },
  { value: "DISABLED", label: "Rejected / withdrawn" },
  { value: "ALL", label: "All submissions" },
];

type Props = { searchParams: Promise<{ status?: string }> };

export default async function AdminSubmissionsPage({ searchParams }: Props) {
  const user = await requireRole(STAFF_ROLES, "/admin/submissions");
  const sp = await searchParams;
  const tab = TABS.find((t) => t.value === sp.status)?.value ?? "PENDING_REVIEW";

  const [products, settings, counts] = await Promise.all([
    db.product.findMany({
      where: { supplierId: { not: null }, ...(tab === "ALL" ? {} : { status: tab as ProductStatus }) },
      orderBy: { updatedAt: "desc" },
      take: 60,
      include: {
        supplier: { select: { id: true, businessName: true, email: true, phone: true, status: true } },
        category: { select: { name: true, minMarginPct: true, parent: { select: { name: true } } } },
        images: { orderBy: { sortOrder: "asc" }, take: 1 },
        offers: { orderBy: { isPrimary: "desc" }, take: 1 },
      },
    }),
    getSettings(),
    db.product.groupBy({ by: ["status"], where: { supplierId: { not: null } }, _count: { _all: true } }),
  ]);
  const total = counts.reduce((s, c) => s + c._count._all, 0);
  const countFor = (s: string) => (s === "ALL" ? total : (counts.find((c) => c.status === s)?._count._all ?? 0));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Supplier product submissions"
        description="Review products submitted by marketplace suppliers. Set the final retail price, check the profit floor and publish — or reject with a reason."
      />

      <div className="flex flex-wrap gap-1.5">
        {TABS.map((t) => (
          <Link
            key={t.value}
            href={`/admin/submissions?status=${t.value}`}
            className={cn("rounded-full px-3.5 py-1.5 text-xs font-bold transition", tab === t.value ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}
          >
            {t.label} <span className={tab === t.value ? "text-white/70" : "text-ink-400"}>{countFor(t.value)}</span>
          </Link>
        ))}
      </div>

      {products.length === 0 ? (
        <EmptyState
          icon={<ClipboardList className="h-5 w-5" />}
          title={tab === "PENDING_REVIEW" ? "No submissions waiting for review" : "No submissions in this view"}
          description="When suppliers submit products from their portal, they land here for pricing and approval."
        />
      ) : (
        <div className="space-y-5">
          {products.map((p) => {
            const wholesale = p.offers[0]?.wholesaleCents ?? p.costCents ?? 0;
            const r = computePricing({
              costCents: wholesale,
              sellingPriceCents: p.priceCents,
              paymentFeePct: settings.paymentFeePct,
              resellerCommissionPct: p.resellerCommissionPct ?? settings.defaultResellerCommissionPct,
              deliverySubsidyCents: settings.deliverySubsidyCents,
              minMarginPct: p.minMarginPct ?? p.category.minMarginPct,
            });
            const pending = p.status === "PENDING_REVIEW";
            const recommendedCents = Math.max(p.priceCents, r.suggestedPriceCents || p.priceCents);
            const belowFloor = r.flags.hasCost && (r.flags.lossMaking || r.flags.belowMinMargin);
            return (
              <article key={p.id} className="card overflow-hidden">
                <div className="grid grid-cols-1 gap-0 lg:grid-cols-[1fr_360px]">
                  {/* Details */}
                  <div className="p-5">
                    <div className="flex items-start gap-4">
                      <span className="h-24 w-24 shrink-0 overflow-hidden rounded-xl border border-ink-100 bg-ink-50">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={p.images[0]?.url ?? "/products/placeholder.svg"} alt="" className="h-full w-full object-cover" />
                      </span>
                      <div className="min-w-0">
                        <div className="flex flex-wrap items-center gap-2">
                          <Badge tone={productStatusTone[p.status]}>{productStatusLabel[p.status]}</Badge>
                          <Badge tone="neutral">
                            <Store className="h-3 w-3" /> {p.category.parent ? `${p.category.parent.name} / ` : ""}
                            {p.category.name}
                          </Badge>
                        </div>
                        <h2 className="mt-1.5 text-lg font-extrabold leading-tight text-ink-900">
                          <Link href={`/admin/products/${p.id}`} className="hover:text-brand-600">
                            {p.name}
                          </Link>
                        </h2>
                        <p className="mt-0.5 text-xs text-ink-500">
                          SKU {p.sku} · updated {formatDate(p.updatedAt, true)} · supplier: <strong className="text-ink-700">{p.supplier?.businessName ?? "—"}</strong>{" "}
                          {p.supplier && <Badge tone={supplierStatusTone[p.supplier.status]}>{supplierStatusLabel[p.supplier.status]}</Badge>}
                        </p>
                      </div>
                    </div>

                    <div className="mt-4 grid gap-3 sm:grid-cols-2">
                      <div className="rounded-xl bg-ink-50 p-3 text-xs">
                        <p className="font-extrabold uppercase tracking-wide text-ink-400">Supplier pricing</p>
                        <p className="mt-1.5 flex justify-between">
                          <span className="text-ink-600">Wholesale cost</span>
                          <strong className="text-ink-900">{formatKES(wholesale)}</strong>
                        </p>
                        <p className="mt-0.5 flex justify-between">
                          <span className="text-ink-600">Supplier suggested retail</span>
                          <strong className="text-ink-900">{formatKES(p.priceCents)}</strong>
                        </p>
                        <p className="mt-0.5 flex justify-between">
                          <span className="text-ink-600">Stock / lead time</span>
                          <strong className="text-ink-900">
                            {p.stock} units · {p.offers[0]?.leadTimeDays ?? "—"}d
                          </strong>
                        </p>
                        <p className="mt-0.5 flex justify-between">
                          <span className="text-ink-600">Condition / warranty</span>
                          <strong className="text-ink-900">
                            {p.condition.toLowerCase()} · {p.warrantyMonths}mo
                          </strong>
                        </p>
                      </div>
                      <div className="rounded-xl bg-ink-50 p-3 text-xs">
                        <p className="font-extrabold uppercase tracking-wide text-ink-400">Suggested retail (supplier)</p>
                        <p className="mt-1.5 line-clamp-4 text-ink-600">{p.description}</p>
                      </div>
                    </div>

                    <div className="mt-3 flex flex-wrap gap-2 text-xs">
                      <Link href={`/admin/products/${p.id}`} className="font-bold text-brand-600 hover:underline">
                        Open full product record →
                      </Link>
                      {p.status === "ACTIVE" && (
                        <Link href={`/product/${p.slug}`} target="_blank" className="font-bold text-ink-500 hover:text-brand-600">
                          View live page ↗
                        </Link>
                      )}
                    </div>
                  </div>

                  {/* Decision panel */}
                  <div className="border-t border-ink-100 bg-ink-50/40 p-5 lg:border-l lg:border-t-0">
                    <p className="text-[11px] font-extrabold uppercase tracking-widest text-ink-400">Your retail price decision</p>
                    <div className="mt-2 grid grid-cols-3 gap-2 text-center">
                      <div className="rounded-lg bg-white p-2">
                        <p className="text-[10px] font-bold text-ink-400">Min price</p>
                        <p className="text-xs font-extrabold text-ink-900">{formatKES(r.minPriceCents)}</p>
                      </div>
                      <div className="rounded-lg bg-emerald-50 p-2">
                        <p className="text-[10px] font-bold text-emerald-700/70">Suggested</p>
                        <p className="text-xs font-extrabold text-emerald-800">{formatKES(r.suggestedPriceCents)}</p>
                      </div>
                      <div className="rounded-lg bg-white p-2">
                        <p className="text-[10px] font-bold text-ink-400">Profit at suggestion</p>
                        <p className="text-xs font-extrabold text-ink-900">{formatKES(r.contributionProfitCents)}</p>
                      </div>
                    </div>
                    {belowFloor && pending && (
                      <p className="mt-2 rounded-lg bg-amber-50 px-3 py-2 text-[11px] font-semibold text-amber-900">
                        Supplier suggestion {formatKES(p.priceCents)} is below CHAP&apos;s floor. Recommended retail: {formatKES(r.suggestedPriceCents)}.
                      </p>
                    )}
                    {pending ? (
                      <div className="mt-4 space-y-4">
                        <SchemaForm
                          action={approveSupplierProductAction}
                          columns={1}
                          size="sm"
                          fields={[
                            { name: "productId", type: "hidden", defaultValue: p.id },
                            {
                              name: "retailPriceKes",
                              label: "Final retail price (KES)",
                              type: "number",
                              required: true,
                              step: "0.01",
                              min: 1,
                              defaultValue: recommendedCents / 100,
                              hint: `Suggested: ${formatKES(recommendedCents)} · minimum ${formatKES(r.minPriceCents)}`,
                            },
                            { name: "featured", label: "Feature this product", type: "checkbox", defaultValue: false },
                            ...(user.role === "SUPER_ADMIN"
                              ? [{ name: "approveBelowFloor", label: "Approve below-floor price (Super Admin)", type: "checkbox" as const, defaultValue: false }]
                              : []),
                          ]}
                          submitLabel="Approve & publish"
                          pendingText="Publishing…"
                          variant="primary"
                        />
                        <details className="group">
                          <summary className="cursor-pointer text-xs font-bold text-red-600 hover:text-red-700">Reject this submission</summary>
                          <div className="mt-3">
                            <SchemaForm
                              action={rejectProductFormAction}
                              columns={1}
                              size="sm"
                              fields={[
                                { name: "productId", type: "hidden", defaultValue: p.id },
                                { name: "reason", label: "Reason sent to the supplier", type: "text", placeholder: "e.g. Missing warranty details or uncompetitive price", required: true },
                              ]}
                              submitLabel="Reject submission"
                              pendingText="Rejecting…"
                              variant="outline"
                            />
                          </div>
                        </details>
                      </div>
                    ) : (
                      <p className="mt-4 rounded-lg bg-white px-3 py-2.5 text-xs text-ink-500">
                        {p.status === "ACTIVE" ? (
                          <>
                            Approved and live at <strong className="text-ink-900">{formatKES(p.priceCents)}</strong>.{" "}
                          </>
                        ) : (
                          "This submission is not live. "
                        )}
                        <Link href={`/admin/products/${p.id}`} className="font-bold text-brand-600 hover:underline">
                          Manage in Products →
                        </Link>
                      </p>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
}

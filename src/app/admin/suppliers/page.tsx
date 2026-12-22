import Link from "next/link";
import type { SupplierStatus } from "@prisma/client";
import { CheckCircle2, Clock, MapPin, Phone, Store, XCircle } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { formatDate, cn } from "@/lib/utils";
import { supplierStatusLabel, supplierStatusTone } from "@/lib/status";
import { setSupplierStatusAction, updateSupplierCommissionAction } from "@/app/actions/admin";
import { PageHeader, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { SchemaForm } from "@/components/ui/SchemaForm";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Suppliers" };

const STATUSES: SupplierStatus[] = ["PENDING", "APPROVED", "SUSPENDED", "REJECTED"];

type Props = { searchParams: Promise<{ status?: string }> };

export default async function AdminSuppliersPage({ searchParams }: Props) {
  await requireRole(STAFF_ROLES, "/admin/suppliers");
  const sp = await searchParams;
  const status = typeof sp.status === "string" && STATUSES.includes(sp.status as SupplierStatus) ? (sp.status as SupplierStatus) : "";

  const [suppliers, counts, payoutAgg] = await Promise.all([
    db.supplier.findMany({
      where: status ? { status } : {},
      orderBy: [{ createdAt: "desc" }],
      take: 100,
      include: {
        user: { select: { id: true, name: true, email: true, role: true, lastLoginAt: true } },
        _count: { select: { products: true, subOrders: true, payouts: true, settlements: true } },
      },
    }),
    db.supplier.groupBy({ by: ["status"], _count: { _all: true } }),
    db.payout.groupBy({ by: ["status"], where: { payeeType: "supplier" }, _sum: { amountCents: true }, _count: { _all: true } }),
  ]);
  const total = counts.reduce((s, c) => s + c._count._all, 0);
  const countFor = (s: string) => (s ? (counts.find((c) => c.status === s)?._count._all ?? 0) : total);
  const pendingSupplierPayoutsCents = payoutAgg.filter((p) => ["REQUESTED", "APPROVED", "PROCESSING"].includes(p.status)).reduce((s, p) => s + (p._sum.amountCents ?? 0), 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title="Suppliers"
        description="Verify marketplace suppliers, control their platform fees and monitor fulfilment performance. Approved suppliers can list products and receive orders."
        actions={
          <Link href="/admin/payouts" className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-ink-200 bg-white px-3.5 text-xs font-bold text-ink-700 hover:bg-ink-50">
            Supplier payouts outstanding: <span className="font-extrabold text-ink-900">{formatKES(pendingSupplierPayoutsCents)}</span>
          </Link>
        }
      />

      <div className="flex flex-wrap gap-1.5">
        <Link href="/admin/suppliers" className={cn("rounded-full px-3 py-1.5 text-xs font-bold transition", !status ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}>
          All <span className={!status ? "text-white/70" : "text-ink-400"}>{countFor("")}</span>
        </Link>
        {STATUSES.map((s) => (
          <Link key={s} href={`/admin/suppliers?status=${s}`} className={cn("rounded-full px-3 py-1.5 text-xs font-bold transition", status === s ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}>
            {supplierStatusLabel[s]} <span className={status === s ? "text-white/70" : "text-ink-400"}>{countFor(s)}</span>
          </Link>
        ))}
      </div>

      {suppliers.length === 0 ? (
        <EmptyState icon={<Store className="h-5 w-5" />} title="No suppliers in this view" description="Supplier applications submitted from /suppliers/register will appear here for verification." />
      ) : (
        <div className="space-y-4">
          {suppliers.map((s) => {
            const cats = Array.isArray(s.categories) ? (s.categories as unknown[]).filter((c): c is string => typeof c === "string") : [];
            return (
              <article key={s.id} className="card overflow-hidden">
                <div className="grid grid-cols-1 gap-0 xl:grid-cols-[1fr_340px]">
                  <div className="p-5">
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-lg font-extrabold text-ink-900">{s.businessName}</h2>
                          <Badge tone={supplierStatusTone[s.status]}>{supplierStatusLabel[s.status]}</Badge>
                          <Badge tone="neutral">{s.plan}</Badge>
                        </div>
                        <p className="mt-1 text-xs text-ink-500">
                          Applied {formatDate(s.createdAt)}
                          {s.verifiedAt ? ` · verified ${formatDate(s.verifiedAt)}` : ""}
                          {s.user ? ` · portal user ${s.user.name} (${s.user.email})` : " · no portal login linked"}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {s.status !== "APPROVED" && (
                          <ActionButton action={setSupplierStatusAction} payload={{ supplierId: s.id, status: "APPROVED" }} label="Approve supplier" variant="primary" size="sm" />
                        )}
                        {s.status === "PENDING" && (
                          <ActionButton action={setSupplierStatusAction} payload={{ supplierId: s.id, status: "REJECTED" }} label="Reject" variant="outline" size="sm" confirm={`Reject the supplier application from ${s.businessName}?`} />
                        )}
                        {s.status === "APPROVED" && (
                          <ActionButton action={setSupplierStatusAction} payload={{ supplierId: s.id, status: "SUSPENDED" }} label="Suspend" variant="outline" size="sm" confirm={`Suspend ${s.businessName}? They will lose portal access until reinstated.`} />
                        )}
                        {s.status === "SUSPENDED" && (
                          <ActionButton action={setSupplierStatusAction} payload={{ supplierId: s.id, status: "REJECTED" }} label="Reject" variant="ghost" size="sm" confirm="Reject this suspended supplier?" />
                        )}
                      </div>
                    </div>

                    <div className="mt-4 grid gap-x-6 gap-y-2 text-xs sm:grid-cols-2 lg:grid-cols-3">
                      <p className="flex items-center gap-1.5 text-ink-600">
                        <Store className="h-3.5 w-3.5 text-ink-400" /> {s.contactPerson}
                      </p>
                      <p className="flex items-center gap-1.5 text-ink-600">
                        <Phone className="h-3.5 w-3.5 text-ink-400" /> {s.phone} · {s.email}
                      </p>
                      <p className="flex items-center gap-1.5 text-ink-600">
                        <MapPin className="h-3.5 w-3.5 text-ink-400" /> {s.location}
                      </p>
                      <p className="text-ink-600">
                        <span className="text-ink-400">Reg:</span> {s.regNumber ?? "—"} · <span className="text-ink-400">KRA PIN:</span> {s.kraPin ?? "—"}
                      </p>
                      <p className="text-ink-600">
                        <span className="text-ink-400">Payout:</span> {s.payoutMethod} {s.payoutDetails ? `· ${s.payoutDetails}` : ""}
                      </p>
                      <p className="text-ink-600">
                        <span className="text-ink-400">Capacity:</span> {s.fulfilmentCapacityPerDay ?? "—"} units/day · returns {s.returnPolicyDays}d
                      </p>
                    </div>

                    {cats.length > 0 && (
                      <div className="mt-3 flex flex-wrap gap-1.5">
                        {cats.map((c) => (
                          <span key={c} className="rounded-full bg-ink-50 px-2.5 py-0.5 text-[11px] font-semibold text-ink-600">
                            {c}
                          </span>
                        ))}
                      </div>
                    )}

                    <div className="mt-4 grid grid-cols-2 gap-2 text-center sm:grid-cols-4">
                      <div className="rounded-xl bg-ink-50 p-2.5">
                        <p className="text-lg font-black text-ink-900">{s._count.products}</p>
                        <p className="text-[10px] font-bold uppercase tracking-wide text-ink-400">Products</p>
                      </div>
                      <div className="rounded-xl bg-ink-50 p-2.5">
                        <p className="text-lg font-black text-ink-900">{s._count.subOrders}</p>
                        <p className="text-[10px] font-bold uppercase tracking-wide text-ink-400">Sub-orders</p>
                      </div>
                      <div className="rounded-xl bg-ink-50 p-2.5">
                        <p className="text-lg font-black text-ink-900">{s.fulfilmentScore.toFixed(0)}</p>
                        <p className="text-[10px] font-bold uppercase tracking-wide text-ink-400">Fulfilment score</p>
                      </div>
                      <div className="rounded-xl bg-ink-50 p-2.5">
                        <p className="text-lg font-black text-ink-900">{s.onTimeRate.toFixed(0)}%</p>
                        <p className="text-[10px] font-bold uppercase tracking-wide text-ink-400">On-time rate</p>
                      </div>
                    </div>

                    {s.notes && <p className="mt-3 rounded-xl bg-amber-50 px-3 py-2 text-xs text-ink-700">Internal notes: {s.notes}</p>}
                  </div>

                  <div className="border-t border-ink-100 bg-ink-50/40 p-5 xl:border-l xl:border-t-0">
                    <p className="text-[11px] font-extrabold uppercase tracking-widest text-ink-400">Platform fee on settlements</p>
                    <p className="mt-1 text-sm font-bold text-ink-900">
                      {s.commissionPct != null ? `${s.commissionPct}% of wholesale value` : "No extra platform fee"}
                    </p>
                    <p className="mt-1 text-[11px] leading-relaxed text-ink-500">
                      Deducted from each supplier settlement at the moment the customer return window closes. Leave blank to remove the fee.
                    </p>
                    <div className="mt-3">
                      <SchemaForm
                        action={updateSupplierCommissionAction}
                        size="sm"
                        columns={1}
                        fields={[
                          { name: "supplierId", type: "hidden", defaultValue: s.id },
                          { name: "commissionPct", label: "Platform fee % (0–30)", type: "number", min: 0, max: 30, step: "0.1", defaultValue: s.commissionPct ?? "", placeholder: "e.g. 5" },
                        ]}
                        submitLabel="Save platform fee"
                        pendingText="Saving…"
                      />
                    </div>
                    <div className="mt-4 space-y-1 text-[11px] text-ink-500">
                      <p className="flex items-center gap-1.5">
                        {s.status === "APPROVED" ? <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" /> : s.status === "PENDING" ? <Clock className="h-3.5 w-3.5 text-amber-600" /> : <XCircle className="h-3.5 w-3.5 text-red-500" />}
                        {s.status === "APPROVED" ? "Can submit products and receive orders" : "Cannot sell until approved"}
                      </p>
                      <p>{s._count.settlements} settlement{s._count.settlements === 1 ? "" : "s"} · {s._count.payouts} payout{s._count.payouts === 1 ? "" : "s"}</p>
                      <Link href="/admin/submissions" className="inline-block pt-1 font-bold text-brand-600 hover:underline">
                        Review product submissions →
                      </Link>
                    </div>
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

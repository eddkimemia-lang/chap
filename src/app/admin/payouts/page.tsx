import Link from "next/link";
import type { PayoutStatus, Prisma } from "@prisma/client";
import { Banknote, CheckCircle2, Clock, Download, Store, Users, Wallet } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { formatDate, cn } from "@/lib/utils";
import { payoutStatusLabel, payoutStatusTone, settlementStatusLabel, settlementStatusTone } from "@/lib/status";
import { updatePayoutAction, updatePayoutFormAction } from "@/app/actions/admin";
import { PageHeader, StatCard, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { SchemaForm } from "@/components/ui/SchemaForm";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Payouts" };

const STATUSES: PayoutStatus[] = ["REQUESTED", "APPROVED", "PROCESSING", "PAID", "REJECTED"];
type Props = { searchParams: Promise<{ status?: string; q?: string }> };

export default async function AdminPayoutsPage({ searchParams }: Props) {
  await requireRole(STAFF_ROLES, "/admin/payouts");
  const sp = await searchParams;
  const status = typeof sp.status === "string" && STATUSES.includes(sp.status as PayoutStatus) ? (sp.status as PayoutStatus) : "";
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 60);

  const where: Prisma.PayoutWhereInput = {
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { reference: { contains: q, mode: "insensitive" } },
            { reseller: { code: { contains: q, mode: "insensitive" } } },
            { reseller: { user: { name: { contains: q, mode: "insensitive" } } } },
            { supplier: { businessName: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [payouts, counts, grouped, settlements] = await Promise.all([
    db.payout.findMany({
      where,
      orderBy: [{ requestedAt: "desc" }],
      take: 100,
      include: {
        reseller: { select: { id: true, code: true, payoutPhone: true, status: true, user: { select: { name: true, email: true } } } },
        supplier: { select: { id: true, businessName: true, email: true, phone: true, payoutMethod: true, payoutDetails: true, status: true } },
        processedBy: { select: { name: true } },
      },
    }),
    db.payout.groupBy({ by: ["status"], _count: { _all: true }, _sum: { amountCents: true } }),
    db.payout.groupBy({ by: ["payeeType"], _sum: { amountCents: true }, _count: { _all: true } }),
    db.supplierSettlement.findMany({
      orderBy: { createdAt: "desc" },
      take: 15,
      include: { supplier: { select: { businessName: true } }, subOrder: { select: { order: { select: { orderNumber: true } } } } },
    }),
  ]);

  const totalCount = counts.reduce((s, c) => s + c._count._all, 0);
  const statFor = (s: PayoutStatus) => counts.find((c) => c.status === s);
  const requested = statFor("REQUESTED");
  const inProgress = ["APPROVED", "PROCESSING"].reduce((s, st) => s + (statFor(st as PayoutStatus)?._sum.amountCents ?? 0), 0);
  const inProgressCount = ["APPROVED", "PROCESSING"].reduce((s, st) => s + (statFor(st as PayoutStatus)?._count._all ?? 0), 0);
  const paid = statFor("PAID");
  const countFor = (s: string) => (s ? (statFor(s as PayoutStatus)?._count._all ?? 0) : totalCount);

  const tabHref = (s: string) => {
    const params = new URLSearchParams();
    if (s) params.set("status", s);
    if (q) params.set("q", q);
    return `/admin/payouts${params.toString() ? `?${params.toString()}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payouts & settlements"
        description="Process withdrawal requests from resellers and suppliers. Marking a payout paid settles the underlying commissions or supplier settlements automatically."
        actions={
          <a href="/api/admin/export?type=payouts" className={buttonClasses("outline", "sm")}>
            <Download className="h-3.5 w-3.5" /> Export payouts CSV
          </a>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Awaiting approval" value={formatKES(requested?._sum.amountCents ?? 0)} hint={`${requested?._count._all ?? 0} new request${(requested?._count._all ?? 0) === 1 ? "" : "s"}`} icon={<Clock className="h-5 w-5" />} tone={(requested?._count._all ?? 0) > 0 ? "warning" : "success"} />
        <StatCard label="Approved / processing" value={formatKES(inProgress)} hint={`${inProgressCount} payout${inProgressCount === 1 ? "" : "s"} ready to send`} icon={<Wallet className="h-5 w-5" />} tone="info" />
        <StatCard label="Paid to date" value={formatKES(paid?._sum.amountCents ?? 0)} hint={`${paid?._count._all ?? 0} completed payout${(paid?._count._all ?? 0) === 1 ? "" : "s"}`} icon={<Banknote className="h-5 w-5" />} tone="success" />
        <StatCard
          label="By payee type"
          value={`${grouped.find((g) => g.payeeType === "reseller")?._count._all ?? 0} resellers`}
          hint={`${formatKES(grouped.find((g) => g.payeeType === "reseller")?._sum.amountCents ?? 0)} · ${grouped.find((g) => g.payeeType === "supplier")?._count._all ?? 0} suppliers (${formatKES(grouped.find((g) => g.payeeType === "supplier")?._sum.amountCents ?? 0)}) all-time`}
          icon={<Users className="h-5 w-5" />}
        />
      </div>

      <div className="card p-4">
        <div className="flex flex-wrap gap-1.5">
          <Link href={tabHref("")} className={cn("rounded-full px-3 py-1.5 text-xs font-bold transition", !status ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}>
            All <span className={!status ? "text-white/70" : "text-ink-400"}>{countFor("")}</span>
          </Link>
          {STATUSES.map((s) => (
            <Link key={s} href={tabHref(s)} className={cn("rounded-full px-3 py-1.5 text-xs font-bold transition", status === s ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}>
              {payoutStatusLabel[s]} <span className={status === s ? "text-white/70" : "text-ink-400"}>{countFor(s)}</span>
            </Link>
          ))}
        </div>
        <form method="get" className="mt-3 flex gap-2">
          {status && <input type="hidden" name="status" value={status} />}
          <input name="q" defaultValue={q} placeholder="Search reseller code, name, supplier or reference" className="input flex-1" aria-label="Search payouts" />
          <button type="submit" className="inline-flex h-11 items-center justify-center rounded-xl bg-ink-900 px-4 text-sm font-bold text-white hover:bg-ink-800">
            Search
          </button>
          {q && (
            <Link href={tabHref(status)} className="inline-flex h-11 items-center justify-center rounded-xl border border-ink-200 px-4 text-sm font-bold text-ink-700 hover:bg-ink-50">
              Clear
            </Link>
          )}
        </form>
      </div>

      {payouts.length === 0 ? (
        <EmptyState icon={<Banknote className="h-5 w-5" />} title="No payout requests here" description="When resellers or suppliers request withdrawals from their portals, they appear here for finance to process." />
      ) : (
        <div className="space-y-4">
          {payouts.map((p) => {
            const isReseller = p.payeeType === "reseller";
            const payeeName = isReseller ? (p.reseller?.user.name ?? "Reseller") : (p.supplier?.businessName ?? "Supplier");
            const destination = isReseller ? `M-Pesa · ${p.reseller?.payoutPhone ?? "—"}` : `${p.supplier?.payoutMethod === "BANK" ? "Bank transfer" : "M-Pesa"} · ${p.supplier?.payoutDetails ?? "—"}`;
            const open = !["PAID", "REJECTED"].includes(p.status);
            return (
              <article key={p.id} className="card p-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <Badge tone={isReseller ? "brand" : "accent"}>
                        {isReseller ? <Users className="h-3 w-3" /> : <Store className="h-3 w-3" />}
                        {isReseller ? "Reseller" : "Supplier"}
                      </Badge>
                      <h2 className="text-base font-extrabold text-ink-900">{payeeName}</h2>
                      {isReseller && p.reseller && <span className="rounded-md bg-ink-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">{p.reseller.code}</span>}
                      <Badge tone={payoutStatusTone[p.status]}>{payoutStatusLabel[p.status]}</Badge>
                    </div>
                    <p className="mt-1.5 text-2xl font-black tracking-tight text-ink-900">{formatKES(p.amountCents)}</p>
                    <p className="mt-0.5 text-xs text-ink-600">
                      Send to: <strong className="text-ink-800">{destination}</strong>
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-500">
                      Requested {formatDate(p.requestedAt, true)}
                      {p.processedAt ? ` · processed ${formatDate(p.processedAt, true)}` : ""}
                      {p.processedBy ? ` by ${p.processedBy.name}` : ""}
                    </p>
                    {p.reference && (
                      <p className="mt-1 inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 font-mono text-xs font-bold text-emerald-800">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Payment reference: {p.reference}
                      </p>
                    )}
                    {p.notes && <p className="mt-1.5 text-xs text-ink-500">Note: {p.notes}</p>}
                  </div>

                  {open && (
                    <div className="w-full shrink-0 space-y-3 lg:w-[380px]">
                      {(p.status === "REQUESTED" || p.status === "APPROVED") && (
                        <div className="flex flex-wrap gap-2">
                          {p.status === "REQUESTED" && (
                            <ActionButton action={updatePayoutAction} payload={{ payoutId: p.id, action: "APPROVE" }} label="Approve request" variant="primary" size="sm" />
                          )}
                          {p.status === "APPROVED" && (
                            <ActionButton action={updatePayoutAction} payload={{ payoutId: p.id, action: "PROCESS" }} label="Mark processing" variant="outline" size="sm" />
                          )}
                          <ActionButton
                            action={updatePayoutAction}
                            payload={{ payoutId: p.id, action: "REJECT", note: "Rejected by finance — contact support for details" }}
                            label="Reject"
                            variant="outline"
                            size="sm"
                            confirm={`Reject this ${formatKES(p.amountCents)} payout request? Reserved commissions will be released.`}
                          />
                        </div>
                      )}
                      <div className="rounded-xl border border-ink-100 bg-ink-50/50 p-3">
                        <p className="mb-2 text-xs font-bold text-ink-700">Mark as paid (after sending the money)</p>
                        <SchemaForm
                          action={updatePayoutFormAction}
                          columns={1}
                          size="sm"
                          fields={[
                            { name: "payoutId", type: "hidden", defaultValue: p.id },
                            { name: "action", type: "hidden", defaultValue: "PAID" },
                            { name: "reference", label: "Payment reference", type: "text", required: true, placeholder: "M-Pesa code or bank transaction ref" },
                            { name: "note", label: "Note (optional)", type: "text" },
                          ]}
                          submitLabel="Mark paid"
                          pendingText="Recording…"
                          variant="primary"
                        />
                      </div>
                    </div>
                  )}
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Supplier settlements */}
      <section className="card overflow-hidden">
        <div className="border-b border-ink-100 px-5 py-4">
          <h2 className="text-base font-extrabold text-ink-900">Recent supplier settlements</h2>
          <p className="text-xs text-ink-500">Created when a supplier sub-order is delivered; they clear to payable after the customer return window and are settled by supplier payouts.</p>
        </div>
        {settlements.length === 0 ? (
          <p className="p-5 text-sm text-ink-500">No supplier settlements yet. They are created automatically when a supplier-fulfilled sub-order is delivered.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3">Supplier</th>
                  <th className="px-3 py-3">Order</th>
                  <th className="px-3 py-3 text-right">Gross</th>
                  <th className="px-3 py-3 text-right">Platform fee</th>
                  <th className="px-3 py-3 text-right">Net payable</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Created</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {settlements.map((s) => (
                  <tr key={s.id} className="hover:bg-ink-50/40">
                    <td className="px-5 py-3 font-bold text-ink-900">{s.supplier.businessName}</td>
                    <td className="px-3 py-3 font-mono text-xs text-ink-600">{s.subOrder?.order.orderNumber ?? "—"}</td>
                    <td className="px-3 py-3 text-right text-ink-700">{formatKES(s.grossCents)}</td>
                    <td className="px-3 py-3 text-right text-ink-500">{s.commissionCents > 0 ? `− ${formatKES(s.commissionCents)}` : "—"}</td>
                    <td className="px-3 py-3 text-right font-bold text-ink-900">{formatKES(s.netCents)}</td>
                    <td className="px-3 py-3">
                      <Badge tone={settlementStatusTone[s.status]}>{settlementStatusLabel[s.status]}</Badge>
                    </td>
                    <td className="px-5 py-3 text-right text-xs text-ink-500">{formatDate(s.createdAt)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

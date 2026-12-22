import Link from "next/link";
import type { PaymentStatus } from "@prisma/client";
import { Banknote, CheckCircle2, Clock, Download, Receipt, RotateCcw } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { formatDate, cn } from "@/lib/utils";
import { paymentStatusLabel, paymentStatusTone, refundStatusLabel, refundStatusTone } from "@/lib/status";
import { processRefundAction, processRefundFormAction } from "@/app/actions/admin";
import { PageHeader, StatCard, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { SchemaForm } from "@/components/ui/SchemaForm";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Payments & refunds" };

const PAY_STATUSES: PaymentStatus[] = ["INITIATED", "AWAITING_CONFIRMATION", "PARTIALLY_PAID", "PAID", "FAILED", "CANCELLED", "PARTIALLY_REFUNDED", "REFUNDED"];

type Props = { searchParams: Promise<{ pstatus?: string }> };

export default async function AdminFinancePage({ searchParams }: Props) {
  await requireRole(STAFF_ROLES, "/admin/finance");
  const sp = await searchParams;
  const pstatus = typeof sp.pstatus === "string" && PAY_STATUSES.includes(sp.pstatus as PaymentStatus) ? (sp.pstatus as PaymentStatus) : "";

  const [paidAgg, refundRequestedAgg, refundProcessedAgg, refundQueue, recentRefunds, payments, paymentGroups, ordersPaidCount] = await Promise.all([
    db.payment.aggregate({ where: { status: "PAID" }, _sum: { amountCents: true }, _count: { _all: true } }),
    db.refund.aggregate({ where: { status: "REQUESTED" }, _sum: { amountCents: true }, _count: { _all: true } }),
    db.refund.aggregate({ where: { status: "PROCESSED" }, _sum: { amountCents: true }, _count: { _all: true } }),
    db.refund.findMany({
      where: { status: { in: ["REQUESTED", "APPROVED"] } },
      orderBy: { createdAt: "asc" },
      include: { order: { select: { id: true, orderNumber: true, email: true, phone: true, totalCents: true, paymentStatus: true, status: true } } },
    }),
    db.refund.findMany({
      where: { status: { in: ["PROCESSED", "REJECTED"] } },
      orderBy: { createdAt: "desc" },
      take: 20,
      include: { order: { select: { id: true, orderNumber: true } }, processedBy: { select: { name: true } } },
    }),
    db.payment.findMany({
      where: pstatus ? { status: pstatus } : {},
      orderBy: { initiatedAt: "desc" },
      take: 40,
      include: { order: { select: { id: true, orderNumber: true, email: true } } },
    }),
    db.payment.groupBy({ by: ["status"], _count: { _all: true } }),
    db.order.count({ where: { paymentStatus: "PAID" } }),
  ]);

  const totalPayments = paymentGroups.reduce((s, g) => s + g._count._all, 0);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Payments & refunds"
        description="Reconcile payment attempts, verify manual settlements and work the refund queue. Orders are only marked paid after verified confirmation."
        actions={
          <>
            <a href="/api/admin/export?type=orders" className={buttonClasses("outline", "sm")}>
              <Download className="h-3.5 w-3.5" /> Export orders CSV
            </a>
            <a href="/api/admin/export?type=payouts" className={buttonClasses("outline", "sm")}>
              <Download className="h-3.5 w-3.5" /> Export payouts CSV
            </a>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Verified payments" value={formatKES(paidAgg._sum.amountCents ?? 0)} hint={`${paidAgg._count._all} payment${paidAgg._count._all === 1 ? "" : "s"} · ${ordersPaidCount} paid order${ordersPaidCount === 1 ? "" : "s"}`} icon={<CheckCircle2 className="h-5 w-5" />} tone="success" />
        <StatCard label="Refunds awaiting review" value={formatKES(refundRequestedAgg._sum.amountCents ?? 0)} hint={`${refundRequestedAgg._count._all} request${refundRequestedAgg._count._all === 1 ? "" : "s"} awaiting approval`} icon={<Clock className="h-5 w-5" />} tone={(refundRequestedAgg._count._all ?? 0) > 0 ? "warning" : "default"} />
        <StatCard label="Refunded to date" value={formatKES(refundProcessedAgg._sum.amountCents ?? 0)} hint={`${refundProcessedAgg._count._all} processed refund${refundProcessedAgg._count._all === 1 ? "" : "s"}`} icon={<RotateCcw className="h-5 w-5" />} tone="info" />
        <StatCard label="Payment attempts" value={totalPayments} hint={`${paymentGroups.find((g) => g.status === "PAID")?._count._all ?? 0} paid · ${paymentGroups.find((g) => g.status === "FAILED")?._count._all ?? 0} failed · ${(paymentGroups.find((g) => g.status === "INITIATED")?._count._all ?? 0) + (paymentGroups.find((g) => g.status === "AWAITING_CONFIRMATION")?._count._all ?? 0)} pending`} icon={<Receipt className="h-5 w-5" />} tone="brand" />
      </div>

      {/* Refund queue */}
      <section className="card overflow-hidden">
        <div className="border-b border-ink-100 px-5 py-4">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
            <RotateCcw className="h-4 w-4 text-amber-600" /> Refund queue ({refundQueue.length})
          </h2>
          <p className="text-xs text-ink-500">Approve legitimate returns, reject invalid claims, then mark processed once the money has actually been sent back.</p>
        </div>
        {refundQueue.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={<Banknote className="h-5 w-5" />} title="No open refund requests" description="Customer return requests and cancellation refunds will appear here." />
          </div>
        ) : (
          <ul className="divide-y divide-ink-100">
            {refundQueue.map((r) => (
              <li key={r.id} className="grid grid-cols-1 gap-4 p-5 lg:grid-cols-[1fr_360px]">
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <Link href={`/admin/orders/${r.order.id}`} className="font-mono text-sm font-extrabold text-brand-600 hover:underline">
                      {r.order.orderNumber}
                    </Link>
                    <Badge tone={refundStatusTone[r.status]}>{refundStatusLabel[r.status]}</Badge>
                  </div>
                  <p className="mt-1 text-2xl font-black text-ink-900">{formatKES(r.amountCents)}</p>
                  <p className="mt-1 text-xs text-ink-600">
                    Order total {formatKES(r.order.totalCents)} · {r.order.email} · {r.order.phone}
                  </p>
                  <p className="mt-2 rounded-xl bg-ink-50 px-3 py-2 text-xs text-ink-700">
                    <span className="font-bold text-ink-500">Reason:</span> {r.reason}
                  </p>
                  <p className="mt-1 text-[11px] text-ink-400">Requested {formatDate(r.createdAt, true)}</p>
                </div>
                <div className="space-y-3">
                  {r.status === "REQUESTED" && (
                    <div className="flex flex-wrap gap-2">
                      <ActionButton action={processRefundAction} payload={{ refundId: r.id, action: "APPROVE" }} label="Approve refund" variant="primary" size="sm" />
                      <ActionButton action={processRefundAction} payload={{ refundId: r.id, action: "REJECT" }} label="Reject" variant="outline" size="sm" confirm="Reject this refund request? The customer will be notified." />
                      <Link href={`/admin/orders/${r.order.id}`} className={buttonClasses("ghost", "sm")}>
                        View order
                      </Link>
                    </div>
                  )}
                  {r.status === "APPROVED" && (
                    <div className="rounded-xl border border-ink-100 bg-ink-50/60 p-3">
                      <p className="mb-2 text-xs font-semibold text-ink-600">After sending the money back (M-Pesa reversal / bank / cash), record the reference:</p>
                      <SchemaForm
                        action={processRefundFormAction}
                        columns={1}
                        size="sm"
                        fields={[
                          { name: "refundId", type: "hidden", defaultValue: r.id },
                          { name: "reference", label: "Refund reference", type: "text", placeholder: "e.g. M-Pesa reversal code" },
                        ]}
                        submitLabel="Mark refund processed"
                        pendingText="Processing…"
                        variant="primary"
                      />
                    </div>
                  )}
                </div>
              </li>
            ))}
          </ul>
        )}
      </section>

      {/* Payments ledger */}
      <section className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-ink-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <h2 className="text-base font-extrabold text-ink-900">Payment ledger</h2>
            <p className="text-xs text-ink-500">Latest 40 attempts across M-Pesa, card, manual and cash-on-delivery. Open an order to confirm or reconcile a payment.</p>
          </div>
          <div className="flex flex-wrap gap-1.5">
            <Link href="/admin/finance" className={cn("rounded-full px-3 py-1 text-xs font-bold", !pstatus ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}>
              All <span className="opacity-60">{totalPayments}</span>
            </Link>
            {PAY_STATUSES.map((s) => (
              <Link key={s} href={`/admin/finance?pstatus=${s}`} className={cn("rounded-full px-3 py-1 text-xs font-bold", pstatus === s ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}>
                {paymentStatusLabel[s]} <span className="opacity-60">{paymentGroups.find((g) => g.status === s)?._count._all ?? 0}</span>
              </Link>
            ))}
          </div>
        </div>
        {payments.length === 0 ? (
          <p className="p-5 text-sm text-ink-500">No payment attempts in this view.</p>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3">Initiated</th>
                  <th className="px-3 py-3">Order</th>
                  <th className="px-3 py-3">Provider</th>
                  <th className="px-3 py-3 text-right">Amount</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Reference / phone</th>
                  <th className="px-5 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-ink-50/40">
                    <td className="px-5 py-3 text-xs text-ink-600">
                      {formatDate(p.initiatedAt, true)}
                      {p.confirmedAt && <span className="block text-[10px] text-emerald-700">confirmed {formatDate(p.confirmedAt)}</span>}
                    </td>
                    <td className="px-3 py-3">
                      <Link href={`/admin/orders/${p.order.id}`} className="font-mono text-xs font-extrabold text-brand-600 hover:underline">
                        {p.order.orderNumber}
                      </Link>
                      <p className="text-[11px] text-ink-400">{p.order.email}</p>
                    </td>
                    <td className="px-3 py-3 text-xs font-bold text-ink-700">{p.provider === "MPESA" ? "M-Pesa" : p.provider === "COD" ? "Pay on delivery" : p.provider === "MANUAL" ? "Manual / bank" : p.provider === "INSTALLMENT" ? "Lipa Mdogo Mdogo" : "Card"}</td>
                    <td className="px-3 py-3 text-right font-bold text-ink-900">{formatKES(p.amountCents)}</td>
                    <td className="px-3 py-3">
                      <Badge tone={paymentStatusTone[p.status]}>{paymentStatusLabel[p.status]}</Badge>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      {p.reference && <span className="block font-mono font-bold text-emerald-700">{p.reference}</span>}
                      {p.phone && <span className="block text-ink-500">{p.phone}</span>}
                      {!p.reference && !p.phone && <span className="text-ink-400">—</span>}
                    </td>
                    <td className="px-5 py-3 text-xs text-ink-500">
                      {p.resultDesc ? <span className="line-clamp-2">{p.resultDesc}</span> : <span className="text-ink-400">—</span>}
                      <Link href={`/admin/orders/${p.order.id}`} className="mt-1 block text-[11px] font-bold text-brand-600 hover:underline">
                        Reconcile on order →
                      </Link>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      {/* Closed refunds */}
      {recentRefunds.length > 0 && (
        <section className="card overflow-hidden">
          <div className="border-b border-ink-100 px-5 py-4">
            <h2 className="text-base font-extrabold text-ink-900">Closed refunds</h2>
            <p className="text-xs text-ink-500">Recently processed or rejected refunds</p>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3">Order</th>
                  <th className="px-3 py-3 text-right">Amount</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3">Reason</th>
                  <th className="px-5 py-3 text-right">Processed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {recentRefunds.map((r) => (
                  <tr key={r.id}>
                    <td className="px-5 py-3">
                      <Link href={`/admin/orders/${r.order.id}`} className="font-mono text-xs font-extrabold text-brand-600 hover:underline">
                        {r.order.orderNumber}
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-right font-bold text-ink-900">{formatKES(r.amountCents)}</td>
                    <td className="px-3 py-3">
                      <Badge tone={refundStatusTone[r.status]}>{refundStatusLabel[r.status]}</Badge>
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-600">
                      <span className="line-clamp-1">{r.reason}</span>
                    </td>
                    <td className="px-5 py-3 text-right text-xs text-ink-500">
                      {r.processedAt ? formatDate(r.processedAt) : "—"}
                      {r.processedBy ? ` · ${r.processedBy.name}` : ""}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}

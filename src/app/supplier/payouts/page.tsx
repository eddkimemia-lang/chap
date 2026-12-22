import { redirect } from "next/navigation";
import { Banknote, Clock, Wallet } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { formatKES } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { payoutStatusLabel, payoutStatusTone, settlementStatusLabel, settlementStatusTone } from "@/lib/status";
import { supplierSettlementSummary } from "@/modules/suppliers/service";
import { supplierRequestPayoutAction } from "@/app/actions/supplier";
import { PageHeader, StatCard, Notice, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { SchemaForm } from "@/components/ui/SchemaForm";

export const metadata = { title: "Settlements & Payouts" };

export default async function SupplierPayoutsPage() {
  const user = await requireRole(["SUPPLIER"], "/supplier/payouts");
  const supplier = await db.supplier.findUnique({ where: { userId: user.id } });
  if (!supplier) redirect("/suppliers/register");

  const [summary, payouts, settlements] = await Promise.all([
    supplierSettlementSummary(supplier.id),
    db.payout.findMany({ where: { supplierId: supplier.id }, orderBy: { requestedAt: "desc" }, take: 30 }),
    db.supplierSettlement.findMany({
      where: { supplierId: supplier.id },
      orderBy: { createdAt: "desc" },
      take: 40,
      include: { subOrder: { select: { order: { select: { orderNumber: true } } } } },
    }),
  ]);

  const approved = supplier.status === "APPROVED";
  const minRequestCents = 100_000;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Settlements & payouts"
        description="How you get paid: when an order is delivered, CHAP creates a settlement for your wholesale value. After the customer return window it becomes payable, and you can request a payout."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Available to withdraw" value={formatKES(summary.availableCents)} hint={`${formatKES(summary.reservedCents)} reserved for pending requests`} icon={<Wallet className="h-5 w-5" />} tone="success" />
        <StatCard label="Pending (return window)" value={formatKES(summary.pendingCents)} hint="Clears after the return window closes" icon={<Clock className="h-5 w-5" />} tone="warning" />
        <StatCard label="Approved, awaiting payout" value={formatKES(summary.approvedCents)} hint="Included in your available balance" icon={<Banknote className="h-5 w-5" />} tone="brand" />
        <StatCard label="Paid to date" value={formatKES(summary.paidCents)} hint="Total settlements paid out" icon={<Banknote className="h-5 w-5" />} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[380px_1fr]">
        <section className="card h-fit p-5 sm:p-6">
          <h2 className="text-base font-extrabold text-ink-900">Request a payout</h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-500">
            Payouts are sent via <strong className="text-ink-700">{supplier.payoutMethod === "BANK" ? "bank transfer" : "M-Pesa"}</strong>
            {supplier.payoutDetails ? (
              <>
                {" "}
                to <strong className="text-ink-700">{supplier.payoutDetails}</strong>
              </>
            ) : null}
            . Minimum request {formatKES(minRequestCents)}.
          </p>
          {!approved ? (
            <Notice tone="warning" className="mt-4">
              Payout requests unlock once your supplier account is approved.
            </Notice>
          ) : summary.availableCents < minRequestCents ? (
            <Notice tone="info" className="mt-4">
              You need at least {formatKES(minRequestCents)} available to request a payout. You currently have {formatKES(summary.availableCents)} available.
            </Notice>
          ) : (
            <div className="mt-4">
              <SchemaForm
                action={supplierRequestPayoutAction}
                columns={1}
                fields={[
                  {
                    name: "amountKes",
                    label: "Amount (KES)",
                    type: "number",
                    required: true,
                    min: minRequestCents / 100,
                    max: Math.floor(summary.availableCents / 100),
                    step: "0.01",
                    defaultValue: Math.floor(summary.availableCents / 100),
                    hint: `Available: ${formatKES(summary.availableCents)}`,
                  },
                ]}
                submitLabel="Request payout"
                pendingText="Submitting…"
                resetOnSuccess
              />
            </div>
          )}
          <div className="mt-5 rounded-xl bg-ink-50 p-3.5 text-[11px] leading-relaxed text-ink-500">
            <strong className="text-ink-700">Settlement formula:</strong> your wholesale value for delivered items, less any platform fee agreed on your
            supplier account. Finance processes payout requests within 1–2 business days.
          </div>
        </section>

        <div className="space-y-6">
          <section className="card overflow-hidden">
            <div className="border-b border-ink-100 px-5 py-4">
              <h2 className="text-base font-extrabold text-ink-900">Payout history</h2>
              <p className="text-xs text-ink-500">Requests you have submitted</p>
            </div>
            {payouts.length === 0 ? (
              <div className="p-5">
                <EmptyState icon={<Wallet className="h-5 w-5" />} title="No payout requests yet" description="Once you have an available balance, request a payout and it will appear here with its status." />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[560px] text-sm">
                  <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                    <tr>
                      <th className="px-5 py-3">Requested</th>
                      <th className="px-3 py-3 text-right">Amount</th>
                      <th className="px-3 py-3">Method</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-5 py-3">Reference</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {payouts.map((p) => (
                      <tr key={p.id}>
                        <td className="px-5 py-3 text-ink-600">{formatDate(p.requestedAt, true)}</td>
                        <td className="px-3 py-3 text-right font-bold text-ink-900">{formatKES(p.amountCents)}</td>
                        <td className="px-3 py-3 text-ink-600">{p.method === "BANK" ? "Bank transfer" : "M-Pesa"}</td>
                        <td className="px-3 py-3">
                          <Badge tone={payoutStatusTone[p.status]}>{payoutStatusLabel[p.status]}</Badge>
                        </td>
                        <td className="px-5 py-3 text-ink-500">{p.reference ?? (p.processedAt ? formatDate(p.processedAt) : "—")}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="card overflow-hidden">
            <div className="border-b border-ink-100 px-5 py-4">
              <h2 className="text-base font-extrabold text-ink-900">Settlements</h2>
              <p className="text-xs text-ink-500">Created automatically for each delivered sub-order</p>
            </div>
            {settlements.length === 0 ? (
              <div className="p-5 text-sm text-ink-500">No settlements yet. They appear here when your orders are delivered.</div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[680px] text-sm">
                  <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                    <tr>
                      <th className="px-5 py-3">Order</th>
                      <th className="px-3 py-3">Created</th>
                      <th className="px-3 py-3 text-right">Gross</th>
                      <th className="px-3 py-3 text-right">Platform fee</th>
                      <th className="px-3 py-3 text-right">Net payable</th>
                      <th className="px-5 py-3">Status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {settlements.map((s) => (
                      <tr key={s.id}>
                        <td className="px-5 py-3 font-bold text-ink-900">{s.subOrder?.order.orderNumber ?? "—"}</td>
                        <td className="px-3 py-3 text-ink-500">{formatDate(s.createdAt)}</td>
                        <td className="px-3 py-3 text-right text-ink-700">{formatKES(s.grossCents)}</td>
                        <td className="px-3 py-3 text-right text-ink-500">{s.commissionCents > 0 ? `− ${formatKES(s.commissionCents)}` : "—"}</td>
                        <td className="px-3 py-3 text-right font-bold text-ink-900">{formatKES(s.netCents)}</td>
                        <td className="px-5 py-3">
                          <Badge tone={settlementStatusTone[s.status]}>{settlementStatusLabel[s.status]}</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

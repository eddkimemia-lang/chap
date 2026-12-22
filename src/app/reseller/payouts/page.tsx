import { redirect } from "next/navigation";
import { Banknote, Clock, Wallet } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { formatKES } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { getSettings } from "@/lib/settings";
import { payoutStatusLabel, payoutStatusTone } from "@/lib/status";
import { getResellerBalance } from "@/modules/commissions/service";
import { resellerRequestPayoutAction } from "@/app/actions/reseller";
import { PageHeader, StatCard, Notice, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { SchemaForm } from "@/components/ui/SchemaForm";

export const metadata = { title: "Withdrawals" };

export default async function ResellerPayoutsPage() {
  const user = await requireRole(["RESELLER"], "/reseller/payouts");
  const reseller = await db.reseller.findUnique({
    where: { userId: user.id },
    select: { id: true, code: true, status: true, payoutPhone: true },
  });
  if (!reseller) redirect("/resellers/register");

  const settings = await getSettings();
  const [balance, reservedAgg, payouts] = await Promise.all([
    getResellerBalance(reseller.id),
    db.payout.aggregate({
      where: { resellerId: reseller.id, status: { in: ["REQUESTED", "APPROVED", "PROCESSING"] } },
      _sum: { amountCents: true },
    }),
    db.payout.findMany({
      where: { resellerId: reseller.id },
      orderBy: { requestedAt: "desc" },
      take: 40,
      include: { processedBy: { select: { name: true } } },
    }),
  ]);

  const reserved = reservedAgg._sum.amountCents ?? 0;
  const available = Math.max(0, balance.approvedCents - reserved);
  const minCents = settings.resellerMinPayoutCents;
  const approved = reseller.status === "APPROVED";
  const canRequest = approved && available >= minCents;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Withdrawals"
        description={`Cash out your cleared commissions directly to M-Pesa (${reseller.payoutPhone}). Payouts are processed by the CHAP finance team, usually within 1–2 business days.`}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Available to withdraw" value={formatKES(available)} hint={`${formatKES(reserved)} reserved for pending requests`} icon={<Wallet className="h-5 w-5" />} tone="success" />
        <StatCard label="Clearing (return window)" value={formatKES(balance.clearingCents)} hint="Becomes withdrawable after the return window" icon={<Clock className="h-5 w-5" />} tone="warning" />
        <StatCard label="Pending commissions" value={formatKES(balance.pendingCents)} hint="Order paid, awaiting delivery" icon={<Clock className="h-5 w-5" />} tone="info" />
        <StatCard label="Paid to date" value={formatKES(balance.paidCents)} hint="Settled withdrawals" icon={<Banknote className="h-5 w-5" />} tone="brand" />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[380px_1fr]">
        <section className="card h-fit p-5 sm:p-6">
          <h2 className="text-base font-extrabold text-ink-900">Request a withdrawal</h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-500">
            Funds are sent to <strong className="text-ink-700">{reseller.payoutPhone}</strong> via M-Pesa. Minimum withdrawal {formatKES(minCents)}.
          </p>

          {!approved ? (
            <Notice tone="warning" className="mt-4">
              Withdrawals unlock once your reseller account is approved.
            </Notice>
          ) : !canRequest ? (
            <Notice tone="info" className="mt-4">
              You need at least {formatKES(minCents)} available to withdraw. You currently have {formatKES(available)} available
              {balance.clearingCents > 0 ? ` and ${formatKES(balance.clearingCents)} clearing` : ""}.
            </Notice>
          ) : (
            <div className="mt-4">
              <SchemaForm
                action={resellerRequestPayoutAction}
                columns={1}
                fields={[
                  {
                    name: "amountKes",
                    label: "Amount (KES)",
                    type: "number",
                    required: true,
                    min: minCents / 100,
                    max: Math.floor(available / 100),
                    step: "0.01",
                    defaultValue: Math.floor(available / 100),
                    hint: `Available: ${formatKES(available)} · Min: ${formatKES(minCents)}`,
                  },
                ]}
                submitLabel="Request withdrawal"
                pendingText="Submitting…"
                resetOnSuccess={false}
              />
            </div>
          )}

          <div className="mt-5 rounded-xl bg-ink-50 p-3.5 text-[11px] leading-relaxed text-ink-500">
            <strong className="text-ink-700">How to earn faster:</strong> share product links on WhatsApp status, Facebook groups and TikTok. Commissions clear
            {" "}
            {settings.returnWindowDays} days after delivery — then they become available here.
          </div>
        </section>

        <section className="card overflow-hidden">
          <div className="border-b border-ink-100 px-5 py-4">
            <h2 className="text-base font-extrabold text-ink-900">Withdrawal history</h2>
            <p className="text-xs text-ink-500">Requests you have submitted and their status</p>
          </div>
          {payouts.length === 0 ? (
            <div className="p-5">
              <EmptyState icon={<Wallet className="h-5 w-5" />} title="No withdrawals yet" description="Once you have a cleared balance, request your first withdrawal and it will appear here with its status." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[640px] text-sm">
                <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                  <tr>
                    <th className="px-5 py-3">Requested</th>
                    <th className="px-3 py-3 text-right">Amount</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-3 py-3">Reference</th>
                    <th className="px-5 py-3 text-right">Processed</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {payouts.map((p) => (
                    <tr key={p.id} className="hover:bg-ink-50/40">
                      <td className="px-5 py-3 text-ink-600">{formatDate(p.requestedAt, true)}</td>
                      <td className="px-3 py-3 text-right font-extrabold text-ink-900">{formatKES(p.amountCents)}</td>
                      <td className="px-3 py-3">
                        <Badge tone={payoutStatusTone[p.status]}>{payoutStatusLabel[p.status]}</Badge>
                      </td>
                      <td className="px-3 py-3 text-xs text-ink-500">
                        {p.status === "REJECTED" ? (p.notes ?? "Rejected") : (p.reference ?? "—")}
                      </td>
                      <td className="px-5 py-3 text-right text-xs text-ink-500">
                        {p.processedAt ? (
                          <>
                            {formatDate(p.processedAt)}
                            {p.processedBy ? <span className="block text-[10px] text-ink-400">by {p.processedBy.name}</span> : null}
                          </>
                        ) : (
                          "—"
                        )}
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
  );
}

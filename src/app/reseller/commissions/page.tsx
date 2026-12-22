import Link from "next/link";
import { redirect } from "next/navigation";
import { Banknote, Clock, Percent, RotateCcw, Wallet } from "lucide-react";
import type { CommissionStatus } from "@prisma/client";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { formatKES } from "@/lib/money";
import { formatDate, cn } from "@/lib/utils";
import { getSettings } from "@/lib/settings";
import { commissionStatusLabel, commissionStatusTone } from "@/lib/status";
import { getResellerBalance } from "@/modules/commissions/service";
import { PageHeader, StatCard, EmptyState, Pagination } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";

export const metadata = { title: "Commissions" };

const FILTERS: { value: string; label: string; statuses?: CommissionStatus[] }[] = [
  { value: "", label: "All" },
  { value: "pending", label: "Pending", statuses: ["PENDING"] },
  { value: "clearing", label: "Clearing", statuses: ["CLEARING"] },
  { value: "approved", label: "Approved", statuses: ["APPROVED"] },
  { value: "paid", label: "Paid", statuses: ["PAID"] },
  { value: "reversed", label: "Cancelled / reversed", statuses: ["CANCELLED", "REVERSED"] },
];
const PER_PAGE = 25;

type Props = { searchParams: Promise<{ status?: string; page?: string }> };

export default async function ResellerCommissionsPage({ searchParams }: Props) {
  const user = await requireRole(["RESELLER"], "/reseller/commissions");
  const reseller = await db.reseller.findUnique({ where: { userId: user.id }, select: { id: true, status: true } });
  if (!reseller) redirect("/resellers/register");

  const sp = await searchParams;
  const filter = FILTERS.find((f) => f.value === (sp.status ?? "")) ?? FILTERS[0];
  const pageParam = Number(sp.page ?? "1");
  const page = Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;

  const where = { resellerId: reseller.id, ...(filter.statuses ? { status: { in: filter.statuses } } : {}) };
  const [balance, settings, total, commissions, reservedAgg] = await Promise.all([
    getResellerBalance(reseller.id),
    getSettings(),
    db.resellerCommission.count({ where }),
    db.resellerCommission.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: {
        order: { select: { orderNumber: true, status: true } },
        orderItem: { select: { name: true, quantity: true, imageUrl: true } },
      },
    }),
    db.payout.aggregate({ where: { resellerId: reseller.id, status: { in: ["REQUESTED", "APPROVED", "PROCESSING"] } }, _sum: { amountCents: true } }),
  ]);
  const reserved = reservedAgg._sum.amountCents ?? 0;
  const available = Math.max(0, balance.approvedCents - reserved);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));

  return (
    <div className="space-y-6">
      <PageHeader
        title="Commissions"
        description={`Every commission you've earned from referred orders. Commissions clear after delivery and the ${settings.returnWindowDays}-day return window.`}
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Available to withdraw" value={formatKES(available)} hint={`Approved ${formatKES(balance.approvedCents)} − reserved ${formatKES(reserved)}`} icon={<Wallet className="h-5 w-5" />} tone="success" />
        <StatCard label="Clearing" value={formatKES(balance.clearingCents)} hint="Delivered — waiting for return window" icon={<Clock className="h-5 w-5" />} tone="info" />
        <StatCard label="Pending" value={formatKES(balance.pendingCents)} hint="Order paid — awaiting delivery" icon={<Percent className="h-5 w-5" />} tone="warning" />
        <StatCard label="Paid out" value={formatKES(balance.paidCents)} hint="Settled via withdrawals" icon={<Banknote className="h-5 w-5" />} tone="brand" />
      </div>

      {balance.reversedCents > 0 && (
        <p className="flex items-center gap-2 rounded-xl border border-ink-200 bg-ink-50 px-4 py-2.5 text-xs text-ink-600">
          <RotateCcw className="h-3.5 w-3.5" /> {formatKES(balance.reversedCents)} in commissions was reversed because the related order was cancelled, returned or refunded.
        </p>
      )}

      <section className="card overflow-hidden">
        <div className="flex flex-col gap-3 border-b border-ink-100 px-5 py-4 sm:flex-row sm:items-center sm:justify-between">
          <h2 className="text-base font-extrabold text-ink-900">
            Commission history <span className="text-sm font-semibold text-ink-400">({total})</span>
          </h2>
          <div className="flex flex-wrap gap-1.5">
            {FILTERS.map((f) => (
              <Link
                key={f.value}
                href={f.value ? `/reseller/commissions?status=${f.value}` : "/reseller/commissions"}
                className={cn(
                  "rounded-full px-3 py-1 text-xs font-bold transition",
                  f.value === filter.value ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100",
                )}
              >
                {f.label}
              </Link>
            ))}
          </div>
        </div>

        {commissions.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={<Percent className="h-5 w-5" />} title="No commissions here yet" description="Share your product links — when a referral's order is delivered, your commission shows up in this list." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[720px] text-sm">
              <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-3 py-3">Order</th>
                  <th className="px-3 py-3 text-right">Rate</th>
                  <th className="px-3 py-3 text-right">Commission</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Earned</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {commissions.map((c) => (
                  <tr key={c.id} className="hover:bg-ink-50/40">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-2.5">
                        <span className="h-9 w-9 shrink-0 overflow-hidden rounded-lg border border-ink-100 bg-ink-50">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={c.orderItem.imageUrl ?? "/products/placeholder.svg"} alt="" className="h-full w-full object-cover" />
                        </span>
                        <div className="min-w-0">
                          <p className="line-clamp-1 font-bold text-ink-900">{c.orderItem.name}</p>
                          <p className="text-[11px] text-ink-500">Qty {c.orderItem.quantity}</p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 font-mono text-xs text-ink-600">{c.order.orderNumber}</td>
                    <td className="px-3 py-3 text-right text-ink-600">{c.rate}%</td>
                    <td className="px-3 py-3 text-right font-extrabold text-ink-900">{formatKES(c.amountCents)}</td>
                    <td className="px-3 py-3">
                      <Badge tone={commissionStatusTone[c.status]}>{commissionStatusLabel[c.status]}</Badge>
                    </td>
                    <td className="px-5 py-3 text-right text-xs text-ink-500">
                      {formatDate(c.createdAt)}
                      {c.clearedAt ? <span className="block text-[10px] text-ink-400">cleared {formatDate(c.clearedAt)}</span> : null}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pages > 1 && (
          <div className="border-t border-ink-100 px-5 py-2">
            <Pagination page={page} pages={pages} basePath="/reseller/commissions" query={{ status: filter.value || undefined }} />
          </div>
        )}
      </section>

      <div className="rounded-2xl bg-ink-950 p-5 text-sm text-ink-300 sm:flex sm:items-center sm:justify-between sm:gap-6">
        <div>
          <p className="font-extrabold text-white">Ready to cash out?</p>
          <p className="mt-0.5 text-xs text-ink-400">
            Withdraw your cleared balance to M-Pesa. Minimum withdrawal {formatKES(settings.resellerMinPayoutCents)}.
          </p>
        </div>
        <Link href="/reseller/payouts" className="mt-3 inline-flex h-10 shrink-0 items-center justify-center rounded-xl bg-sun-500 px-5 text-sm font-extrabold text-white hover:bg-sun-600 sm:mt-0">
          Request withdrawal
        </Link>
      </div>
    </div>
  );
}

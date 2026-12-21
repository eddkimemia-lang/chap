import Link from "next/link";
import type { ResellerStatus } from "@prisma/client";
import { AlertTriangle, Download, Phone, Share2, Users } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { formatDate, cn } from "@/lib/utils";
import { resellerStatusLabel } from "@/lib/status";
import { setResellerStatusAction } from "@/app/actions/admin";
import { PageHeader, EmptyState, Notice } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Resellers" };

const STATUSES: ResellerStatus[] = ["PENDING", "APPROVED", "SUSPENDED", "REJECTED"];
const STATUS_TONE: Record<string, "warning" | "success" | "danger" | "neutral"> = { PENDING: "warning", APPROVED: "success", SUSPENDED: "danger", REJECTED: "danger" };

type Props = { searchParams: Promise<{ status?: string }> };

export default async function AdminResellersPage({ searchParams }: Props) {
  await requireRole(STAFF_ROLES, "/admin/resellers");
  const sp = await searchParams;
  const status = typeof sp.status === "string" && STATUSES.includes(sp.status as ResellerStatus) ? (sp.status as ResellerStatus) : "";

  const [resellers, counts, commGroups, payoutAgg] = await Promise.all([
    db.reseller.findMany({
      where: status ? { status } : {},
      orderBy: [{ createdAt: "desc" }],
      take: 100,
      include: { user: { select: { id: true, name: true, email: true, phone: true, role: true, createdAt: true } } },
    }),
    db.reseller.groupBy({ by: ["status"], _count: { _all: true } }),
    db.resellerCommission.groupBy({ by: ["resellerId", "status"], _sum: { amountCents: true }, _count: { _all: true } }),
    db.payout.aggregate({ where: { payeeType: "reseller", status: { in: ["REQUESTED", "APPROVED", "PROCESSING"] } }, _sum: { amountCents: true }, _count: { _all: true } }),
  ]);
  const total = counts.reduce((s, c) => s + c._count._all, 0);
  const countFor = (s: string) => (s ? (counts.find((c) => c.status === s)?._count._all ?? 0) : total);

  function balanceFor(id: string) {
    const g = commGroups.filter((c) => c.resellerId === id);
    const sum = (statuses: string[]) => g.filter((c) => statuses.includes(c.status)).reduce((s, c) => s + (c._sum.amountCents ?? 0), 0);
    return {
      pending: sum(["PENDING", "CLEARING"]),
      approved: sum(["APPROVED"]),
      paid: sum(["PAID"]),
      reversed: sum(["REVERSED", "CANCELLED"]),
      count: g.reduce((s, c) => s + c._count._all, 0),
    };
  }

  return (
    <div className="space-y-5">
      <PageHeader
        title="Resellers"
        description="Approve reseller applications, monitor referrals, review commissions and spot suspicious activity. Resellers earn commission only on delivered orders."
        actions={
          <a href="/api/admin/export?type=commissions" className={buttonClasses("outline", "sm")}>
            <Download className="h-3.5 w-3.5" /> Export commissions CSV
          </a>
        }
      />

      {payoutAgg._count._all > 0 && (
        <Notice tone="info" title={`${payoutAgg._count._all} reseller payout request${payoutAgg._count._all === 1 ? "" : "s"} awaiting finance — ${formatKES(payoutAgg._sum.amountCents ?? 0)}`}>
          Process reseller withdrawals from the <Link href="/admin/payouts" className="font-bold underline">Payouts</Link> page. Marking one paid settles the oldest approved commissions automatically.
        </Notice>
      )}

      <div className="flex flex-wrap gap-1.5">
        <Link href="/admin/resellers" className={cn("rounded-full px-3 py-1.5 text-xs font-bold transition", !status ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}>
          All <span className={!status ? "text-white/70" : "text-ink-400"}>{countFor("")}</span>
        </Link>
        {STATUSES.map((s) => (
          <Link key={s} href={`/admin/resellers?status=${s}`} className={cn("rounded-full px-3 py-1.5 text-xs font-bold transition", status === s ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}>
            {resellerStatusLabel[s]} <span className={status === s ? "text-white/70" : "text-ink-400"}>{countFor(s)}</span>
          </Link>
        ))}
      </div>

      {resellers.length === 0 ? (
        <EmptyState icon={<Users className="h-5 w-5" />} title="No resellers in this view" description="Reseller applications submitted from /resellers/register will appear here for approval." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[1080px] text-sm">
              <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3">Reseller</th>
                  <th className="px-3 py-3">County / source</th>
                  <th className="px-3 py-3">Payout phone</th>
                  <th className="px-3 py-3 text-right">Clicks</th>
                  <th className="px-3 py-3 text-right">Cleared sales</th>
                  <th className="px-3 py-3 text-right">Pending</th>
                  <th className="px-3 py-3 text-right">Approved</th>
                  <th className="px-3 py-3 text-right">Paid</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {resellers.map((r) => {
                  const b = balanceFor(r.id);
                  const suspicious = r.totalClicks >= 50 && r.totalSales === 0;
                  const conv = r.totalClicks > 0 ? Math.round((r.totalSales / r.totalClicks) * 1000) / 10 : 0;
                  return (
                    <tr key={r.id} className="align-top hover:bg-ink-50/40">
                      <td className="px-5 py-3">
                        <p className="font-bold text-ink-900">{r.user.name}</p>
                        <p className="text-[11px] text-ink-500">{r.user.email}</p>
                        <p className="mt-1 flex flex-wrap items-center gap-1.5">
                          <span className="rounded-md bg-ink-900 px-1.5 py-0.5 font-mono text-[10px] font-bold text-white">{r.code}</span>
                          <Badge tone="neutral">Level {r.level}</Badge>
                          {suspicious && (
                            <Badge tone="warning">
                              <AlertTriangle className="h-3 w-3" /> Low conversion
                            </Badge>
                          )}
                        </p>
                        <p className="mt-1 text-[10px] text-ink-400">Joined {formatDate(r.createdAt)}</p>
                      </td>
                      <td className="px-3 py-3 text-xs text-ink-600">
                        {r.county}
                        <span className="mt-0.5 block text-ink-400">{r.referralSource ?? "—"}</span>
                      </td>
                      <td className="px-3 py-3 text-xs">
                        <span className="inline-flex items-center gap-1 font-mono text-ink-700">
                          <Phone className="h-3 w-3 text-ink-400" /> {r.payoutPhone}
                        </span>
                      </td>
                      <td className="px-3 py-3 text-right">
                        <span className="font-bold text-ink-900">{r.totalClicks}</span>
                        <span className="block text-[10px] text-ink-400">{conv}% conv.</span>
                      </td>
                      <td className="px-3 py-3 text-right font-bold text-ink-900">{r.totalSales}</td>
                      <td className="px-3 py-3 text-right text-xs text-ink-600">{b.pending > 0 ? formatKES(b.pending) : "—"}</td>
                      <td className="px-3 py-3 text-right text-xs font-semibold text-emerald-700">{b.approved > 0 ? formatKES(b.approved) : "—"}</td>
                      <td className="px-3 py-3 text-right text-xs text-ink-600">
                        {b.paid > 0 ? formatKES(b.paid) : "—"}
                        {b.count > 0 && <span className="block text-[10px] text-ink-400">{b.count} commission{b.count === 1 ? "" : "s"}</span>}
                      </td>
                      <td className="px-3 py-3">
                        <Badge tone={STATUS_TONE[r.status]}>{resellerStatusLabel[r.status]}</Badge>
                      </td>
                      <td className="px-5 py-3">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          {r.status !== "APPROVED" && (
                            <ActionButton action={setResellerStatusAction} payload={{ resellerId: r.id, status: "APPROVED" }} label="Approve" variant="primary" size="xs" />
                          )}
                          {r.status === "PENDING" && (
                            <ActionButton action={setResellerStatusAction} payload={{ resellerId: r.id, status: "REJECTED" }} label="Reject" variant="outline" size="xs" confirm={`Reject ${r.user.name}'s reseller application?`} />
                          )}
                          {r.status === "APPROVED" && (
                            <ActionButton action={setResellerStatusAction} payload={{ resellerId: r.id, status: "SUSPENDED" }} label="Suspend" variant="outline" size="xs" confirm={`Suspend ${r.user.name}? Their links will stop earning immediately.`} />
                          )}
                          {r.status === "SUSPENDED" && (
                            <ActionButton action={setResellerStatusAction} payload={{ resellerId: r.id, status: "REJECTED" }} label="Reject" variant="ghost" size="xs" confirm="Reject this suspended reseller?" />
                          )}
                          <Link href={`/admin/payouts?q=${encodeURIComponent(r.code)}`} className={buttonClasses("ghost", "xs")} title="View payouts">
                            Payouts
                          </Link>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="flex items-center gap-1.5 text-[11px] text-ink-400">
        <Share2 className="h-3.5 w-3.5" /> Attribution is captured by the 30-day first-party cookie (last click wins). Self-referrals are blocked at order creation; commissions reverse on
        cancellations and refunds.
      </p>
    </div>
  );
}

import Link from "next/link";
import type { QuoteStatus } from "@prisma/client";
import { Building2, FileText } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { formatDate, cn } from "@/lib/utils";
import { quoteStatusLabel, quoteStatusTone } from "@/lib/status";
import { PageHeader, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";

export const metadata = { title: "B2B quotes" };

const STATUSES: QuoteStatus[] = ["NEW", "QUOTED", "APPROVED", "WON", "LOST"];

type Props = { searchParams: Promise<{ status?: string }> };

function itemCount(items: unknown): number {
  return Array.isArray(items) ? items.length : 0;
}

export default async function AdminQuotesPage({ searchParams }: Props) {
  await requireRole(STAFF_ROLES, "/admin/quotes");
  const sp = await searchParams;
  const status = typeof sp.status === "string" && STATUSES.includes(sp.status as QuoteStatus) ? (sp.status as QuoteStatus) : "";

  const [quotes, counts, pipelineAgg] = await Promise.all([
    db.quoteRequest.findMany({
      where: status ? { status } : {},
      orderBy: [{ createdAt: "desc" }],
      take: 80,
      include: { handledBy: { select: { name: true } } },
    }),
    db.quoteRequest.groupBy({ by: ["status"], _count: { _all: true } }),
    db.quoteRequest.aggregate({ where: { status: { in: ["QUOTED", "APPROVED"] } }, _sum: { quoteTotalCents: true }, _count: { _all: true } }),
  ]);
  const total = counts.reduce((s, c) => s + c._count._all, 0);
  const countFor = (s: string) => (s ? (counts.find((c) => c.status === s)?._count._all ?? 0) : total);

  return (
    <div className="space-y-5">
      <PageHeader
        title="B2B & bulk quotations"
        description={`Quote requests from offices, schools, hotels, NGOs and SMEs. Active pipeline: ${formatKES(pipelineAgg._sum.quoteTotalCents ?? 0)} across ${pipelineAgg._count._all} quoted/approved request${pipelineAgg._count._all === 1 ? "" : "s"}.`}
      />

      <div className="flex flex-wrap gap-1.5">
        <Link href="/admin/quotes" className={cn("rounded-full px-3 py-1.5 text-xs font-bold transition", !status ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}>
          All <span className={!status ? "text-white/70" : "text-ink-400"}>{countFor("")}</span>
        </Link>
        {STATUSES.map((s) => (
          <Link key={s} href={`/admin/quotes?status=${s}`} className={cn("rounded-full px-3 py-1.5 text-xs font-bold transition", status === s ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}>
            {quoteStatusLabel[s]} <span className={status === s ? "text-white/70" : "text-ink-400"}>{countFor(s)}</span>
          </Link>
        ))}
      </div>

      {quotes.length === 0 ? (
        <EmptyState icon={<FileText className="h-5 w-5" />} title="No quote requests in this view" description="Requests submitted from the B2B page (/b2b) will appear here for pricing and follow-up." />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-sm">
              <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3">Quote</th>
                  <th className="px-3 py-3">Business</th>
                  <th className="px-3 py-3">Contact</th>
                  <th className="px-3 py-3">Location</th>
                  <th className="px-3 py-3 text-center">Items</th>
                  <th className="px-3 py-3 text-right">Quoted total</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Received</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {quotes.map((q) => (
                  <tr key={q.id} className="hover:bg-ink-50/40">
                    <td className="px-5 py-3">
                      <Link href={`/admin/quotes/${q.id}`} className="font-mono text-xs font-extrabold text-brand-600 hover:underline">
                        {q.number}
                      </Link>
                      <p className="mt-1 text-[11px] text-ink-400">{q.handledBy ? `handled by ${q.handledBy.name}` : "unassigned"}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="flex items-center gap-1.5 font-bold text-ink-900">
                        <Building2 className="h-3.5 w-3.5 text-ink-400" /> {q.businessName}
                      </p>
                      <p className="text-[11px] text-ink-500">{q.contactName}</p>
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-600">
                      {q.email}
                      <span className="block text-ink-400">{q.phone}</span>
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-600">
                      {q.deliveryTown ? `${q.deliveryTown}, ` : ""}
                      {q.county}
                    </td>
                    <td className="px-3 py-3 text-center font-bold text-ink-900">{itemCount(q.items)}</td>
                    <td className="px-3 py-3 text-right font-bold text-ink-900">{q.quoteTotalCents != null ? formatKES(q.quoteTotalCents) : "—"}</td>
                    <td className="px-3 py-3">
                      <Badge tone={quoteStatusTone[q.status]}>{quoteStatusLabel[q.status]}</Badge>
                    </td>
                    <td className="px-5 py-3 text-right text-xs text-ink-500">{formatDate(q.createdAt, true)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      <p className="flex items-center gap-1.5 text-[11px] text-ink-400">
        <FileText className="h-3.5 w-3.5" /> Set a quote total and save as <strong>Quoted</strong> to email the customer a printable quotation link. Approved → Won tracks the order.
        {" "}
        <Link href="/b2b" target="_blank" className={buttonClasses("ghost", "xs")}>
          Open B2B page ↗
        </Link>
      </p>
    </div>
  );
}

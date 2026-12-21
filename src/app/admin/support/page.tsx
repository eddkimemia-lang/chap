import Link from "next/link";
import type { Prisma, TicketStatus } from "@prisma/client";
import { LifeBuoy, Search } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, cn } from "@/lib/utils";
import { ticketStatusLabel, ticketStatusTone } from "@/lib/status";
import { PageHeader, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";

export const metadata = { title: "Support tickets" };

const STATUSES: TicketStatus[] = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"];
const PRIORITY_TONE: Record<string, "neutral" | "info" | "warning" | "danger"> = { LOW: "neutral", NORMAL: "info", HIGH: "warning", URGENT: "danger" };

type Props = { searchParams: Promise<{ status?: string; q?: string }> };

export default async function AdminSupportPage({ searchParams }: Props) {
  await requireRole(STAFF_ROLES, "/admin/support");
  const sp = await searchParams;
  const status = typeof sp.status === "string" && STATUSES.includes(sp.status as TicketStatus) ? (sp.status as TicketStatus) : "";
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 80);

  const where: Prisma.SupportTicketWhereInput = {
    ...(status ? { status } : {}),
    ...(q
      ? {
          OR: [
            { number: { contains: q, mode: "insensitive" } },
            { subject: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { name: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [tickets, counts] = await Promise.all([
    db.supportTicket.findMany({
      where,
      orderBy: [{ status: "asc" }, { createdAt: "desc" }],
      take: 80,
      include: { _count: { select: { messages: true } }, assignedTo: { select: { name: true } } },
    }),
    db.supportTicket.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);
  const total = counts.reduce((s, c) => s + c._count._all, 0);
  const countFor = (s: string) => (s ? (counts.find((c) => c.status === s)?._count._all ?? 0) : total);
  const tabHref = (s: string) => {
    const p = new URLSearchParams();
    if (s) p.set("status", s);
    if (q) p.set("q", q);
    return `/admin/support${p.toString() ? `?${p.toString()}` : ""}`;
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Support tickets"
        description="Customer questions, returns help, delivery issues and order problems in one shared inbox. Replies are emailed to the customer; internal notes stay private."
      />

      <div className="card p-4">
        <div className="flex flex-wrap gap-1.5">
          <Link href={tabHref("")} className={cn("rounded-full px-3 py-1.5 text-xs font-bold transition", !status ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}>
            All <span className={!status ? "text-white/70" : "text-ink-400"}>{countFor("")}</span>
          </Link>
          {STATUSES.map((s) => (
            <Link key={s} href={tabHref(s)} className={cn("rounded-full px-3 py-1.5 text-xs font-bold transition", status === s ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}>
              {ticketStatusLabel[s]} <span className={status === s ? "text-white/70" : "text-ink-400"}>{countFor(s)}</span>
            </Link>
          ))}
        </div>
        <form method="get" className="mt-3 flex gap-2">
          {status && <input type="hidden" name="status" value={status} />}
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input name="q" defaultValue={q} placeholder="Search ticket number, subject, customer name or email" className="input pl-9" aria-label="Search tickets" />
          </div>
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

      <section className="card overflow-hidden">
        {tickets.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={<LifeBuoy className="h-5 w-5" />} title="No tickets in this view" description="Customer support requests from the contact/help pages and customer account will appear here." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[900px] text-sm">
              <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3">Ticket</th>
                  <th className="px-3 py-3">Customer</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3">Priority</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-3 py-3 text-center">Msgs</th>
                  <th className="px-5 py-3 text-right">Opened</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {tickets.map((t) => (
                  <tr key={t.id} className="hover:bg-ink-50/40">
                    <td className="px-5 py-3">
                      <Link href={`/admin/support/${t.id}`} className="font-bold text-ink-900 hover:text-brand-600">
                        {t.subject}
                      </Link>
                      <p className="font-mono text-[11px] text-ink-400">{t.number}</p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-semibold text-ink-800">{t.name}</p>
                      <p className="text-[11px] text-ink-500">{t.email}</p>
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-600">{t.category ?? "General"}</td>
                    <td className="px-3 py-3">
                      <Badge tone={PRIORITY_TONE[t.priority] ?? "neutral"}>{t.priority}</Badge>
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={ticketStatusTone[t.status]}>{ticketStatusLabel[t.status]}</Badge>
                      {t.assignedTo && <p className="mt-1 text-[10px] text-ink-400">assigned to {t.assignedTo.name}</p>}
                    </td>
                    <td className="px-3 py-3 text-center font-bold text-ink-900">{t._count.messages}</td>
                    <td className="px-5 py-3 text-right text-xs text-ink-500">{formatDate(t.createdAt, true)}</td>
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

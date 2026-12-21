import Link from "next/link";
import { LifeBuoy, MessageSquare } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { ticketStatusLabel, ticketStatusTone } from "@/lib/status";
import { Badge } from "@/components/ui/Badge";
import { NewTicketForm } from "@/components/account/AccountForms";

export default async function AccountSupportPage() {
  const user = await requireUser("/account/support");
  const [tickets, orders] = await Promise.all([
    db.supportTicket.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: { _count: { select: { messages: true } } },
    }),
    db.order.findMany({ where: { userId: user.id }, orderBy: { createdAt: "desc" }, take: 20, select: { orderNumber: true } }),
  ]);

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-ink-900">Support tickets</h1>
          <p className="mt-1 text-sm text-ink-500">Need help with an order, payment or product? Open a ticket and our team will get back to you.</p>
        </div>
        <NewTicketForm orders={orders} />
      </div>

      {tickets.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-ink-200 bg-white p-10 text-center">
          <LifeBuoy className="mx-auto h-9 w-9 text-ink-300" />
          <h2 className="mt-3 text-base font-extrabold text-ink-900">No support tickets yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-ink-500">When you open a ticket, you&apos;ll see our replies and can respond here.</p>
        </div>
      ) : (
        <div className="overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-card">
          <ul className="divide-y divide-ink-100">
            {tickets.map((t) => (
              <li key={t.id}>
                <Link href={`/account/support/${t.id}`} className="flex flex-wrap items-center gap-3 px-5 py-4 transition hover:bg-ink-50/60">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-brand-50 text-brand-600">
                    <MessageSquare className="h-4 w-4" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-extrabold text-ink-900">{t.subject}</p>
                    <p className="mt-0.5 text-xs text-ink-400">
                      {t.number} · {t.category ?? "General"} · {t._count.messages} message{t._count.messages === 1 ? "" : "s"} · opened {formatDate(t.createdAt)}
                    </p>
                  </div>
                  <Badge tone={ticketStatusTone[t.status]}>{ticketStatusLabel[t.status]}</Badge>
                </Link>
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  );
}

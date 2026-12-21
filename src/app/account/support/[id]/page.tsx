import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { ticketStatusLabel, ticketStatusTone } from "@/lib/status";
import { Badge } from "@/components/ui/Badge";
import { ReplyForm } from "@/components/account/AccountForms";

type Props = { params: Promise<{ id: string }> };

export default async function AccountTicketPage({ params }: Props) {
  const { id } = await params;
  const user = await requireUser(`/account/support/${id}`);
  const ticket = await db.supportTicket.findFirst({
    where: { id, userId: user.id },
    include: { messages: { where: { internal: false }, orderBy: { createdAt: "asc" } } },
  });
  if (!ticket) notFound();
  const order = ticket.orderId
    ? await db.order.findUnique({ where: { id: ticket.orderId }, select: { orderNumber: true, status: true } })
    : null;

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <Link href="/account/support" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
          <ArrowLeft className="h-3.5 w-3.5" /> All tickets
        </Link>
        <div className="mt-2 flex flex-wrap items-start justify-between gap-3">
          <div>
            <h1 className="text-xl font-black tracking-tight text-ink-900 sm:text-2xl">{ticket.subject}</h1>
            <p className="mt-1 text-xs text-ink-400">
              {ticket.number} · {ticket.category ?? "General"} · opened {formatDate(ticket.createdAt, true)}
              {order ? (
                <>
                  {" "}
                  · Order{" "}
                  <Link href={`/account/orders/${order.orderNumber}`} className="font-bold text-brand-600 hover:underline">
                    {order.orderNumber}
                  </Link>
                </>
              ) : null}
            </p>
          </div>
          <Badge tone={ticketStatusTone[ticket.status]}>{ticketStatusLabel[ticket.status]}</Badge>
        </div>
      </div>

      <div className="space-y-3">
        {ticket.messages.map((m) => {
          const mine = m.authorRole === "customer";
          return (
            <div key={m.id} className={mine ? "flex justify-end" : "flex justify-start"}>
              <div className={mine ? "max-w-[85%] rounded-2xl rounded-br-md bg-brand-600 px-4 py-3 text-sm text-white" : "max-w-[85%] rounded-2xl rounded-bl-md border border-ink-100 bg-white px-4 py-3 text-sm text-ink-700 shadow-card"}>
                <p className="whitespace-pre-line leading-relaxed">{m.body}</p>
                <p className={mine ? "mt-1.5 text-[10px] text-white/70" : "mt-1.5 text-[10px] text-ink-400"}>
                  {mine ? "You" : "CHAP Support"} · {formatDate(m.createdAt, true)}
                </p>
              </div>
            </div>
          );
        })}
      </div>

      <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card sm:p-5">
        <h2 className="mb-3 text-sm font-extrabold text-ink-900">Reply to support</h2>
        <ReplyForm ticketId={ticket.id} closed={ticket.status === "RESOLVED" || ticket.status === "CLOSED"} />
      </div>
    </div>
  );
}

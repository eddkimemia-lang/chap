import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, Clock, Mail, Phone, Send, StickyNote, User as UserIcon } from "lucide-react";
import type { TicketStatus } from "@prisma/client";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, cn } from "@/lib/utils";
import { orderStatusLabel, orderStatusTone, ticketStatusLabel, ticketStatusTone } from "@/lib/status";
import { adminReplyTicketAction, setTicketStatusAction } from "@/app/actions/admin-marketing";
import { PageHeader, Notice } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { SchemaForm } from "@/components/ui/SchemaForm";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Ticket" };

const STATUSES: TicketStatus[] = ["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"];

type Props = { params: Promise<{ id: string }> };

export default async function AdminTicketDetailPage({ params }: Props) {
  await requireRole(STAFF_ROLES, "/admin/support");
  const { id } = await params;

  const ticket = await db.supportTicket.findUnique({
    where: { id },
    include: {
      messages: { orderBy: { createdAt: "asc" } },
      user: { select: { id: true, name: true, email: true, phone: true, role: true } },
      assignedTo: { select: { name: true } },
    },
  });
  if (!ticket) notFound();

  const order = ticket.orderId
    ? await db.order.findUnique({ where: { id: ticket.orderId }, select: { id: true, orderNumber: true, status: true, paymentStatus: true, totalCents: true } })
    : null;

  return (
    <div className="space-y-6">
      <Link href="/admin/support" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> All tickets
      </Link>

      <PageHeader
        title={ticket.subject}
        description={`${ticket.number} · opened ${formatDate(ticket.createdAt, true)}${ticket.assignedTo ? ` · assigned to ${ticket.assignedTo.name}` : ""}`}
        actions={
          <>
            <Badge tone={ticketStatusTone[ticket.status]}>{ticketStatusLabel[ticket.status]}</Badge>
            {STATUSES.filter((s) => s !== ticket.status).map((s) => (
              <ActionButton
                key={s}
                action={setTicketStatusAction}
                payload={{ ticketId: ticket.id, status: s }}
                label={s === "IN_PROGRESS" ? "Mark in progress" : s === "RESOLVED" ? "Mark resolved" : s === "CLOSED" ? "Close ticket" : "Reopen"}
                variant={s === "RESOLVED" ? "primary" : "outline"}
                size="xs"
              />
            ))}
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_320px]">
        {/* Thread */}
        <div className="space-y-4">
          <section className="card overflow-hidden">
            <div className="border-b border-ink-100 px-5 py-3">
              <h2 className="text-sm font-extrabold text-ink-900">Conversation ({ticket.messages.length})</h2>
            </div>
            {ticket.messages.length === 0 ? (
              <p className="px-5 py-4 text-sm text-ink-500">No messages yet on this ticket.</p>
            ) : (
              <ul className="divide-y divide-ink-100">
                {ticket.messages.map((m) => {
                  const staff = m.authorRole === "staff";
                  const internal = m.internal;
                  return (
                    <li key={m.id} className={cn("px-5 py-4", internal && "bg-amber-50/70")}>
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <span className={cn("grid h-7 w-7 place-items-center rounded-full text-[10px] font-extrabold", staff ? "bg-ink-900 text-white" : "bg-brand-100 text-brand-700")}>
                          {staff ? "CH" : <UserIcon className="h-3.5 w-3.5" />}
                        </span>
                        <span className="font-bold text-ink-900">{staff ? (internal ? "Staff — internal note" : "CHAP Support") : ticket.name}</span>
                        {internal && (
                          <Badge tone="warning">
                            <StickyNote className="h-3 w-3" /> Internal only
                          </Badge>
                        )}
                        <span className="text-ink-400">{formatDate(m.createdAt, true)}</span>
                      </div>
                      <p className="mt-2 whitespace-pre-line text-sm leading-relaxed text-ink-700">{m.body}</p>
                    </li>
                  );
                })}
              </ul>
            )}
          </section>

          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <Send className="h-4 w-4 text-brand-600" /> Reply to customer
            </h2>
            <p className="mb-4 mt-0.5 text-xs text-ink-500">
              Replies are sent to <strong className="text-ink-700">{ticket.email}</strong> by email and recorded on the ticket. Tick “internal note” to leave a private note only staff can see.
            </p>
            <SchemaForm
              action={adminReplyTicketAction}
              columns={1}
              fields={[
                { name: "ticketId", type: "hidden", defaultValue: ticket.id },
                { name: "body", label: "Message", type: "textarea", required: true, rows: 5, placeholder: "Write your reply…" },
                { name: "internal", label: "Internal note (not sent to the customer)", type: "checkbox", defaultValue: false },
              ]}
              submitLabel="Send reply"
              pendingText="Sending…"
              variant="primary"
              resetOnSuccess
            />
          </section>
        </div>

        {/* Sidebar */}
        <aside className="space-y-5">
          <section className="card p-5">
            <h2 className="text-sm font-extrabold text-ink-900">Customer</h2>
            <dl className="mt-3 space-y-2.5 text-sm">
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Name</dt>
                <dd className="font-bold text-ink-900">{ticket.name}</dd>
                {ticket.user && (
                  <dd className="text-[11px] text-ink-500">
                    Registered account · {ticket.user.email} · {ticket.user.role.toLowerCase().replace("_", " ")}
                  </dd>
                )}
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Reach them</dt>
                <dd className="mt-1 space-y-1 text-xs">
                  <a href={`mailto:${ticket.email}`} className="flex items-center gap-1.5 font-bold text-brand-600 hover:underline">
                    <Mail className="h-3.5 w-3.5" /> {ticket.email}
                  </a>
                  {ticket.phone && (
                    <a href={`tel:${ticket.phone}`} className="flex items-center gap-1.5 font-bold text-ink-700 hover:underline">
                      <Phone className="h-3.5 w-3.5" /> {ticket.phone}
                    </a>
                  )}
                </dd>
              </div>
              <div className="border-t border-ink-100 pt-2.5">
                <dt className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Category</dt>
                <dd className="text-ink-800">{ticket.category ?? "General"}</dd>
              </div>
              <div>
                <dt className="text-[11px] font-bold uppercase tracking-wide text-ink-400">Priority</dt>
                <dd className="text-ink-800">{ticket.priority}</dd>
              </div>
            </dl>
          </section>

          {order && (
            <section className="card p-5">
              <h2 className="text-sm font-extrabold text-ink-900">Related order</h2>
              <Link href={`/admin/orders/${order.id}`} className="mt-2 block rounded-xl border border-ink-100 p-3 transition hover:border-brand-200 hover:bg-brand-50/40">
                <p className="font-mono text-sm font-extrabold text-brand-600">{order.orderNumber}</p>
                <p className="mt-1 flex flex-wrap items-center gap-1.5">
                  <Badge tone={orderStatusTone[order.status]}>{orderStatusLabel[order.status]}</Badge>
                  {order.paymentStatus === "PAID" ? <Badge tone="success">Paid</Badge> : <Badge tone="warning">{order.paymentStatus.toLowerCase().replace("_", " ")}</Badge>}
                </p>
              </Link>
            </section>
          )}

          {order && order.status === "DELIVERED" && order.paymentStatus === "PAID" && (
            <Notice tone="info" title="Return / refund hint">
              If the customer is asking to return this delivered order, they can request a return from their account, or you can review refunds in{" "}
              <Link href="/admin/finance" className="font-bold underline">
                Payments &amp; refunds
              </Link>
              .
            </Notice>
          )}

          <section className="card p-5 text-xs text-ink-500">
            <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-ink-900">
              <Clock className="h-4 w-4 text-ink-400" /> Timeline
            </h2>
            <ul className="mt-2 space-y-1">
              <li>Opened: {formatDate(ticket.createdAt, true)}</li>
              <li>Resolved: {ticket.resolvedAt ? formatDate(ticket.resolvedAt, true) : "—"}</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

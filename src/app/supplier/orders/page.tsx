import { redirect } from "next/navigation";
import { AlertTriangle, CheckCircle2, Clock, MapPin, PackageCheck, Phone, Truck } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { formatKES } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { subOrderStatusLabel, subOrderStatusTone } from "@/lib/status";
import {
  supplierConfirmSubOrderAction,
  supplierDispatchSubOrderAction,
  supplierMarkDeliveredAction,
  supplierFailSubOrderAction,
} from "@/app/actions/supplier";
import { PageHeader, EmptyState, Notice } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { ActionButton } from "@/components/ui/ActionButton";
import { SchemaForm } from "@/components/ui/SchemaForm";

export const metadata = { title: "Supplier Orders" };

export default async function SupplierOrdersPage() {
  const user = await requireRole(["SUPPLIER"], "/supplier/orders");
  const supplier = await db.supplier.findUnique({ where: { userId: user.id }, select: { id: true, status: true } });
  if (!supplier) redirect("/suppliers/register");

  const subOrders = await db.subOrder.findMany({
    where: { supplierId: supplier.id },
    orderBy: { id: "desc" },
    take: 100,
    include: {
      order: {
        select: {
          orderNumber: true,
          status: true,
          paymentStatus: true,
          county: true,
          town: true,
          estate: true,
          addressText: true,
          phone: true,
          email: true,
          placedAt: true,
          notes: true,
        },
      },
      items: { select: { id: true, name: true, quantity: true, imageUrl: true, variant: { select: { name: true } } } },
    },
  });

  const now = Date.now();
  const open = subOrders.filter((s) => ["NOTIFIED", "CONFIRMED", "PROCESSING", "DISPATCHED"].includes(s.status));
  const closed = subOrders.filter((s) => !["NOTIFIED", "CONFIRMED", "PROCESSING", "DISPATCHED"].includes(s.status));

  return (
    <div className="space-y-5">
      <PageHeader
        title="Orders"
        description="Confirm, dispatch and deliver the sub-orders CHAP has assigned to you. Customers are notified automatically at each step."
      />

      {supplier.status !== "APPROVED" && (
        <Notice tone="warning" title="Account pending approval">
          You can view orders assigned to you. Fulfilment actions unlock once your supplier account is approved.
        </Notice>
      )}

      {subOrders.length === 0 ? (
        <EmptyState
          icon={<Truck className="h-5 w-5" />}
          title="No orders yet"
          description="When a customer buys one of your products, the order appears here with everything you need to fulfil it."
        />
      ) : (
        <>
          <section className="space-y-4">
            <h2 className="text-sm font-extrabold uppercase tracking-wider text-ink-500">Open orders ({open.length})</h2>
            {open.length === 0 ? (
              <div className="card p-5 text-sm text-ink-500">You&apos;re all caught up — no open orders right now.</div>
            ) : (
              open.map((s) => {
                const overdue = s.deadlineAt && s.deadlineAt.getTime() < now && ["NOTIFIED", "CONFIRMED", "PROCESSING"].includes(s.status);
                const canConfirm = s.status === "NOTIFIED";
                const canDispatch = ["NOTIFIED", "CONFIRMED", "PROCESSING"].includes(s.status);
                const canDeliver = s.status === "DISPATCHED";
                return (
                  <article key={s.id} className="card overflow-hidden">
                    <div className="flex flex-wrap items-center justify-between gap-3 border-b border-ink-100 bg-ink-50/50 px-5 py-3.5">
                      <div className="flex flex-wrap items-center gap-3">
                        <p className="text-sm font-black text-ink-900">{s.order.orderNumber}</p>
                        <Badge tone={subOrderStatusTone[s.status]}>{subOrderStatusLabel[s.status]}</Badge>
                        <span className="text-xs text-ink-500">Placed {formatDate(s.order.placedAt, true)}</span>
                      </div>
                      <div className="flex items-center gap-2 text-xs font-semibold">
                        {s.deadlineAt && (
                          <span className={overdue ? "inline-flex items-center gap-1 rounded-lg bg-red-50 px-2.5 py-1 text-red-700" : "inline-flex items-center gap-1 rounded-lg bg-white px-2.5 py-1 text-ink-600"}>
                            {overdue ? <AlertTriangle className="h-3.5 w-3.5" /> : <Clock className="h-3.5 w-3.5" />}
                            {overdue ? "Overdue — was due " : "Fulfil by "}
                            {formatDate(s.deadlineAt, true)}
                          </span>
                        )}
                        <span className="rounded-lg bg-emerald-50 px-2.5 py-1 text-emerald-800">Your payout: {formatKES(s.payoutCents)}</span>
                      </div>
                    </div>

                    <div className="grid grid-cols-1 gap-5 p-5 lg:grid-cols-[1.2fr_0.8fr]">
                      <div>
                        <p className="text-[11px] font-extrabold uppercase tracking-wider text-ink-400">Items to fulfil</p>
                        <ul className="mt-2 divide-y divide-ink-100 rounded-xl border border-ink-100">
                          {s.items.map((it) => (
                            <li key={it.id} className="flex items-center gap-3 px-3 py-2.5">
                              <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-ink-100 bg-ink-50">
                                {/* eslint-disable-next-line @next/next/no-img-element */}
                                <img src={it.imageUrl ?? "/products/placeholder.svg"} alt="" className="h-full w-full object-cover" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <p className="line-clamp-1 text-sm font-bold text-ink-900">{it.name}</p>
                                {it.variant && <p className="text-[11px] text-ink-500">{it.variant.name}</p>}
                              </div>
                              <span className="rounded-lg bg-ink-950 px-2 py-0.5 text-xs font-extrabold text-white">× {it.quantity}</span>
                            </li>
                          ))}
                          {s.items.length === 0 && <li className="px-3 py-3 text-sm text-ink-500">No item details available.</li>}
                        </ul>
                      </div>

                      <div className="space-y-3 text-sm">
                        <div>
                          <p className="text-[11px] font-extrabold uppercase tracking-wider text-ink-400">Deliver to</p>
                          <p className="mt-1 flex items-start gap-1.5 font-semibold text-ink-800">
                            <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-brand-600" />
                            <span>
                              {s.order.addressText}
                              {s.order.estate ? `, ${s.order.estate}` : ""}, {s.order.town}, {s.order.county} County
                            </span>
                          </p>
                          <p className="mt-1 flex items-center gap-1.5 text-xs text-ink-500">
                            <Phone className="h-3.5 w-3.5" /> {s.order.phone} · {s.order.email}
                          </p>
                          {s.order.notes && <p className="mt-1.5 rounded-lg bg-amber-50 px-2.5 py-1.5 text-xs text-amber-900">Note: {s.order.notes}</p>}
                        </div>
                        {s.courierName && (
                          <p className="text-xs text-ink-500">
                            Courier: <strong className="text-ink-800">{s.courierName}</strong>
                            {s.trackingNumber ? ` · Tracking ${s.trackingNumber}` : ""}
                          </p>
                        )}
                      </div>
                    </div>

                    {supplier.status === "APPROVED" && (
                      <div className="space-y-3 border-t border-ink-100 bg-ink-50/30 px-5 py-4">
                        <div className="flex flex-wrap items-center gap-2">
                          {canConfirm && (
                            <ActionButton
                              action={supplierConfirmSubOrderAction}
                              payload={{ subOrderId: s.id }}
                              label="Confirm order"
                              icon={<CheckCircle2 className="h-4 w-4" />}
                              variant="primary"
                              size="md"
                            />
                          )}
                          {canDeliver && (
                            <ActionButton
                              action={supplierMarkDeliveredAction}
                              payload={{ subOrderId: s.id }}
                              label="Mark as delivered"
                              icon={<PackageCheck className="h-4 w-4" />}
                              variant="primary"
                              size="md"
                              confirm="Confirm the customer has received this order. Delivery unlocks your settlement after the return window."
                            />
                          )}
                          {s.status === "DISPATCHED" && <span className="text-xs text-ink-500">Mark delivered once the customer has received the parcel.</span>}
                        </div>

                        {canDispatch && (
                          <details className="rounded-xl border border-ink-200 bg-white" open={s.status !== "NOTIFIED"}>
                            <summary className="cursor-pointer list-none px-4 py-3 text-sm font-extrabold text-ink-800">
                              {s.status === "NOTIFIED" ? "Dispatch details (after confirming)" : "Record dispatch"}
                            </summary>
                            <div className="border-t border-ink-100 p-4">
                              <SchemaForm
                                action={supplierDispatchSubOrderAction}
                                fields={[
                                  { name: "subOrderId", type: "hidden", defaultValue: s.id },
                                  { name: "courierName", label: "Courier / delivery service", type: "text", required: true, placeholder: "e.g. Wells Fargo, Easy Coach, Bolt Send, own rider" },
                                  { name: "trackingNumber", label: "Tracking / waybill number", type: "text", placeholder: "Optional" },
                                ]}
                                submitLabel="Mark dispatched"
                                pendingText="Saving…"
                                size="sm"
                              />
                            </div>
                          </details>
                        )}

                        <details className="rounded-xl border border-ink-200 bg-white">
                          <summary className="cursor-pointer list-none px-4 py-3 text-sm font-bold text-red-700">Can&apos;t fulfil this order?</summary>
                          <div className="border-t border-ink-100 p-4">
                            <p className="mb-3 text-xs text-ink-500">
                              CHAP operations will be alerted immediately to reassign or refund the customer. Repeated failures affect your supplier rating.
                            </p>
                            <SchemaForm
                              action={supplierFailSubOrderAction}
                              fields={[
                                { name: "subOrderId", type: "hidden", defaultValue: s.id },
                                { name: "reason", label: "Reason", type: "textarea", required: true, rows: 3, placeholder: "e.g. Out of stock — supplier restock delayed" },
                              ]}
                              submitLabel="Report problem"
                              variant="danger"
                              size="sm"
                              columns={1}
                            />
                          </div>
                        </details>
                      </div>
                    )}
                  </article>
                );
              })
            )}
          </section>

          {closed.length > 0 && (
            <section className="space-y-3">
              <h2 className="text-sm font-extrabold uppercase tracking-wider text-ink-500">Order history ({closed.length})</h2>
              <div className="card overflow-x-auto">
                <table className="w-full min-w-[720px] text-sm">
                  <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                    <tr>
                      <th className="px-5 py-3">Order</th>
                      <th className="px-3 py-3">Placed</th>
                      <th className="px-3 py-3">Items</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3">Delivered</th>
                      <th className="px-5 py-3 text-right">Payout</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {closed.map((s) => (
                      <tr key={s.id}>
                        <td className="px-5 py-3 font-bold text-ink-900">{s.order.orderNumber}</td>
                        <td className="px-3 py-3 text-ink-500">{formatDate(s.order.placedAt)}</td>
                        <td className="px-3 py-3 text-ink-600">{s.items.reduce((n, it) => n + it.quantity, 0)} units</td>
                        <td className="px-3 py-3">
                          <Badge tone={subOrderStatusTone[s.status]}>{subOrderStatusLabel[s.status]}</Badge>
                        </td>
                        <td className="px-3 py-3 text-ink-500">{s.deliveredAt ? formatDate(s.deliveredAt, true) : "—"}</td>
                        <td className="px-5 py-3 text-right font-bold text-ink-900">{formatKES(s.payoutCents)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </section>
          )}
        </>
      )}
    </div>
  );
}

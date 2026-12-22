import Link from "next/link";
import type { OrderStatus, PaymentStatus, Prisma } from "@prisma/client";
import { AlertTriangle, Search, ShoppingCart } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { formatDate, cn } from "@/lib/utils";
import { ORDER_STATUS_FLOW, orderStatusLabel, orderStatusTone, paymentStatusLabel, paymentStatusTone } from "@/lib/status";
import { PageHeader, EmptyState, Pagination } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";

export const metadata = { title: "Orders" };

const PER_PAGE = 25;
const PAYMENT_STATUSES: PaymentStatus[] = ["INITIATED", "AWAITING_CONFIRMATION", "PARTIALLY_PAID", "PAID", "FAILED", "CANCELLED", "PARTIALLY_REFUNDED", "REFUNDED"];
const ALL_STATUSES: OrderStatus[] = [...ORDER_STATUS_FLOW, "CANCELLED", "RETURNED"];
const STATUS_TABS: { value: string; label: string }[] = [
  { value: "", label: "All" },
  { value: "confirm", label: "Needs confirmation" },
  { value: "ORDER_RECEIVED", label: "Received" },
  { value: "PROCESSING", label: "Processing" },
  { value: "SHIPPED", label: "Shipped" },
  { value: "OUT_FOR_DELIVERY", label: "Out for delivery" },
  { value: "DELIVERED", label: "Delivered" },
  { value: "CANCELLED", label: "Cancelled" },
  { value: "RETURNED", label: "Returned" },
];

type Props = {
  searchParams: Promise<{ status?: string; payment?: string; q?: string; requires?: string; page?: string }>;
};

export default async function AdminOrdersPage({ searchParams }: Props) {
  await requireRole(STAFF_ROLES, "/admin/orders");
  const sp = await searchParams;
  const status = typeof sp.status === "string" && ALL_STATUSES.includes(sp.status as OrderStatus) ? (sp.status as OrderStatus) : "";
  const payment = typeof sp.payment === "string" && PAYMENT_STATUSES.includes(sp.payment as PaymentStatus) ? (sp.payment as PaymentStatus) : "";
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 80);
  const requires = sp.requires === "confirm";
  const pageParam = Number(sp.page ?? "1");
  const page = Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;

  const where: Prisma.OrderWhereInput = {
    ...(status ? { status } : {}),
    ...(payment ? { paymentStatus: payment } : {}),
    ...(requires ? { requiresConfirmation: true, status: "ORDER_RECEIVED" } : {}),
    ...(q
      ? {
          OR: [
            { orderNumber: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { phone: { contains: q } },
          ],
        }
      : {}),
  };

  const [total, orders, pendingCount] = await Promise.all([
    db.order.count({ where }),
    db.order.findMany({
      where,
      orderBy: { placedAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: {
        _count: { select: { items: true, subOrders: true } },
        user: { select: { name: true } },
      },
    }),
    db.order.count({ where: { requiresConfirmation: true, status: "ORDER_RECEIVED" } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const activeTab = requires ? "confirm" : status;

  const tabHref = (value: string) => {
    const params = new URLSearchParams();
    if (value === "confirm") params.set("requires", "confirm");
    else if (value) params.set("status", value);
    if (payment) params.set("payment", payment);
    if (q) params.set("q", q);
    const qs = params.toString();
    return `/admin/orders${qs ? `?${qs}` : ""}`;
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Orders"
        description="Every customer order across owned stock and supplier dropshipping — payments, fulfilment and refunds."
        actions={
          pendingCount > 0 ? (
            <Link href="/admin/orders?requires=confirm" className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-amber-100 px-3.5 text-xs font-extrabold text-amber-900 hover:bg-amber-200">
              <AlertTriangle className="h-3.5 w-3.5" /> {pendingCount} awaiting confirmation
            </Link>
          ) : undefined
        }
      />

      <div className="card p-4">
        <div className="flex flex-wrap gap-1.5">
          {STATUS_TABS.map((t) => (
            <Link
              key={t.value}
              href={tabHref(t.value)}
              className={cn(
                "rounded-full px-3 py-1.5 text-xs font-bold transition",
                activeTab === t.value ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100",
              )}
            >
              {t.label}
              {t.value === "confirm" && pendingCount > 0 ? <span className="ml-1 rounded-full bg-amber-400 px-1.5 text-[10px] text-ink-900">{pendingCount}</span> : null}
            </Link>
          ))}
        </div>
        <form method="get" className="mt-3 grid gap-2 sm:grid-cols-[1fr_180px_auto_auto]">
          {requires && <input type="hidden" name="requires" value="confirm" />}
          {status && <input type="hidden" name="status" value={status} />}
          <div className="relative">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input name="q" defaultValue={q} placeholder="Search order number, email or phone" className="input pl-9" aria-label="Search orders" />
          </div>
          <select name="payment" defaultValue={payment} className="input" aria-label="Payment status">
            <option value="">Any payment status</option>
            {PAYMENT_STATUSES.map((p) => (
              <option key={p} value={p}>
                {paymentStatusLabel[p]}
              </option>
            ))}
          </select>
          <button type="submit" className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-ink-900 px-4 text-sm font-bold text-white hover:bg-ink-800">
            <Search className="h-4 w-4" /> Filter
          </button>
          {(q || payment || status || requires) && (
            <Link href="/admin/orders" className="inline-flex h-11 items-center justify-center rounded-xl border border-ink-200 px-4 text-sm font-bold text-ink-700 hover:bg-ink-50">
              Reset
            </Link>
          )}
        </form>
      </div>

      <section className="card overflow-hidden">
        {orders.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={<ShoppingCart className="h-5 w-5" />} title="No orders match these filters" description="Try clearing the filters or searching by a different order number, email or phone." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[600px] text-sm lg:min-w-[860px]">
              <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3">Order</th>
                  <th className="px-3 py-3">Customer</th>
                  <th className="hidden px-3 py-3 lg:table-cell">Items</th>
                  <th className="px-3 py-3 text-right">Total</th>
                  <th className="px-3 py-3">Payment</th>
                  <th className="px-3 py-3">Fulfilment</th>
                  <th className="hidden px-5 py-3 text-right xl:table-cell">Placed</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {orders.map((o) => (
                  <tr key={o.id} className="hover:bg-ink-50/40">
                    <td className="px-5 py-3">
                      <Link href={`/admin/orders/${o.id}`} className="font-mono text-xs font-extrabold text-brand-600 hover:underline">
                        {o.orderNumber}
                      </Link>
                      <p className="mt-0.5 flex flex-wrap gap-1">
                        {o.requiresConfirmation && o.status === "ORDER_RECEIVED" && (
                          <Badge tone="warning">
                            <AlertTriangle className="h-3 w-3" /> Needs call
                          </Badge>
                        )}
                        {o.resellerCode && <Badge tone="accent">Ref {o.resellerCode}</Badge>}
                      </p>
                    </td>
                    <td className="px-3 py-3">
                      <p className="font-semibold text-ink-900">{o.user?.name ?? o.email}</p>
                      <p className="text-[11px] text-ink-500">
                        {o.phone} · {o.town}, {o.county}
                      </p>
                    </td>
                    <td className="hidden px-3 py-3 text-xs text-ink-600 lg:table-cell">
                      {o._count.items} item{o._count.items === 1 ? "" : "s"}
                      {o._count.subOrders > 0 && <span className="block text-[11px] text-ink-400">{o._count.subOrders} supplier sub-order{o._count.subOrders === 1 ? "" : "s"}</span>}
                    </td>
                    <td className="px-3 py-3 text-right font-extrabold text-ink-900">{formatKES(o.totalCents)}</td>
                    <td className="px-3 py-3">
                      <Badge tone={paymentStatusTone[o.paymentStatus]}>{paymentStatusLabel[o.paymentStatus]}</Badge>
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={orderStatusTone[o.status]}>{orderStatusLabel[o.status]}</Badge>
                    </td>
                    <td className="hidden px-5 py-3 text-right text-xs text-ink-500 xl:table-cell">
                      {formatDate(o.placedAt)}
                      <span className="block text-[11px] text-ink-400">{formatDate(o.placedAt, true).split(",").pop()?.trim()}</span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pages > 1 && (
          <div className="border-t border-ink-100 px-5 py-2">
            <Pagination page={page} pages={pages} basePath="/admin/orders" query={{ status: status || undefined, payment: payment || undefined, q: q || undefined, requires: requires ? "confirm" : undefined }} />
          </div>
        )}
      </section>
      <p className="text-xs text-ink-400">
        Showing {orders.length} of {total} order{total === 1 ? "" : "s"}.
      </p>
    </div>
  );
}

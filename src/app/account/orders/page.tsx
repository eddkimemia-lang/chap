import Link from "next/link";
import { Package, Search } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { orderStatusLabel, orderStatusTone, paymentStatusLabel, paymentStatusTone } from "@/lib/status";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";

export default async function AccountOrdersPage() {
  const user = await requireUser("/account/orders");
  const orders = await db.order.findMany({
    where: { userId: user.id },
    orderBy: { createdAt: "desc" },
    take: 100,
    include: { items: { select: { id: true, name: true, quantity: true, imageUrl: true } } },
  });

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="text-2xl font-black tracking-tight text-ink-900">My orders</h1>
          <p className="mt-1 text-sm text-ink-500">Track, manage and re-order your CHAP purchases.</p>
        </div>
        <Link href="/track" className={buttonClasses("outline", "sm")}>
          <Search className="h-3.5 w-3.5" /> Track a guest order
        </Link>
      </div>

      {orders.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-ink-200 bg-white p-10 text-center">
          <Package className="mx-auto h-9 w-9 text-ink-300" />
          <h2 className="mt-3 text-base font-extrabold text-ink-900">No orders yet</h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-ink-500">When you place an order it will appear here with live status updates.</p>
          <Link href="/products" className={buttonClasses("primary", "md", "mt-5")}>
            Start shopping
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {orders.map((o) => (
            <Link
              key={o.id}
              href={`/account/orders/${o.orderNumber}`}
              className="block rounded-2xl border border-ink-100 bg-white p-4 shadow-card transition hover:border-brand-200 sm:p-5"
            >
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <p className="text-sm font-black text-ink-900">{o.orderNumber}</p>
                  <p className="mt-0.5 text-xs text-ink-400">
                    Placed {formatDate(o.createdAt, true)} · {o.items.reduce((s, i) => s + i.quantity, 0)} item(s) · Deliver to {o.town}, {o.county}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-1.5">
                  <Badge tone={orderStatusTone[o.status]}>{orderStatusLabel[o.status]}</Badge>
                  <Badge tone={paymentStatusTone[o.paymentStatus]}>{paymentStatusLabel[o.paymentStatus]}</Badge>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-3">
                <div className="flex flex-1 items-center gap-2 overflow-hidden">
                  {o.items.slice(0, 4).map((it) => (
                    <span key={it.id} className="flex items-center gap-2 rounded-xl bg-ink-50 py-1 pl-1 pr-2.5">
                      <span className="h-9 w-9 shrink-0 overflow-hidden rounded-lg bg-white">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img src={it.imageUrl ?? "/products/placeholder.svg"} alt={it.name} className="h-full w-full object-cover" />
                      </span>
                      <span className="max-w-[150px] truncate text-xs font-semibold text-ink-700">{it.name}</span>
                      {it.quantity > 1 && <span className="text-[11px] font-bold text-ink-400">×{it.quantity}</span>}
                    </span>
                  ))}
                  {o.items.length > 4 && <span className="text-xs font-semibold text-ink-400">+{o.items.length - 4} more</span>}
                </div>
                <span className="text-lg font-black tracking-tight text-ink-900">{formatKES(o.totalCents)}</span>
              </div>
            </Link>
          ))}
        </div>
      )}
    </div>
  );
}

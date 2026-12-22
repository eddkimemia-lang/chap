import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowRight, Boxes, CheckCircle2, Clock, Package, PlusCircle, Truck, Wallet } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { formatKES } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { subOrderStatusLabel, subOrderStatusTone, productStatusLabel, productStatusTone, supplierStatusLabel, supplierStatusTone } from "@/lib/status";
import { supplierSettlementSummary } from "@/modules/suppliers/service";
import { PageHeader, StatCard, Notice, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";

export const metadata = { title: "Supplier Dashboard" };

export default async function SupplierDashboardPage() {
  const user = await requireRole(["SUPPLIER"], "/supplier");
  const supplier = await db.supplier.findUnique({ where: { userId: user.id } });
  if (!supplier) redirect("/suppliers/register");

  const [products, liveCount, pendingCount, subOrders, openCount, summary] = await Promise.all([
    db.product.findMany({
      where: { supplierId: supplier.id },
      orderBy: { updatedAt: "desc" },
      take: 5,
      select: { id: true, name: true, status: true, stock: true, priceCents: true, updatedAt: true, images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } } },
    }),
    db.product.count({ where: { supplierId: supplier.id, status: "ACTIVE" } }),
    db.product.count({ where: { supplierId: supplier.id, status: "PENDING_REVIEW" } }),
    db.subOrder.findMany({
      where: { supplierId: supplier.id },
      orderBy: { id: "desc" },
      take: 5,
      include: { order: { select: { orderNumber: true, county: true, town: true, placedAt: true } }, _count: { select: { items: true } } },
    }),
    db.subOrder.count({ where: { supplierId: supplier.id, status: { in: ["NOTIFIED", "CONFIRMED", "PROCESSING", "DISPATCHED"] } } }),
    supplierSettlementSummary(supplier.id),
  ]);

  const approved = supplier.status === "APPROVED";

  return (
    <div className="space-y-6">
      <PageHeader
        title={`Karibu, ${supplier.businessName}`}
        description="Your supplier workspace — products, orders and settlements in one place."
        actions={
          approved ? (
            <Link href="/supplier/products/new" className={buttonClasses("primary", "md")}>
              <PlusCircle className="h-4 w-4" /> Submit a product
            </Link>
          ) : undefined
        }
      />

      {supplier.status === "PENDING" && (
        <Notice tone="warning" title="Your application is under review">
          Our partnerships team is reviewing <strong>{supplier.businessName}</strong>. You&apos;ll be notified by email once approved — typically within 2–3
          business days. You can prepare your product details in the meantime.
        </Notice>
      )}
      {supplier.status === "REJECTED" && (
        <Notice tone="danger" title="Application not approved">
          Your supplier application was not approved. Contact <strong>support@chap.co.ke</strong> if you&apos;d like feedback or to reapply.
        </Notice>
      )}
      {supplier.status === "SUSPENDED" && (
        <Notice tone="danger" title="Account suspended">
          Your supplier account is currently suspended. Please contact <strong>support@chap.co.ke</strong> to resolve this.
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Live products" value={liveCount} hint={pendingCount > 0 ? `${pendingCount} awaiting CHAP review` : "Visible in the CHAP store"} icon={<Package className="h-5 w-5" />} tone="success" />
        <StatCard label="Open orders" value={openCount} hint="Awaiting confirm, dispatch or delivery" icon={<Truck className="h-5 w-5" />} tone="brand" />
        <StatCard label="Available balance" value={formatKES(summary.availableCents)} hint={`${formatKES(summary.reservedCents)} reserved for payout requests`} icon={<Wallet className="h-5 w-5" />} tone="success" />
        <StatCard label="Pending settlements" value={formatKES(summary.pendingCents)} hint="Clears after the customer return window" icon={<Clock className="h-5 w-5" />} tone="warning" />
      </div>

      {!approved && (
        <Notice tone="info" title={`Account status: ${supplierStatusLabel[supplier.status]}`}>
          <Badge tone={supplierStatusTone[supplier.status]}>{supplierStatusLabel[supplier.status]}</Badge>{" "}
          <span className="ml-1">Product submission and order fulfilment unlock once your account is approved.</span>
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.4fr_1fr]">
        {/* Recent orders */}
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
            <div>
              <h2 className="text-base font-extrabold text-ink-900">Recent orders</h2>
              <p className="text-xs text-ink-500">Sub-orders assigned to you by CHAP</p>
            </div>
            <Link href="/supplier/orders" className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700">
              View all <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {subOrders.length === 0 ? (
            <div className="p-5">
              <EmptyState icon={<Truck className="h-5 w-5" />} title="No orders yet" description="When a customer buys one of your products, the order appears here for you to confirm and dispatch." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full text-sm">
                <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                  <tr>
                    <th className="px-5 py-3">Order</th>
                    <th className="px-3 py-3">Deliver to</th>
                    <th className="px-3 py-3">Items</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Your payout</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {subOrders.map((s) => (
                    <tr key={s.id} className="hover:bg-ink-50/40">
                      <td className="px-5 py-3">
                        <p className="font-bold text-ink-900">{s.order.orderNumber}</p>
                        <p className="text-[11px] text-ink-400">{formatDate(s.order.placedAt, true)}</p>
                      </td>
                      <td className="px-3 py-3 text-ink-600">
                        {s.order.town}, {s.order.county}
                      </td>
                      <td className="px-3 py-3 text-ink-600">{s._count.items}</td>
                      <td className="px-3 py-3">
                        <Badge tone={subOrderStatusTone[s.status]}>{subOrderStatusLabel[s.status]}</Badge>
                      </td>
                      <td className="px-5 py-3 text-right font-bold text-ink-900">{formatKES(s.payoutCents)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Recent products */}
        <section className="card overflow-hidden">
          <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
            <div>
              <h2 className="text-base font-extrabold text-ink-900">Your products</h2>
              <p className="text-xs text-ink-500">Latest submissions and updates</p>
            </div>
            <Link href="/supplier/products" className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700">
              Manage <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          {products.length === 0 ? (
            <div className="p-5">
              <EmptyState
                icon={<Boxes className="h-5 w-5" />}
                title="No products yet"
                description={approved ? "Submit your first product for CHAP review." : "Once approved, you can submit products here."}
                action={
                  approved ? (
                    <Link href="/supplier/products/new" className={buttonClasses("primary", "sm")}>
                      <PlusCircle className="h-4 w-4" /> Submit product
                    </Link>
                  ) : undefined
                }
              />
            </div>
          ) : (
            <ul className="divide-y divide-ink-100">
              {products.map((p) => (
                <li key={p.id} className="flex items-center gap-3 px-5 py-3">
                  <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-ink-100 bg-ink-50">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={p.images[0]?.url ?? "/products/placeholder.svg"} alt="" className="h-full w-full object-cover" />
                  </span>
                  <div className="min-w-0 flex-1">
                    <Link href={`/supplier/products/${p.id}`} className="line-clamp-1 text-sm font-bold text-ink-900 hover:text-brand-600">
                      {p.name}
                    </Link>
                    <p className="mt-0.5 flex items-center gap-2 text-[11px] text-ink-500">
                      <Badge tone={productStatusTone[p.status]}>{productStatusLabel[p.status]}</Badge>
                      <span>Stock {p.stock}</span>
                    </p>
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <section className="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <Link href="/supplier/orders" className="card flex items-center gap-3 p-4 transition hover:border-brand-200 hover:shadow-pop">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-brand-50 text-brand-600">
            <Truck className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-ink-900">Fulfil orders</p>
            <p className="text-xs text-ink-500">Confirm, dispatch and mark delivered</p>
          </div>
        </Link>
        <Link href="/supplier/payouts" className="card flex items-center gap-3 p-4 transition hover:border-brand-200 hover:shadow-pop">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-emerald-50 text-emerald-600">
            <Wallet className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-ink-900">Request a payout</p>
            <p className="text-xs text-ink-500">{formatKES(summary.availableCents)} available</p>
          </div>
        </Link>
        <Link href="/supplier/products/new" className="card flex items-center gap-3 p-4 transition hover:border-brand-200 hover:shadow-pop">
          <span className="grid h-10 w-10 place-items-center rounded-xl bg-sun-50 text-sun-700">
            <CheckCircle2 className="h-5 w-5" />
          </span>
          <div>
            <p className="text-sm font-extrabold text-ink-900">List a new product</p>
            <p className="text-xs text-ink-500">Submit for review in minutes</p>
          </div>
        </Link>
      </section>
    </div>
  );
}

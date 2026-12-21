import Link from "next/link";
import { redirect } from "next/navigation";
import { Package, PlusCircle } from "lucide-react";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { formatKES } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import { productStatusLabel, productStatusTone } from "@/lib/status";
import { withdrawSupplierProductAction } from "@/app/actions/supplier";
import { PageHeader, EmptyState, Notice } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "My Products" };

type Props = { searchParams: Promise<{ submitted?: string }> };

export default async function SupplierProductsPage({ searchParams }: Props) {
  const user = await requireRole(["SUPPLIER"], "/supplier/products");
  const supplier = await db.supplier.findUnique({ where: { userId: user.id }, select: { id: true, status: true } });
  if (!supplier) redirect("/suppliers/register");
  const sp = await searchParams;

  const products = await db.product.findMany({
    where: { supplierId: supplier.id },
    orderBy: { updatedAt: "desc" },
    include: { images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } }, category: { select: { name: true } } },
  });

  const approved = supplier.status === "APPROVED";

  return (
    <div className="space-y-5">
      <PageHeader
        title="My products"
        description="Products you supply to CHAP. Retail prices are set by CHAP; you control your wholesale price, stock and product details."
        actions={
          approved ? (
            <Link href="/supplier/products/new" className={buttonClasses("primary", "md")}>
              <PlusCircle className="h-4 w-4" /> Submit product
            </Link>
          ) : undefined
        }
      />

      {sp.submitted === "1" && (
        <Notice tone="success" title="Product submitted for review">
          Our merchandising team will review your submission and set the retail price. You&apos;ll be notified by email once it is approved or if changes
          are needed.
        </Notice>
      )}
      {!approved && (
        <Notice tone="warning" title="Account pending approval">
          You can view your products here. Submitting and editing products unlocks once CHAP approves your supplier account.
        </Notice>
      )}

      {products.length === 0 ? (
        <EmptyState
          icon={<Package className="h-5 w-5" />}
          title="You haven't listed any products yet"
          description="Submit a product with your wholesale price and stock. Once CHAP approves it and sets the retail price, it goes live on the store."
          action={
            approved ? (
              <Link href="/supplier/products/new" className={buttonClasses("primary", "sm")}>
                <PlusCircle className="h-4 w-4" /> Submit your first product
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="card overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[860px] text-sm">
              <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-3 py-3">Category</th>
                  <th className="px-3 py-3 text-right">Your wholesale</th>
                  <th className="px-3 py-3 text-right">CHAP retail</th>
                  <th className="px-3 py-3 text-right">Stock</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {products.map((p) => (
                  <tr key={p.id} className="hover:bg-ink-50/40">
                    <td className="px-5 py-3">
                      <div className="flex items-center gap-3">
                        <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-ink-100 bg-ink-50">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img src={p.images[0]?.url ?? "/products/placeholder.svg"} alt="" className="h-full w-full object-cover" />
                        </span>
                        <div className="min-w-0">
                          <p className="line-clamp-1 font-bold text-ink-900">{p.name}</p>
                          <p className="text-[11px] text-ink-400">
                            {p.sku} · Updated {formatDate(p.updatedAt)}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="px-3 py-3 text-ink-600">{p.category.name}</td>
                    <td className="px-3 py-3 text-right font-bold text-ink-900">{p.costCents ? formatKES(p.costCents) : "—"}</td>
                    <td className="px-3 py-3 text-right text-ink-600">{formatKES(p.priceCents)}</td>
                    <td className="px-3 py-3 text-right">
                      <span className={p.stock <= p.lowStockAt ? "font-bold text-red-600" : "text-ink-700"}>{p.stock}</span>
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={productStatusTone[p.status]}>{productStatusLabel[p.status]}</Badge>
                    </td>
                    <td className="px-5 py-3">
                      <div className="flex items-center justify-end gap-1.5">
                        <Link href={`/supplier/products/${p.id}`} className={buttonClasses("outline", "sm")}>
                          Edit
                        </Link>
                        {p.status !== "DISABLED" && (
                          <ActionButton
                            action={withdrawSupplierProductAction}
                            payload={{ productId: p.id }}
                            label="Withdraw"
                            variant="ghost"
                            confirm={`Withdraw "${p.name}" from sale? You can ask CHAP to re-list it later.`}
                          />
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}

import Link from "next/link";
import { AlertTriangle, Boxes, PackageX, Warehouse as WarehouseIcon } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, cn } from "@/lib/utils";
import { listLowStock } from "@/modules/inventory/service";
import { adjustStockAction, saveWarehouseAction, setWarehouseStockAction } from "@/app/actions/admin";
import { PageHeader, StatCard, Notice, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { SchemaForm } from "@/components/ui/SchemaForm";
import { QuickStockForm } from "@/components/admin/QuickStockForm";

export const metadata = { title: "Inventory" };

export default async function AdminInventoryPage() {
  await requireRole(STAFF_ROLES, "/admin/inventory");

  const [lowStock, activeCount, outCount, warehouses, inventoryItems, products] = await Promise.all([
    listLowStock(40),
    db.product.count({ where: { status: "ACTIVE" } }),
    db.product.count({ where: { status: "ACTIVE", stock: 0 } }),
    db.warehouse.findMany({ orderBy: { name: "asc" }, include: { _count: { select: { items: true } } } }),
    db.inventoryItem.findMany({
      orderBy: [{ quantity: "asc" }],
      take: 60,
      include: {
        product: { select: { id: true, name: true, sku: true } },
        variant: { select: { name: true } },
        warehouse: { select: { name: true } },
      },
    }),
    db.product.findMany({
      where: { status: { in: ["ACTIVE", "DRAFT", "PENDING_REVIEW"] } },
      orderBy: { name: "asc" },
      take: 250,
      select: { id: true, name: true, stock: true, sku: true, variants: { where: { active: true }, select: { id: true, name: true, stock: true }, orderBy: { sortOrder: "asc" } } },
    }),
  ]);

  const atRiskCount = lowStock.length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Inventory"
        description="Monitor stock across CHAP warehouses, catch low-stock listings early and adjust quantities with a full audit trail."
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Active products" value={activeCount} hint="Live listings on the store" icon={<Boxes className="h-5 w-5" />} tone="brand" />
        <StatCard label="Low stock" value={atRiskCount} hint="Active products at or below their alert threshold" icon={<AlertTriangle className="h-5 w-5" />} tone={atRiskCount > 0 ? "warning" : "success"} />
        <StatCard label="Out of stock" value={outCount} hint="Active products with zero units left" icon={<PackageX className="h-5 w-5" />} tone={outCount > 0 ? "danger" : "success"} />
        <StatCard label="Warehouses" value={warehouses.length} hint="Stock locations tracked in the system" icon={<WarehouseIcon className="h-5 w-5" />} tone="info" />
      </div>

      {/* Low stock */}
      <section className="card overflow-hidden">
        <div className="flex items-center justify-between border-b border-ink-100 px-5 py-4">
          <div>
            <h2 className="text-base font-extrabold text-ink-900">Low stock alerts</h2>
            <p className="text-xs text-ink-500">Restock quickly — enter the new total quantity and press Set.</p>
          </div>
          <Link href="/admin/products?status=ACTIVE" className="text-xs font-bold text-brand-600 hover:text-brand-700">
            All active products →
          </Link>
        </div>
        {lowStock.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={<Boxes className="h-5 w-5" />} title="Stock levels look healthy" description="No active products are at or below their low-stock threshold right now." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[820px] text-sm">
              <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-3 py-3">Source</th>
                  <th className="px-3 py-3 text-center">On hand</th>
                  <th className="px-3 py-3 text-center">Alert at</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-5 py-3 text-right">Set new quantity</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {lowStock.map((p) => (
                  <tr key={p.id} className="hover:bg-ink-50/40">
                    <td className="px-5 py-3">
                      <Link href={`/admin/products/${p.id}`} className="line-clamp-1 font-bold text-ink-900 hover:text-brand-600">
                        {p.name}
                      </Link>
                      <p className="font-mono text-[11px] text-ink-400">{p.sku}</p>
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-600">{p.source === "SUPPLIER" ? (p.supplier?.businessName ?? "Supplier") : "CHAP stock"}</td>
                    <td className="px-3 py-3 text-center">
                      <span className={cn("inline-flex min-w-9 justify-center rounded-lg px-2 py-0.5 text-base font-black", p.stock === 0 ? "bg-red-50 text-red-700" : "bg-amber-50 text-amber-800")}>{p.stock}</span>
                    </td>
                    <td className="px-3 py-3 text-center text-ink-500">{p.lowStockAt}</td>
                    <td className="px-3 py-3">
                      <Badge tone={p.stock === 0 ? "danger" : "warning"}>{p.stock === 0 ? "Out of stock" : p.stock <= Math.max(1, Math.floor(p.lowStockAt / 2)) ? "Critical" : "Low"}</Badge>
                    </td>
                    <td className="px-5 py-3 text-right">
                      <QuickStockForm action={adjustStockAction} productId={p.id} current={p.stock} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Warehouses */}
        <section className="card overflow-hidden">
          <div className="border-b border-ink-100 px-5 py-4">
            <h2 className="text-base font-extrabold text-ink-900">Warehouses</h2>
            <p className="text-xs text-ink-500">Physical stock locations. Adding warehouse stock recalculates the product total automatically.</p>
          </div>
          {warehouses.length === 0 ? (
            <p className="px-5 py-4 text-sm text-ink-500">No warehouses yet. Add your first warehouse on the right to start tracking bin-level stock.</p>
          ) : (
            <ul className="divide-y divide-ink-100">
              {warehouses.map((w) => (
                <li key={w.id} className="flex items-center justify-between gap-3 px-5 py-3 text-sm">
                  <div>
                    <p className="font-bold text-ink-900">{w.name}</p>
                    <p className="text-[11px] text-ink-500">
                      {w.town ? `${w.town}, ` : ""}
                      {w.county}
                      {w.address ? ` · ${w.address}` : ""}
                    </p>
                  </div>
                  <Badge tone={w.active ? "success" : "neutral"}>{w._count.items} stock row{w._count.items === 1 ? "" : "s"}</Badge>
                </li>
              ))}
            </ul>
          )}
          <div className="border-t border-ink-100 bg-ink-50/40 p-5">
            <h3 className="mb-3 text-sm font-extrabold text-ink-900">Add a warehouse</h3>
            <SchemaForm
              action={saveWarehouseAction}
              size="sm"
              fields={[
                { name: "name", label: "Warehouse name", type: "text", required: true, placeholder: "e.g. Nairobi CBD Store" },
                { name: "county", label: "County", type: "text", required: true, placeholder: "e.g. Nairobi" },
                { name: "town", label: "Town", type: "text", placeholder: "e.g. Nairobi CBD" },
                { name: "address", label: "Address / building", type: "text", placeholder: "e.g. Bazaar Plaza, 3rd floor" },
              ]}
              submitLabel="Add warehouse"
              pendingText="Adding…"
              resetOnSuccess
            />
          </div>
        </section>

        {/* Set warehouse stock */}
        <section className="card overflow-hidden">
          <div className="border-b border-ink-100 px-5 py-4">
            <h2 className="text-base font-extrabold text-ink-900">Record stock in a warehouse</h2>
            <p className="text-xs text-ink-500">Sets the quantity for a product (or variant) in a warehouse and syncs the product&apos;s total stock.</p>
          </div>
          <div className="p-5">
            {warehouses.length === 0 ? (
              <Notice tone="info">Add a warehouse first, then you can record stock against it here.</Notice>
            ) : (
              <SchemaForm
                action={setWarehouseStockAction}
                size="sm"
                fields={[
                  {
                    name: "productId",
                    label: "Product",
                    type: "select",
                    required: true,
                    full: true,
                    options: [{ value: "", label: "Choose a product…" }, ...products.map((p) => ({ value: p.id, label: `${p.name} (${p.sku}) — ${p.stock} on hand` }))],
                  },
                  {
                    name: "warehouseId",
                    label: "Warehouse",
                    type: "select",
                    required: true,
                    options: [{ value: "", label: "Choose a warehouse…" }, ...warehouses.map((w) => ({ value: w.id, label: `${w.name} (${w.county})` }))],
                  },
                  { name: "quantity", label: "Quantity in this warehouse", type: "number", required: true, min: 0, step: 1, defaultValue: 0 },
                  { name: "reorderLevel", label: "Reorder level", type: "number", min: 0, step: 1, placeholder: "e.g. 5" },
                ]}
                submitLabel="Save warehouse stock"
                pendingText="Saving…"
                variant="primary"
                resetOnSuccess
              />
            )}
            <p className="mt-3 text-[11px] leading-relaxed text-ink-400">
              Tip: products with no warehouse rows keep their manually-set stock (use the quick stock editor or the product page). Once a warehouse row exists, the product&apos;s stock
              becomes the sum of its warehouse rows.
            </p>
          </div>
        </section>
      </div>

      {/* Warehouse stock rows */}
      <section className="card overflow-hidden">
        <div className="border-b border-ink-100 px-5 py-4">
          <h2 className="text-base font-extrabold text-ink-900">Warehouse stock rows ({inventoryItems.length})</h2>
          <p className="text-xs text-ink-500">Lowest quantities first — reserved units are held for unpaid or unfulfilled orders.</p>
        </div>
        {inventoryItems.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={<WarehouseIcon className="h-5 w-5" />} title="No warehouse-level stock yet" description="Record stock against a warehouse above to see per-location rows here." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px] text-sm">
              <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3">Product</th>
                  <th className="px-3 py-3">Variant</th>
                  <th className="px-3 py-3">Warehouse</th>
                  <th className="px-3 py-3 text-right">On hand</th>
                  <th className="px-3 py-3 text-right">Reserved</th>
                  <th className="px-5 py-3 text-right">Reorder level</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {inventoryItems.map((it) => (
                  <tr key={it.id} className="hover:bg-ink-50/40">
                    <td className="px-5 py-3">
                      <Link href={`/admin/products/${it.product.id}`} className="font-bold text-ink-900 hover:text-brand-600">
                        {it.product.name}
                      </Link>
                      <p className="font-mono text-[11px] text-ink-400">{it.product.sku}</p>
                    </td>
                    <td className="px-3 py-3 text-xs text-ink-600">{it.variant?.name ?? "Base product"}</td>
                    <td className="px-3 py-3 text-xs text-ink-600">{it.warehouse.name}</td>
                    <td className="px-3 py-3 text-right">
                      <span className={cn("rounded-lg px-2 py-0.5 text-xs font-extrabold", it.quantity <= it.reorderLevel ? "bg-amber-50 text-amber-800" : "bg-ink-50 text-ink-800")}>{it.quantity}</span>
                    </td>
                    <td className="px-3 py-3 text-right text-ink-500">{it.reserved}</td>
                    <td className="px-5 py-3 text-right text-ink-500">{it.reorderLevel}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>

      <p className="text-[11px] text-ink-400">Stock changes are logged to the audit trail with the staff member, time and reason. Last rendered {formatDate(new Date(), true)}.</p>
    </div>
  );
}

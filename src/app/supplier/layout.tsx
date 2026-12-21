import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PortalShell } from "@/components/portal/PortalShell";
import type { PortalNavGroup } from "@/components/portal/PortalNav";

export const dynamic = "force-dynamic";

export default async function SupplierLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(["SUPPLIER"], "/supplier");
  const supplier = await db.supplier.findUnique({ where: { userId: user.id }, select: { id: true, businessName: true, status: true } });
  if (!supplier) redirect("/suppliers/register");

  const [openOrders, pendingProducts] = await Promise.all([
    db.subOrder.count({ where: { supplierId: supplier.id, status: { in: ["NOTIFIED", "CONFIRMED", "PROCESSING"] } } }),
    db.product.count({ where: { supplierId: supplier.id, status: "PENDING_REVIEW" } }),
  ]);

  const groups: PortalNavGroup[] = [
    {
      items: [{ href: "/supplier", label: "Dashboard", icon: "LayoutDashboard" }],
    },
    {
      title: "Catalogue",
      items: [
        { href: "/supplier/products", label: "My products", icon: "Package", badge: pendingProducts || undefined },
        { href: "/supplier/products/new", label: "Submit product", icon: "PlusCircle" },
      ],
    },
    {
      title: "Fulfilment",
      items: [{ href: "/supplier/orders", label: "Orders", icon: "Truck", badge: openOrders || undefined }],
    },
    {
      title: "Finance",
      items: [{ href: "/supplier/payouts", label: "Settlements & payouts", icon: "Wallet" }],
    },
  ];

  return (
    <PortalShell
      portalName="Supplier"
      portalTag={supplier.businessName}
      groups={groups}
      rootHref="/supplier"
      userName={user.name}
      userEmail={user.email}
      roleLabel="Supplier partner"
      accent="emerald"
    >
      {children}
    </PortalShell>
  );
}

import { db } from "@/lib/db";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { roleLabel } from "@/lib/status";
import { PortalShell } from "@/components/portal/PortalShell";
import type { PortalNavGroup } from "@/components/portal/PortalNav";

export const dynamic = "force-dynamic";
export const metadata = { title: { default: "Admin", template: "%s · CHAP Admin" }, robots: { index: false, follow: false } };

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(STAFF_ROLES, "/admin");

  const [pendingConfirm, pendingProducts, pendingSuppliers, pendingResellers, pendingPayouts, openTickets, newQuotes, pendingReviews, requestedRefunds] = await Promise.all([
    db.order.count({ where: { requiresConfirmation: true, status: "ORDER_RECEIVED" } }),
    db.product.count({ where: { status: "PENDING_REVIEW" } }),
    db.supplier.count({ where: { status: "PENDING" } }),
    db.reseller.count({ where: { status: "PENDING" } }),
    db.payout.count({ where: { status: "REQUESTED" } }),
    db.supportTicket.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } }),
    db.quoteRequest.count({ where: { status: "NEW" } }),
    db.review.count({ where: { status: "PENDING" } }),
    db.refund.count({ where: { status: "REQUESTED" } }),
  ]);

  const groups: PortalNavGroup[] = [
    {
      items: [{ href: "/admin", label: "Dashboard", icon: "LayoutDashboard" }],
    },
    {
      title: "Sell",
      items: [
        { href: "/admin/orders", label: "Orders", icon: "ShoppingCart", badge: pendingConfirm || undefined },
        { href: "/admin/products", label: "Products", icon: "Package" },
        { href: "/admin/categories", label: "Categories", icon: "FolderTree" },
        { href: "/admin/brands", label: "Brands", icon: "Tags" },
        { href: "/admin/submissions", label: "Submissions", icon: "ClipboardList", badge: pendingProducts || undefined },
        { href: "/admin/inventory", label: "Inventory", icon: "Boxes" },
        { href: "/admin/pricing", label: "Pricing engine", icon: "Percent" },
        { href: "/admin/reviews", label: "Reviews", icon: "Star", badge: pendingReviews || undefined },
      ],
    },
    {
      title: "Marketing",
      items: [
        { href: "/admin/campaigns", label: "Campaigns", icon: "Megaphone" },
        { href: "/admin/coupons", label: "Coupons", icon: "Ticket" },
        { href: "/admin/bundles", label: "Bundles", icon: "Layers" },
        { href: "/admin/banners", label: "Banners", icon: "Image" },
        { href: "/admin/newsletter", label: "Newsletter", icon: "Mail" },
      ],
    },
    {
      title: "Partners & customers",
      items: [
        { href: "/admin/suppliers", label: "Suppliers", icon: "Store", badge: pendingSuppliers || undefined },
        { href: "/admin/resellers", label: "Resellers", icon: "Users", badge: pendingResellers || undefined },
        { href: "/admin/quotes", label: "B2B quotes", icon: "FileText", badge: newQuotes || undefined },
        { href: "/admin/support", label: "Support", icon: "LifeBuoy", badge: openTickets || undefined },
        { href: "/admin/users", label: "Users & staff", icon: "UserCog" },
      ],
    },
    {
      title: "Finance",
      items: [
        { href: "/admin/payouts", label: "Payouts", icon: "Banknote", badge: pendingPayouts || undefined },
        { href: "/admin/finance", label: "Payments & refunds", icon: "Receipt", badge: requestedRefunds || undefined },
      ],
    },
    {
      title: "Content",
      items: [
        { href: "/admin/blog", label: "Blog posts", icon: "FileText" },
        { href: "/admin/faqs", label: "FAQs", icon: "HelpCircle" },
        { href: "/admin/pages", label: "Content pages", icon: "Globe" },
      ],
    },
    {
      title: "Operations & system",
      items: [
        { href: "/admin/delivery", label: "Delivery & zones", icon: "Truck" },
        { href: "/admin/analytics", label: "Analytics & BI", icon: "BarChart3" },
        { href: "/admin/audit", label: "Audit log", icon: "ScrollText" },
        { href: "/admin/settings", label: "Settings", icon: "Settings" },
      ],
    },
  ];

  return (
    <PortalShell
      portalName="Admin"
      portalTag="CHAP Operations"
      groups={groups}
      rootHref="/admin"
      userName={user.name}
      userEmail={user.email}
      roleLabel={roleLabel[user.role] ?? user.role}
      accent="ink"
    >
      {children}
    </PortalShell>
  );
}

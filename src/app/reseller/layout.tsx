import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { PortalShell } from "@/components/portal/PortalShell";
import type { PortalNavGroup } from "@/components/portal/PortalNav";

export const dynamic = "force-dynamic";

export default async function ResellerLayout({ children }: { children: React.ReactNode }) {
  const user = await requireRole(["RESELLER"], "/reseller");
  const reseller = await db.reseller.findUnique({
    where: { userId: user.id },
    select: { id: true, code: true, status: true },
  });
  if (!reseller) redirect("/resellers/register");

  const pendingWithdrawals = await db.payout.count({
    where: { resellerId: reseller.id, status: { in: ["REQUESTED", "APPROVED", "PROCESSING"] } },
  });

  const groups: PortalNavGroup[] = [
    {
      items: [{ href: "/reseller", label: "Dashboard", icon: "LayoutDashboard" }],
    },
    {
      title: "Earn",
      items: [
        { href: "/reseller/products", label: "Share products", icon: "Link2" },
        { href: "/reseller/commissions", label: "Commissions", icon: "Percent" },
        { href: "/reseller/payouts", label: "Withdrawals", icon: "Wallet", badge: pendingWithdrawals || undefined },
      ],
    },
    {
      title: "Community",
      items: [{ href: "/reseller/leaderboard", label: "Leaderboard", icon: "PieChart" }],
    },
  ];

  return (
    <PortalShell
      portalName="Reseller"
      portalTag={`Code ${reseller.code}`}
      groups={groups}
      rootHref="/reseller"
      userName={user.name}
      userEmail={user.email}
      roleLabel="CHAP reseller"
      accent="brand"
    >
      {children}
    </PortalShell>
  );
}

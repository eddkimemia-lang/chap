import { NextResponse } from "next/server";
import { getApiUser, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { toCsv } from "@/lib/utils";

export const dynamic = "force-dynamic";

const kes = (cents: number | null | undefined) => ((cents ?? 0) / 100).toFixed(2);
const iso = (d: Date | null | undefined) => (d ? d.toISOString() : "");

/**
 * Staff CSV export endpoint: /api/admin/export?type=orders|customers|products|commissions|payouts|subscribers
 * Money columns are exported in KES. Finance-only datasets require finance/ops/admin roles.
 */
export async function GET(req: Request) {
  const user = await getApiUser(STAFF_ROLES);
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const type = new URL(req.url).searchParams.get("type") ?? "orders";
  const financeRoles = ["SUPER_ADMIN", "FINANCE_MANAGER", "OPS_MANAGER"];
  if ((type === "commissions" || type === "payouts") && !financeRoles.includes(user.role)) {
    return NextResponse.json({ error: "Forbidden: finance role required for this export" }, { status: 403 });
  }

  let headers: string[] = [];
  let rows: unknown[][] = [];

  try {
    if (type === "orders") {
      const orders = await db.order.findMany({ orderBy: { createdAt: "desc" }, take: 5000 });
      headers = [
        "order_number",
        "placed_at",
        "status",
        "payment_status",
        "email",
        "phone",
        "county",
        "town",
        "delivery_method",
        "subtotal_kes",
        "discount_kes",
        "points_redeemed_kes",
        "delivery_fee_kes",
        "total_kes",
        "cost_kes_private",
        "coupon_code",
        "reseller_code",
        "delivered_at",
      ];
      rows = orders.map((o) => [
        o.orderNumber,
        iso(o.placedAt),
        o.status,
        o.paymentStatus,
        o.email,
        o.phone,
        o.county,
        o.town,
        o.deliveryMethod,
        kes(o.subtotalCents),
        kes(o.discountCents),
        kes(o.pointsRedeemedCents),
        kes(o.deliveryFeeCents),
        kes(o.totalCents),
        kes(o.costCents),
        o.couponCode ?? "",
        o.resellerCode ?? "",
        iso(o.deliveredAt),
      ]);
    } else if (type === "customers") {
      const users = await db.user.findMany({
        where: { role: "CUSTOMER" },
        orderBy: { createdAt: "desc" },
        take: 10000,
        include: { _count: { select: { orders: true } } },
      });
      headers = ["name", "email", "phone", "status", "orders_count", "joined_at"];
      rows = users.map((u) => [u.name, u.email, u.phone ?? "", u.status, u._count.orders, iso(u.createdAt)]);
    } else if (type === "products") {
      const products = await db.product.findMany({
        orderBy: { createdAt: "desc" },
        take: 10000,
        include: { category: { select: { name: true } }, supplier: { select: { businessName: true } } },
      });
      headers = [
        "name",
        "sku",
        "status",
        "source",
        "category",
        "supplier",
        "price_kes",
        "compare_at_kes",
        "cost_kes_private",
        "stock",
        "low_stock_at",
        "sales_count",
        "created_at",
      ];
      rows = products.map((p) => [
        p.name,
        p.sku,
        p.status,
        p.source,
        p.category.name,
        p.supplier?.businessName ?? "",
        kes(p.priceCents),
        kes(p.compareAtCents),
        kes(p.costCents),
        p.stock,
        p.lowStockAt,
        p.salesCount,
        iso(p.createdAt),
      ]);
    } else if (type === "commissions") {
      const commissions = await db.resellerCommission.findMany({
        orderBy: { createdAt: "desc" },
        take: 10000,
        include: {
          reseller: { select: { code: true, user: { select: { name: true } } } },
          order: { select: { orderNumber: true } },
        },
      });
      headers = ["created_at", "reseller_code", "reseller_name", "order_number", "amount_kes", "rate_pct", "status", "cleared_at"];
      rows = commissions.map((c) => [
        iso(c.createdAt),
        c.reseller.code,
        c.reseller.user.name,
        c.order.orderNumber,
        kes(c.amountCents),
        c.rate,
        c.status,
        iso(c.clearedAt),
      ]);
    } else if (type === "payouts") {
      const payouts = await db.payout.findMany({
        orderBy: { requestedAt: "desc" },
        take: 10000,
        include: {
          reseller: { select: { code: true, user: { select: { name: true } } } },
          supplier: { select: { businessName: true } },
        },
      });
      headers = ["requested_at", "payee_type", "payee", "amount_kes", "method", "status", "reference", "processed_at"];
      rows = payouts.map((p) => [
        iso(p.requestedAt),
        p.payeeType,
        p.payeeType === "reseller" ? `${p.reseller?.user.name ?? ""} (${p.reseller?.code ?? ""})` : (p.supplier?.businessName ?? ""),
        kes(p.amountCents),
        p.method,
        p.status,
        p.reference ?? "",
        iso(p.processedAt),
      ]);
    } else if (type === "subscribers") {
      const subscribers = await db.newsletterSubscriber.findMany({ orderBy: { consentedAt: "desc" }, take: 20000 });
      headers = ["email", "phone", "source", "status", "consented_at", "unsubscribed_at"];
      rows = subscribers.map((s) => [
        s.email,
        s.phone ?? "",
        s.source ?? "",
        s.unsubscribedAt ? "unsubscribed" : "subscribed",
        iso(s.consentedAt),
        iso(s.unsubscribedAt),
      ]);
    } else {
      return NextResponse.json({ error: "Unknown export type. Use orders, customers, products, commissions, payouts or subscribers." }, { status: 400 });
    }
  } catch (err) {
    console.error("[admin/export] error", err);
    return NextResponse.json({ error: "Export failed. Check the database connection." }, { status: 500 });
  }

  const csv = "\uFEFF" + toCsv(headers, rows); // BOM so Excel opens UTF-8 correctly
  const stamp = new Date().toISOString().slice(0, 10);
  return new NextResponse(csv, {
    status: 200,
    headers: {
      "Content-Type": "text/csv; charset=utf-8",
      "Content-Disposition": `attachment; filename="chap-${type}-${stamp}.csv"`,
      "Cache-Control": "no-store",
    },
  });
}

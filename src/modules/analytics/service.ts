import "server-only";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { formatKES, pctOf } from "@/lib/money";
import { computePricing } from "@/modules/pricing/engine";

// ─── Event tracking ──────────────────────────────────────────────────────────

export async function recordEvent(
  type: string,
  data: { productId?: string | null; userId?: string | null; sessionKey?: string | null; meta?: Record<string, unknown> } = {},
): Promise<void> {
  try {
    await db.analyticsEvent.create({
      data: {
        type,
        productId: data.productId ?? null,
        userId: data.userId ?? null,
        sessionKey: data.sessionKey ?? null,
        meta: data.meta ? JSON.parse(JSON.stringify(data.meta)) : undefined,
      },
    });
  } catch {
    /* analytics must never break a request */
  }
}

// ─── Admin dashboard (all figures computed live from the database) ───────────

export async function getAdminDashboard() {
  const now = new Date();
  const since30 = new Date(now.getTime() - 30 * 24 * 60 * 60 * 1000);
  const settings = await getSettings();

  const [
    paidOrders,
    totalOrders,
    cancelledOrders,
    refundsAgg,
    refundedOrderCount,
    paidItems,
    gmvAgg,
    pendingConfirmCount,
    activeProductsCount,
    customersCount,
    lowStock,
    pendingPayoutsAgg,
    pendingSubOrders,
    recentOrders,
    viewEvents,
    purchaseEvents,
    pendingProducts,
    pendingSuppliers,
    pendingResellers,
    openTickets,
    newQuotes,
    commissionsAgg,
    statusGroups,
  ] = await Promise.all([
    db.order.findMany({
      where: { paymentStatus: "PAID" },
      select: { id: true, totalCents: true, costCents: true, createdAt: true, userId: true },
    }),
    db.order.count(),
    db.order.count({ where: { status: "CANCELLED" } }),
    db.refund.aggregate({ where: { status: "PROCESSED" }, _sum: { amountCents: true } }),
    db.order.count({ where: { paymentStatus: { in: ["REFUNDED", "PARTIALLY_REFUNDED"] } } }),
    db.orderItem.findMany({
      where: { order: { paymentStatus: "PAID" } },
      select: {
        productId: true,
        name: true,
        quantity: true,
        totalCents: true,
        unitCostCents: true,
        product: { select: { categoryId: true, category: { select: { name: true } } } },
      },
    }),
    db.order.aggregate({ where: { status: { not: "CANCELLED" } }, _sum: { totalCents: true } }),
    db.order.count({ where: { requiresConfirmation: true, status: "ORDER_RECEIVED" } }),
    db.product.count({ where: { status: "ACTIVE" } }),
    db.user.count({ where: { role: "CUSTOMER" } }),
    db.product.findMany({
      where: { status: "ACTIVE", stock: { lte: db.product.fields.lowStockAt } },
      orderBy: { stock: "asc" },
      take: 8,
      select: { id: true, name: true, slug: true, stock: true, lowStockAt: true },
    }),
    db.payout.aggregate({ where: { status: { in: ["REQUESTED", "APPROVED", "PROCESSING"] } }, _sum: { amountCents: true }, _count: { _all: true } }),
    db.subOrder.count({ where: { status: { in: ["NOTIFIED", "CONFIRMED", "PROCESSING"] } } }),
    db.order.findMany({
      orderBy: { createdAt: "desc" },
      take: 8,
      select: { id: true, orderNumber: true, totalCents: true, status: true, paymentStatus: true, createdAt: true, email: true },
    }),
    db.analyticsEvent.count({ where: { type: "product_view", createdAt: { gte: since30 } } }),
    db.analyticsEvent.count({ where: { type: "purchase", createdAt: { gte: since30 } } }),
    db.product.count({ where: { status: "PENDING_REVIEW" } }),
    db.supplier.count({ where: { status: "PENDING" } }),
    db.reseller.count({ where: { status: "PENDING" } }),
    db.supportTicket.count({ where: { status: { in: ["OPEN", "IN_PROGRESS"] } } }),
    db.quoteRequest.count({ where: { status: "NEW" } }),
    db.resellerCommission.aggregate({ where: { status: { in: ["PENDING", "CLEARING", "APPROVED", "PAID"] } }, _sum: { amountCents: true } }),
    db.order.groupBy({ by: ["status"], _count: { _all: true } }),
  ]);

  const revenueCents = paidOrders.reduce((s, o) => s + o.totalCents, 0);
  const refundsCents = refundsAgg._sum.amountCents ?? 0;
  const cogsCents = paidOrders.reduce((s, o) => s + o.costCents, 0);
  const paidCount = paidOrders.length;
  const commissionsCents = commissionsAgg._sum.amountCents ?? 0;
  const paymentFeesCents = pctOf(revenueCents, settings.paymentFeePct);
  const netRevenueCents = revenueCents - refundsCents;
  const grossProfitCents = revenueCents - refundsCents - cogsCents;
  const contributionProfitCents = grossProfitCents - commissionsCents - paymentFeesCents;

  // Product / category profitability from paid order lines
  const prodMap = new Map<string, { productId: string; name: string; units: number; revenueCents: number; profitCents: number }>();
  const catMap = new Map<string, { categoryId: string; name: string; units: number; revenueCents: number; profitCents: number }>();
  for (const it of paidItems) {
    const profit = it.totalCents - it.unitCostCents * it.quantity;
    const p = prodMap.get(it.productId) ?? { productId: it.productId, name: it.name, units: 0, revenueCents: 0, profitCents: 0 };
    p.units += it.quantity;
    p.revenueCents += it.totalCents;
    p.profitCents += profit;
    prodMap.set(it.productId, p);
    const cid = it.product.categoryId;
    const c = catMap.get(cid) ?? { categoryId: cid, name: it.product.category.name, units: 0, revenueCents: 0, profitCents: 0 };
    c.units += it.quantity;
    c.revenueCents += it.totalCents;
    c.profitCents += profit;
    catMap.set(cid, c);
  }
  const topProducts = [...prodMap.values()].sort((a, b) => b.revenueCents - a.revenueCents).slice(0, 6);
  const topCategories = [...catMap.values()].sort((a, b) => b.revenueCents - a.revenueCents).slice(0, 6);

  // 14-day revenue trend
  const days: { date: string; label: string; revenueCents: number; orders: number }[] = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date(now.getFullYear(), now.getMonth(), now.getDate() - i);
    days.push({ date: d.toISOString().slice(0, 10), label: d.toLocaleDateString("en-KE", { day: "numeric", month: "short" }), revenueCents: 0, orders: 0 });
  }
  for (const o of paidOrders) {
    const key = new Date(o.createdAt).toISOString().slice(0, 10);
    const day = days.find((d) => d.date === key);
    if (day) {
      day.revenueCents += o.totalCents;
      day.orders += 1;
    }
  }

  const [suppliers, resellers] = await Promise.all([
    db.supplier.findMany({
      where: { status: "APPROVED" },
      orderBy: [{ fulfilmentScore: "desc" }, { onTimeRate: "desc" }],
      take: 6,
      select: { id: true, businessName: true, fulfilmentScore: true, onTimeRate: true, _count: { select: { subOrders: true, products: true } } },
    }),
    db.reseller.findMany({
      where: { status: "APPROVED" },
      orderBy: [{ totalSales: "desc" }, { totalClicks: "desc" }],
      take: 5,
      select: { id: true, code: true, totalSales: true, totalClicks: true, user: { select: { name: true } } },
    }),
  ]);

  return {
    metrics: {
      revenueCents,
      netRevenueCents,
      gmvCents: gmvAgg._sum.totalCents ?? 0,
      refundsCents,
      cogsCents,
      grossProfitCents,
      contributionProfitCents,
      commissionsCents,
      paymentFeesCents,
      paidOrders: paidCount,
      totalOrders,
      cancelledOrders,
      aovCents: paidCount > 0 ? Math.round(revenueCents / paidCount) : 0,
      conversionRatePct: viewEvents > 0 ? Math.min(100, (purchaseEvents / viewEvents) * 100) : 0,
      refundRatePct: paidCount > 0 ? (refundedOrderCount / paidCount) * 100 : 0,
      grossMarginPct: netRevenueCents > 0 ? (grossProfitCents / netRevenueCents) * 100 : 0,
      contributionMarginPct: netRevenueCents > 0 ? (contributionProfitCents / netRevenueCents) * 100 : 0,
      activeProductsCount,
      customersCount,
      pendingSubOrders,
      viewEvents30: viewEvents,
      purchaseEvents30: purchaseEvents,
    },
    queues: {
      pendingConfirmCount,
      pendingProducts,
      pendingSuppliers,
      pendingResellers,
      openTickets,
      newQuotes,
      pendingPayoutsCount: pendingPayoutsAgg._count._all,
      pendingPayoutsCents: pendingPayoutsAgg._sum.amountCents ?? 0,
    },
    lowStock,
    recentOrders,
    topProducts,
    topCategories,
    days,
    suppliers,
    resellers,
    statusCounts: statusGroups.map((g) => ({ status: g.status, count: g._count._all })),
  };
}

export type AdminDashboard = Awaited<ReturnType<typeof getAdminDashboard>>;

// ─── Business intelligence alerts ────────────────────────────────────────────

export type BiAlert = {
  type: string;
  severity: "high" | "medium" | "low";
  title: string;
  detail: string;
  href: string;
};

export async function getBiAlerts(): Promise<BiAlert[]> {
  const settings = await getSettings();
  const alerts: BiAlert[] = [];
  const since30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  // 1. Products getting views but no purchases
  const viewed = await db.product.findMany({
    where: { status: "ACTIVE", viewCount: { gte: 100 }, salesCount: 0 },
    orderBy: { viewCount: "desc" },
    take: 4,
    select: { name: true, slug: true, viewCount: true },
  });
  for (const p of viewed) {
    alerts.push({
      type: "views_no_sales",
      severity: "medium",
      title: `High interest, no sales: ${p.name}`,
      detail: `${p.viewCount} views and zero purchases. Review pricing, photos, description or reviews.`,
      href: `/product/${p.slug}`,
    });
  }

  // 2. Loss-making / below-floor products
  const priced = await db.product.findMany({
    where: { status: "ACTIVE", costCents: { not: null } },
    include: { category: { select: { name: true, minMarginPct: true } } },
    take: 500,
  });
  for (const p of priced) {
    const minMargin = p.minMarginPct ?? p.category.minMarginPct;
    const r = computePricing({
      costCents: p.costCents ?? 0,
      sellingPriceCents: p.priceCents,
      paymentFeePct: settings.paymentFeePct,
      resellerCommissionPct: p.resellerCommissionPct ?? settings.defaultResellerCommissionPct,
      deliverySubsidyCents: settings.deliverySubsidyCents,
      minMarginPct: minMargin,
    });
    if (!r.flags.hasCost) continue;
    if (r.flags.lossMaking) {
      alerts.push({
        type: "loss_making",
        severity: "high",
        title: `Loss-making product: ${p.name}`,
        detail: `Contribution profit is ${formatKES(r.contributionProfitCents)} per unit at ${formatKES(p.priceCents)}. Minimum price: ${formatKES(r.minPriceCents)}.`,
        href: `/admin/pricing?focus=${p.id}`,
      });
    } else if (r.flags.belowMinMargin) {
      alerts.push({
        type: "below_margin_floor",
        severity: "medium",
        title: `Below margin floor: ${p.name}`,
        detail: `Contribution margin ${r.contributionMarginPct.toFixed(1)}% is under the ${minMargin}% floor for ${p.category.name}. Suggested price: ${formatKES(r.suggestedPriceCents)}.`,
        href: `/admin/pricing?focus=${p.id}`,
      });
    }
  }

  // 3. Suppliers missing fulfilment deadlines
  const overdue = await db.subOrder.findMany({
    where: { status: { in: ["NOTIFIED", "CONFIRMED", "PROCESSING"] }, deadlineAt: { lt: new Date() } },
    include: { supplier: { select: { businessName: true } }, order: { select: { orderNumber: true } } },
    take: 5,
  });
  for (const s of overdue) {
    alerts.push({
      type: "supplier_overdue",
      severity: "high",
      title: `${s.supplier.businessName} missed a fulfilment deadline`,
      detail: `Order ${s.order.orderNumber} is past its supplier deadline. Reassign, source alternatively or refund the customer.`,
      href: `/admin/orders/${s.orderId}`,
    });
  }

  // 4. Out-of-stock products (that have sold before are urgent)
  const outOfStock = await db.product.findMany({
    where: { status: "ACTIVE", stock: 0 },
    orderBy: { salesCount: "desc" },
    take: 4,
    select: { id: true, name: true, salesCount: true },
  });
  for (const p of outOfStock) {
    alerts.push({
      type: "out_of_stock",
      severity: p.salesCount > 0 ? "high" : "low",
      title: `Out of stock: ${p.name}`,
      detail: p.salesCount > 0 ? `Sold ${p.salesCount} times before running out. Restock urgently or pause the listing.` : "No units left. Restock or disable the listing.",
      href: `/admin/products/${p.id}`,
    });
  }

  // 5. Frequently returned products
  const refunds = await db.refund.findMany({
    where: { status: { in: ["REQUESTED", "APPROVED", "PROCESSED"] } },
    include: { order: { include: { items: { select: { productId: true, name: true } } } } },
    take: 150,
  });
  const returnCount = new Map<string, { name: string; count: number }>();
  for (const r of refunds) {
    for (const it of r.order.items) {
      const entry = returnCount.get(it.productId) ?? { name: it.name, count: 0 };
      entry.count += 1;
      returnCount.set(it.productId, entry);
    }
  }
  for (const [productId, entry] of [...returnCount.entries()].filter(([, e]) => e.count >= 2).sort((a, b) => b[1].count - a[1].count).slice(0, 3)) {
    alerts.push({
      type: "frequently_returned",
      severity: "medium",
      title: `Frequently returned: ${entry.name}`,
      detail: `${entry.count} return/refund requests involving this product. Check quality with the supplier.`,
      href: `/admin/products/${productId}`,
    });
  }

  // 6. Zero-result searches (demand signal)
  const zero = await db.searchLog.groupBy({
    by: ["term"],
    where: { resultCount: 0, createdAt: { gte: since30 } },
    _count: { _all: true },
    orderBy: { _count: { term: "desc" } },
    take: 5,
  });
  for (const z of zero) {
    if (z._count._all >= 2) {
      alerts.push({
        type: "zero_search",
        severity: "low",
        title: `Customers searched for "${z.term}" with no results`,
        detail: `${z._count._all} zero-result searches in the last 30 days — sourcing opportunity.`,
        href: `/admin/analytics`,
      });
    }
  }

  // 7. Running campaigns with no products
  const emptyCampaigns = await db.campaign.findMany({
    where: { active: true, endsAt: { gte: new Date() }, products: { none: {} } },
    select: { id: true, name: true },
    take: 3,
  });
  for (const c of emptyCampaigns) {
    alerts.push({
      type: "empty_campaign",
      severity: "low",
      title: `Campaign "${c.name}" has no products`,
      detail: "Add deal products so the campaign banner and landing page convert.",
      href: `/admin/campaigns/${c.id}`,
    });
  }

  const order = { high: 0, medium: 1, low: 2 };
  return alerts.sort((a, b) => order[a.severity] - order[b.severity]);
}

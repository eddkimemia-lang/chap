import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { clearMaturedCommissions } from "@/modules/commissions/service";
import { createSettlementsForOrder } from "@/modules/suppliers/settlements";
import { abandonStaleCarts } from "@/modules/orders/service";

export const dynamic = "force-dynamic";

/**
 * Scheduled maintenance job. Run every 15–60 minutes (Vercel Cron, GitHub Actions, cron + curl).
 * Auth: Authorization: Bearer <CRON_SECRET>  OR  ?secret=<CRON_SECRET>
 *
 * 1. clearMaturedCommissions — moves CLEARING reseller commissions to APPROVED once the
 *    return window has elapsed after delivery.
 * 2. Creates any missing supplier settlements for delivered sub-orders.
 * 3. Abandons stale empty carts.
 */
async function run(request: Request) {
  const secret = process.env.CRON_SECRET;
  if (!secret) {
    return NextResponse.json({ ok: false, error: "CRON_SECRET is not configured" }, { status: 503 });
  }
  const auth = request.headers.get("authorization") ?? "";
  const bearer = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : null;
  const query = new URL(request.url).searchParams.get("secret");
  if (bearer !== secret && query !== secret) {
    return NextResponse.json({ ok: false, error: "Unauthorized" }, { status: 401 });
  }

  const ranAt = new Date().toISOString();
  const result: {
    ok: boolean;
    ranAt: string;
    commissions?: { cleared: number; totalCents: number };
    settlementsCreated?: number;
    staleCarts?: number;
    error?: string;
  } = { ok: true, ranAt };

  try {
    result.commissions = await clearMaturedCommissions();

    // Backfill settlements for any delivered sub-order that does not have one yet.
    const pendingSubs = await db.subOrder.findMany({
      where: { status: "DELIVERED", settlements: { none: {} } },
      select: { orderId: true },
      take: 100,
    });
    const orderIds = [...new Set(pendingSubs.map((s) => s.orderId))];
    let created = 0;
    for (const orderId of orderIds) {
      created += await createSettlementsForOrder(orderId);
    }
    result.settlementsCreated = created;

    result.staleCarts = await abandonStaleCarts();
  } catch (err) {
    console.error("[cron/commissions] error", err);
    result.ok = false;
    result.error = err instanceof Error ? err.message : "Unknown error";
    return NextResponse.json(result, { status: 500 });
  }

  return NextResponse.json(result);
}

export async function GET(request: Request) {
  return run(request);
}

export async function POST(request: Request) {
  return run(request);
}

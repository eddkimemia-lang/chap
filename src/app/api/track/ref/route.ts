import { NextResponse } from "next/server";
import { recordReferralClick } from "@/modules/resellers/service";
import { rateLimit } from "@/lib/rate-limit";

/**
 * Records a reseller referral click. Called server-to-server by the middleware
 * whenever a visitor lands on any page with ?ref=CODE (the middleware also sets
 * the 30-day attribution cookie). Never fails the visitor's page request.
 */
export async function POST(request: Request) {
  try {
    const ip = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? request.headers.get("x-real-ip") ?? "unknown";
    const limited = rateLimit(`ref-track:${ip}`, 120, 60_000);
    if (!limited.ok) return NextResponse.json({ ok: false }, { status: 429 });

    const body = (await request.json().catch(() => null)) as { code?: unknown; path?: unknown; productId?: unknown } | null;
    const code = typeof body?.code === "string" ? body.code.trim().toUpperCase() : "";
    if (!/^[A-Z0-9_-]{3,32}$/.test(code)) return NextResponse.json({ ok: false }, { status: 400 });

    const ok = await recordReferralClick(code, {
      path: typeof body?.path === "string" ? body.path.slice(0, 200) : null,
      productId: typeof body?.productId === "string" ? body.productId : null,
      ip,
      userAgent: request.headers.get("user-agent"),
    });
    return NextResponse.json({ ok });
  } catch {
    return NextResponse.json({ ok: false }, { status: 400 });
  }
}

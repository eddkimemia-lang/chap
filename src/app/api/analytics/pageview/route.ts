import { randomUUID } from "node:crypto";
import { cookies, headers } from "next/headers";
import { NextResponse } from "next/server";
import { getClientIp } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { db } from "@/lib/db";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PUBLIC_EXCLUDES = ["/api/", "/admin", "/account", "/supplier", "/reseller"];

/** Lightweight storefront page-view beacon. Always responds 204 so analytics never affects UX. */
export async function POST(req: Request) {
  try {
    const raw = await req.text();
    if (!raw || raw.length > 3000) return new NextResponse(null, { status: 204 });
    const body = JSON.parse(raw) as { path?: unknown; title?: unknown; referrer?: unknown };
    const path = typeof body.path === "string" ? body.path.split("?")[0].slice(0, 180) : "";
    const excluded = PUBLIC_EXCLUDES.some((prefix) => path.startsWith(prefix)) || path.startsWith("/checkout/pay/") || path.startsWith("/checkout/success/");
    if (!path.startsWith("/") || path.startsWith("//") || excluded) {
      return new NextResponse(null, { status: 204 });
    }

    const h = await headers();
    const limit = rateLimit(`pageview:${getClientIp(h)}`, 150, 60_000);
    if (!limit.ok) return new NextResponse(null, { status: 204 });

    const store = await cookies();
    let visitor = store.get("chap_vid")?.value ?? null;
    let setCookie = false;
    if (!visitor || !/^[a-zA-Z0-9-]{8,64}$/.test(visitor)) {
      visitor = randomUUID();
      setCookie = true;
    }

    await db.analyticsEvent
      .create({
        data: {
          type: "page_view",
          sessionKey: visitor,
          meta: {
            path,
            title: typeof body.title === "string" ? body.title.slice(0, 140) : null,
            referrer: typeof body.referrer === "string" ? body.referrer.slice(0, 300) : null,
          },
        },
      })
      .catch(() => undefined);

    const res = new NextResponse(null, { status: 204 });
    if (setCookie) {
      res.cookies.set("chap_vid", visitor, {
        path: "/",
        maxAge: 60 * 60 * 24 * 365,
        httpOnly: true,
        sameSite: "lax",
        secure: process.env.NODE_ENV === "production",
      });
    }
    return res;
  } catch {
    return new NextResponse(null, { status: 204 });
  }
}

import { NextResponse, type NextRequest } from "next/server";

const SESSION_COOKIE = "chap_session";
const REF_COOKIE = "chap_ref";
const REF_MAX_AGE = 60 * 60 * 24 * 30; // 30 days, last-touch attribution
const VISITOR_COOKIE = "chap_vid";
const VISITOR_MAX_AGE = 60 * 60 * 24 * 365; // 1 year, anonymous analytics visitor id

const PROTECTED_PREFIXES = ["/admin", "/supplier", "/reseller", "/account"];

function isProtected(pathname: string): boolean {
  return PROTECTED_PREFIXES.some((prefix) => pathname === prefix || pathname.startsWith(`${prefix}/`));
}

function applySecurityHeaders(res: NextResponse) {
  res.headers.set("X-Content-Type-Options", "nosniff");
  res.headers.set("X-Frame-Options", "SAMEORIGIN");
  res.headers.set("Referrer-Policy", "strict-origin-when-cross-origin");
  res.headers.set("Permissions-Policy", "camera=(), microphone=(), geolocation=()");
  res.headers.set("X-DNS-Prefetch-Control", "on");
  if (process.env.NODE_ENV === "production") {
    res.headers.set("Strict-Transport-Security", "max-age=63072000; includeSubDomains; preload");
  }
}

export function middleware(request: NextRequest) {
  const { pathname, search } = request.nextUrl;

  // Referral attribution: /anything?ref=CHAP-XXXX → cookie (30 days, last click wins)
  const refParam = request.nextUrl.searchParams.get("ref");
  let refToSet: string | null = null;
  if (refParam) {
    const code = refParam.trim().toUpperCase();
    if (/^[A-Z0-9_-]{3,32}$/.test(code)) refToSet = code;
  }

  // Server-side click recording (fire-and-forget). The cookie below carries attribution to checkout.
  if (refToSet && !pathname.startsWith("/api/")) {
    const trackUrl = new URL("/api/track/ref", request.url);
    const ip = request.headers.get("x-forwarded-for") ?? "";
    const ua = request.headers.get("user-agent") ?? "";
    fetch(trackUrl, {
      method: "POST",
      headers: { "content-type": "application/json", "x-forwarded-for": ip, "user-agent": ua },
      body: JSON.stringify({ code: refToSet, path: pathname }),
    }).catch(() => undefined);
  }

  // Fast-path auth gate: real session + role validation happens in layouts/pages/actions.
  if (isProtected(pathname) && !request.cookies.get(SESSION_COOKIE)?.value) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = "";
    const next = pathname + (search || "");
    if (next && next !== "/") url.searchParams.set("next", next);
    const res = NextResponse.redirect(url);
    applySecurityHeaders(res);
    return res;
  }

  const res = NextResponse.next();
  applySecurityHeaders(res);
  if (!pathname.startsWith("/api/") && !request.cookies.get(VISITOR_COOKIE)?.value) {
    res.cookies.set(VISITOR_COOKIE, crypto.randomUUID(), {
      path: "/",
      maxAge: VISITOR_MAX_AGE,
      sameSite: "lax",
      httpOnly: true,
      secure: process.env.NODE_ENV === "production",
    });
  }
  if (refToSet) {
    res.cookies.set(REF_COOKIE, refToSet, {
      path: "/",
      maxAge: REF_MAX_AGE,
      sameSite: "lax",
      httpOnly: false,
    });
  }
  return res;
}

export const config = {
  matcher: [
    "/((?!_next/static|_next/image|logo/|favicon.ico|icons/|products/|categories/|banners/|blog/|uploads/|sw.js|offline.html|manifest.webmanifest|robots.txt|sitemap.xml).*)",
  ],
};

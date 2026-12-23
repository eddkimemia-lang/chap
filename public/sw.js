/* CHAP service worker — app-shell + asset caching for faster repeat visits and an offline fallback. */
const VERSION = "chap-v3";
const STATIC_CACHE = `${VERSION}-static`;
const RUNTIME_CACHE = `${VERSION}-runtime`;
const OFFLINE_URL = "/offline.html";
const CORE_ASSETS = [OFFLINE_URL, "/fonts/InterVariable-latin.woff2", "/logo/fav.png", "/logo/chaplogo.png", "/products/placeholder.svg"];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC_CACHE)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .catch(() => undefined)
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((key) => !key.startsWith(VERSION)).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

const NEVER_CACHE = ["/api/", "/admin", "/supplier", "/reseller", "/account", "/checkout", "/cart", "/track"];
const STATIC_PREFIXES = ["/_next/static/", "/fonts/", "/logo/", "/products/", "/categories/", "/banners/", "/uploads/"];
const STATIC_EXT = /\.(?:css|js|mjs|png|jpe?g|webp|gif|svg|ico|woff2?|ttf)$/i;

function isStaticAsset(pathname) {
  return STATIC_PREFIXES.some((p) => pathname.startsWith(p)) || STATIC_EXT.test(pathname);
}

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (NEVER_CACHE.some((p) => url.pathname.startsWith(p))) return;
  // Never intercept Next.js RSC payload / data prefetches or range requests.
  if (url.searchParams.has("_rsc") || request.headers.has("range") || request.headers.get("next-router-prefetch")) return;

  // Page navigations: network first, fall back to cached page, then offline screen.
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok && response.type === "basic") {
            const copy = response.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
          }
          return response;
        })
        .catch(async () => {
          const cached = await caches.match(request);
          if (cached) return cached;
          const offline = await caches.match(OFFLINE_URL);
          return offline || new Response("You are offline. Please check your internet connection.", { status: 503, headers: { "Content-Type": "text/plain; charset=utf-8" } });
        })
    );
    return;
  }

  // Static assets: cache first with background fill.
  if (isStaticAsset(url.pathname)) {
    event.respondWith(
      caches.match(request).then((cached) => {
        if (cached) return cached;
        return fetch(request)
          .then((response) => {
            if (response && response.ok && response.type === "basic") {
              const copy = response.clone();
              caches.open(RUNTIME_CACHE).then((cache) => cache.put(request, copy)).catch(() => undefined);
            }
            return response;
          })
          .catch(() => cached || Response.error());
      })
    );
  }
});

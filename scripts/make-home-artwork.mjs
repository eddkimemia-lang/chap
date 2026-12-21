#!/usr/bin/env node
/**
 * CHAP.CO.KE — compose the homepage "ad" artwork from the real product photos.
 *
 * Inputs : public/products/real/<slug>.jpg   (downloaded from Kenyan retailers — see CREDITS.md there)
 * Outputs: public/banners/hero-*.jpg         full-bleed hero ad backgrounds (1600×860) with the products
 *                                            of each live campaign floating on the right; the left side is
 *                                            graded dark so the HTML headline/CTAs stay readable
 *          public/banners/card-*.jpg          hero side cards (reseller / CHAP Business)
 *          public/banners/strip-*.jpg         promo strip backgrounds (M-Pesa / suppliers)
 *          public/banners/deals-header.jpg    Super Deals header background
 *          public/banners/cta-newsletter.jpg  newsletter CTA background
 *          public/banners/blog-*.jpg          blog post covers (16:9, 1200×675)
 *          public/banners/manifest.json       generated file list + source products
 *
 * Requires sharp (bundled with Next.js). Run: npm run images:home
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

let sharp;
try { const mod = await import("sharp"); sharp = mod.default ?? mod; sharp.cache(false); } catch { /* handled below */ }
if (!sharp) { console.error("sharp is required to compose the homepage artwork (it ships with Next.js)."); process.exit(1); }

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PROD_DIR = path.join(ROOT, "public", "products", "real");
const OUT_DIR = path.join(ROOT, "public", "banners");

// ── helpers ──────────────────────────────────────────────────────────────────
const cache = new Map();
const hexToRgb = (h) => { const n = parseInt(h.replace("#", ""), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const dataUri = (buf) => "data:image/jpeg;base64," + buf.toString("base64");

async function loadProduct(slug) {
  if (cache.has(slug)) return cache.get(slug);
  const file = path.join(PROD_DIR, slug + ".jpg");
  if (!existsSync(file)) throw new Error(`Missing product photo public/products/real/${slug}.jpg — run "npm run images:real" first.`);
  const buf = readFileSync(file);
  const meta = await sharp(buf).metadata();
  const prod = { slug, buf, w: meta.width, h: meta.height };
  cache.set(slug, prod);
  return prod;
}

/** White rounded product tile (product contained inside), transparent corners, PNG buffer. */
async function tileCard(prod, size, pad = 16) {
  const radius = Math.round(size * 0.09);
  const box = size - pad * 2;
  const s = Math.min(box / prod.w, box / prod.h);
  const w = prod.w * s, h = prod.h * s;
  const x = (size - w) / 2, y = (size - h) / 2;
  const svg = `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
    <defs><clipPath id="c"><rect width="${size}" height="${size}" rx="${radius}" ry="${radius}"/></clipPath></defs>
    <g clip-path="url(#c)">
      <rect width="${size}" height="${size}" fill="#ffffff"/>
      <image x="${x}" y="${y}" width="${w}" height="${h}" xlink:href="${dataUri(prod.buf)}"/>
    </g>
  </svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

/** Rotate a tile PNG (transparent corners) and add a blurred drop shadow; returns buffers + dimensions. */
async function rotateWithShadow(tileBuf, rot, opacity, blur, margin = 48) {
  let buf = tileBuf;
  if (rot) buf = await sharp(tileBuf).rotate(rot, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const ext = await sharp(buf).extend({ top: margin, bottom: margin, left: margin, right: margin, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const meta = await sharp(ext).metadata();
  const shadow = await sharp({ create: { width: meta.width, height: meta.height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: opacity } } })
    .composite([{ input: ext, blend: "dest-in" }])
    .blur(blur / 2)
    .png()
    .toBuffer();
  return { buf: ext, shadow, w: meta.width, h: meta.height };
}

/**
 * Full-bleed dark gradient ad canvas with floating product tiles.
 * stops: [c0, c1, c2] gradient colours; glows: [{cx, cy, r, color, o}] radial accents;
 * tiles: [{slug, cx, cy, size, rot}] positioned by centre; leftDim: darkness of the left text zone.
 */
async function makeAd({ W, H, stops, glows = [], tiles = [], leftDim = 0.55, stripes = true, out }) {
  const glowDefs = glows.map((g, i) => `<radialGradient id="rg${i}" cx="${g.cx}" cy="${g.cy}" r="${g.r}"><stop offset="0" stop-color="${g.color}" stop-opacity="${g.o}"/><stop offset="1" stop-color="${g.color}" stop-opacity="0"/></radialGradient>`).join("");
  const glowRects = glows.map((_, i) => `<rect width="${W}" height="${H}" fill="url(#rg${i})"/>`).join("");
  const stripeDef = stripes ? `<pattern id="st" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(34)"><rect width="7" height="22" fill="#ffffff" opacity="0.035"/></pattern>` : "";
  const bgSvg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${stops[0]}"/><stop offset="0.55" stop-color="${stops[1]}"/><stop offset="1" stop-color="${stops[2]}"/></linearGradient>
      ${glowDefs}
      ${stripeDef}
      <linearGradient id="scrim" x1="0" y1="0" x2="1" y2="0">
        <stop offset="0" stop-color="#030712" stop-opacity="${leftDim}"/>
        <stop offset="0.45" stop-color="#030712" stop-opacity="${leftDim * 0.7}"/>
        <stop offset="0.68" stop-color="#030712" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#g)"/>
    ${glowRects}
    ${stripes ? `<rect width="${W}" height="${H}" fill="url(#st)"/>` : ""}
    <rect width="${W}" height="${H}" fill="url(#scrim)"/>
  </svg>`;

  const shadows = [], cards = [];
  for (const t of tiles) {
    const prod = await loadProduct(t.slug);
    const card = await tileCard(prod, t.size, t.pad ?? Math.max(12, Math.round(t.size * 0.045)));
    const r = await rotateWithShadow(card, t.rot ?? 0, t.opacity ?? 0.5, 22);
    const left = Math.round(t.cx - r.w / 2), top = Math.round(t.cy - r.h / 2);
    shadows.push({ input: r.shadow, left, top: top + Math.round(t.size * 0.045) });
    cards.push({ input: r.buf, left, top });
  }
  const buf = await sharp(Buffer.from(bgSvg)).composite([...shadows, ...cards]).jpeg({ quality: 86, chromaSubsampling: "4:4:4", mozjpeg: true }).toBuffer();
  writeFileSync(path.join(OUT_DIR, out), buf);
  return { slug: tiles.map((t) => t.slug), bytes: buf.length };
}

mkdirSync(OUT_DIR, { recursive: true });
const manifest = [];
const record = (file, info, extra = {}) => { manifest.push({ file, ...extra, products: info.slug, bytes: info.bytes }); console.log(`✓ public/banners/${file}  (${(info.bytes / 1024).toFixed(0)} KB)  [${info.slug.length} products]`); };

// ── Hero ad backgrounds (1600×860) — products of the actual campaigns ────────
record(
  "hero-super-deals.jpg",
  await makeAd({
    out: "hero-super-deals.jpg", W: 1600, H: 860, leftDim: 0.62,
    stops: ["#061033", "#0B3BB3", "#0A1E5C"],
    glows: [{ cx: "0.78", cy: "0.35", r: "0.55", color: "#4C7DFF", o: 0.55 }, { cx: "0.62", cy: "0.9", r: "0.45", color: "#FC1424", o: 0.35 }],
    tiles: [
      { slug: "samsung-galaxy-a55-5g", cx: 985, cy: 360, size: 420, rot: -4 },
      { slug: "nike-air-force-1-07-white", cx: 1320, cy: 205, size: 280, rot: 6 },
      { slug: "sony-wh-ch720n-headphones", cx: 1355, cy: 590, size: 285, rot: -5 },
      { slug: "bruhm-5-5l-air-fryer", cx: 930, cy: 705, size: 230, rot: 5 },
      { slug: "oraimo-freepods-4", cx: 1140, cy: 520, size: 190, rot: 8 },
    ],
  }),
  { kind: "hero", campaign: "super-deals-week" }
);
record(
  "hero-weekend-flash.jpg",
  await makeAd({
    out: "hero-weekend-flash.jpg", W: 1600, H: 860, leftDim: 0.6,
    stops: ["#2A0410", "#B90A17", "#5A0A1C"],
    glows: [{ cx: "0.78", cy: "0.3", r: "0.55", color: "#FF5A65", o: 0.6 }, { cx: "0.6", cy: "0.95", r: "0.5", color: "#FFB200", o: 0.45 }],
    tiles: [
      { slug: "lg-55ur7800-4k-smart-tv", cx: 990, cy: 340, size: 420, rot: -3 },
      { slug: "puma-rs-x-efekt", cx: 1330, cy: 200, size: 280, rot: 5 },
      { slug: "ramtons-1-7l-electric-kettle", cx: 1350, cy: 590, size: 280, rot: -5 },
      { slug: "anker-powercore-10000", cx: 930, cy: 700, size: 230, rot: 4 },
      { slug: "anker-soundcore-life-q30", cx: 1150, cy: 520, size: 185, rot: -8 },
    ],
  }),
  { kind: "hero", campaign: "weekend-flash-sale" }
);
record(
  "hero-payday.jpg",
  await makeAd({
    out: "hero-payday.jpg", W: 1600, H: 860, leftDim: 0.6,
    stops: ["#140A2E", "#5B21B6", "#2A0B4A"],
    glows: [{ cx: "0.78", cy: "0.3", r: "0.55", color: "#C084FC", o: 0.55 }, { cx: "0.6", cy: "0.95", r: "0.5", color: "#FFB200", o: 0.4 }],
    tiles: [
      { slug: "apple-macbook-air-m2-13", cx: 990, cy: 350, size: 420, rot: -3 },
      { slug: "xiaomi-redmi-note-14", cx: 1330, cy: 200, size: 275, rot: 5 },
      { slug: "adidas-ultraboost-light", cx: 1345, cy: 585, size: 285, rot: -5 },
      { slug: "samsung-galaxy-tab-a9-plus", cx: 935, cy: 700, size: 230, rot: 5 },
      { slug: "casio-vintage-digital-watch", cx: 1140, cy: 520, size: 180, rot: -8 },
    ],
  }),
  { kind: "hero", campaign: "payday-deals" }
);
record(
  "hero-new-arrivals.jpg",
  await makeAd({
    out: "hero-new-arrivals.jpg", W: 1600, H: 860, leftDim: 0.6,
    stops: ["#031B1A", "#0F766E", "#062B3F"],
    glows: [{ cx: "0.78", cy: "0.3", r: "0.55", color: "#5EEAD4", o: 0.5 }, { cx: "0.6", cy: "0.95", r: "0.5", color: "#38BDF8", o: 0.4 }],
    tiles: [
      { slug: "tecno-camon-30", cx: 985, cy: 350, size: 420, rot: -4 },
      { slug: "xbox-series-s-512gb", cx: 1325, cy: 200, size: 275, rot: 6 },
      { slug: "new-balance-574-grey", cx: 1345, cy: 590, size: 285, rot: -5 },
      { slug: "mika-2l-blender", cx: 930, cy: 700, size: 220, rot: 5 },
      { slug: "lotus-tpe-yoga-mat-6mm", cx: 1140, cy: 520, size: 190, rot: 8 },
    ],
  }),
  { kind: "hero", campaign: "new-arrivals (static slide)" }
);

// ── Hero side cards (900×480) ────────────────────────────────────────────────
record(
  "card-reseller.jpg",
  await makeAd({
    out: "card-reseller.jpg", W: 900, H: 480, leftDim: 0.58,
    stops: ["#2B0A3D", "#7C1D6F", "#2A0B4A"],
    glows: [{ cx: "0.8", cy: "0.3", r: "0.6", color: "#F0ABFC", o: 0.5 }],
    tiles: [
      { slug: "nike-air-force-1-07-white", cx: 708, cy: 232, size: 180, rot: -6 },
      { slug: "oraimo-freepods-4", cx: 830, cy: 122, size: 120, rot: 8 },
      { slug: "casio-vintage-digital-watch", cx: 835, cy: 340, size: 118, rot: -6 },
      { slug: "jbl-go-4-speaker", cx: 640, cy: 393, size: 105, rot: 6 },
    ],
  }),
  { kind: "card", use: "hero side card → /resellers" }
);
record(
  "card-business.jpg",
  await makeAd({
    out: "card-business.jpg", W: 900, H: 480, leftDim: 0.58,
    stops: ["#06121F", "#0B3B5A", "#0A2540"],
    glows: [{ cx: "0.8", cy: "0.25", r: "0.6", color: "#38BDF8", o: 0.45 }],
    tiles: [
      { slug: "hp-pavilion-15-i5-12th-gen", cx: 708, cy: 228, size: 185, rot: -5 },
      { slug: "canon-pixma-g3430-printer", cx: 830, cy: 122, size: 118, rot: 6 },
      { slug: "ergopro-mesh-office-chair", cx: 836, cy: 340, size: 120, rot: -5 },
      { slug: "logitech-mk270-wireless-combo", cx: 636, cy: 392, size: 110, rot: 5 },
    ],
  }),
  { kind: "card", use: "hero side card → /b2b" }
);

record(
  "card-supplier.jpg",
  await makeAd({
    out: "card-supplier.jpg", W: 900, H: 360, leftDim: 0.6,
    stops: ["#1E1B4B", "#4338CA", "#0F172A"],
    glows: [{ cx: "0.82", cy: "0.3", r: "0.6", color: "#FFB200", o: 0.4 }, { cx: "0.6", cy: "0.95", r: "0.5", color: "#F0ABFC", o: 0.3 }],
    tiles: [
      { slug: "hp-pavilion-15-i5-12th-gen", cx: 702, cy: 176, size: 165, rot: -5 },
      { slug: "nike-heritage-2-0-backpack", cx: 828, cy: 104, size: 112, rot: 6 },
      { slug: "oxford-a4-notebooks-3-pack", cx: 826, cy: 256, size: 110, rot: -6 },
    ],
  }),
  { kind: "card", use: "partner CTA card → /suppliers" }
);

// ── Promo strips (1600×420) ──────────────────────────────────────────────────
record(
  "strip-mpesa.jpg",
  await makeAd({
    out: "strip-mpesa.jpg", W: 1600, H: 420, leftDim: 0.6,
    stops: ["#031F18", "#0B8F5A", "#04563C"],
    glows: [{ cx: "0.85", cy: "0.3", r: "0.55", color: "#34D399", o: 0.55 }, { cx: "0.62", cy: "0.95", r: "0.4", color: "#A7F3D0", o: 0.3 }],
    tiles: [
      { slug: "samsung-galaxy-a55-5g", cx: 1290, cy: 210, size: 270, rot: -5 },
      { slug: "oraimo-20w-fast-charger", cx: 1490, cy: 150, size: 170, rot: 6 },
      { slug: "anker-powercore-10000", cx: 1500, cy: 300, size: 165, rot: -6 },
      { slug: "oraimo-freepods-4", cx: 1140, cy: 320, size: 130, rot: 8 },
    ],
  }),
  { kind: "strip", use: "Pay with M-Pesa" }
);
record(
  "strip-suppliers.jpg",
  await makeAd({
    out: "strip-suppliers.jpg", W: 1600, H: 420, leftDim: 0.6,
    stops: ["#03102E", "#0B3BB3", "#081B4A"],
    glows: [{ cx: "0.85", cy: "0.3", r: "0.55", color: "#60A5FA", o: 0.55 }, { cx: "0.62", cy: "0.95", r: "0.4", color: "#FC1424", o: 0.3 }],
    tiles: [
      { slug: "canon-pixma-g3430-printer", cx: 1290, cy: 210, size: 270, rot: -4 },
      { slug: "hp-pavilion-15-i5-12th-gen", cx: 1490, cy: 150, size: 175, rot: 5 },
      { slug: "ergopro-mesh-office-chair", cx: 1500, cy: 300, size: 165, rot: -6 },
      { slug: "nike-heritage-2-0-backpack", cx: 1140, cy: 320, size: 130, rot: 8 },
    ],
  }),
  { kind: "strip", use: "Sell with CHAP (suppliers)" }
);

// ── Super Deals header (1600×420) ────────────────────────────────────────────
record(
  "deals-header.jpg",
  await makeAd({
    out: "deals-header.jpg", W: 1600, H: 420, leftDim: 0.62,
    stops: ["#060B22", "#0B2D8F", "#10143A"],
    glows: [{ cx: "0.85", cy: "0.3", r: "0.5", color: "#FC1424", o: 0.5 }, { cx: "0.62", cy: "0.95", r: "0.4", color: "#FFB200", o: 0.35 }],
    tiles: [
      { slug: "samsung-galaxy-a55-5g", cx: 1260, cy: 210, size: 290, rot: -5 },
      { slug: "nike-air-force-1-07-white", cx: 1485, cy: 130, size: 180, rot: 6 },
      { slug: "bruhm-5-5l-air-fryer", cx: 1490, cy: 305, size: 175, rot: -5 },
      { slug: "oraimo-freepods-4", cx: 1135, cy: 320, size: 135, rot: 8 },
    ],
  }),
  { kind: "deals-header", use: "CHAP Super Deals section header" }
);

// ── Catalogue page header (1600×420) — breadcrumb + title band on /products ──
record(
  "page-products.jpg",
  await makeAd({
    out: "page-products.jpg", W: 1600, H: 420, leftDim: 0.62,
    stops: ["#060B22", "#1E3A8A", "#0B1230"],
    glows: [{ cx: "0.85", cy: "0.3", r: "0.5", color: "#38BDF8", o: 0.5 }, { cx: "0.62", cy: "0.95", r: "0.4", color: "#FC1424", o: 0.3 }],
    tiles: [
      { slug: "samsung-galaxy-a55-5g", cx: 1260, cy: 210, size: 290, rot: -5 },
      { slug: "nike-air-force-1-07-white", cx: 1485, cy: 130, size: 180, rot: 6 },
      { slug: "sony-wh-ch720n-headphones", cx: 1490, cy: 305, size: 175, rot: -5 },
      { slug: "bruhm-5-5l-air-fryer", cx: 1135, cy: 320, size: 135, rot: 8 },
    ],
  }),
  { kind: "page-header", use: "Products listing breadcrumb + title band → /products" }
);

// ── Newsletter CTA (1400×620) ────────────────────────────────────────────────
record(
  "cta-newsletter.jpg",
  await makeAd({
    out: "cta-newsletter.jpg", W: 1400, H: 620, leftDim: 0.62,
    stops: ["#041233", "#0037AC", "#0B1E5C"],
    glows: [{ cx: "0.82", cy: "0.3", r: "0.55", color: "#4C7DFF", o: 0.55 }, { cx: "0.6", cy: "0.95", r: "0.45", color: "#FC1424", o: 0.32 }],
    tiles: [
      { slug: "sony-wh-ch720n-headphones", cx: 1195, cy: 300, size: 300, rot: -4 },
      { slug: "casio-vintage-digital-watch", cx: 1318, cy: 132, size: 158, rot: 6 },
      { slug: "jbl-go-4-speaker", cx: 1322, cy: 472, size: 158, rot: -5 },
      { slug: "anker-powercore-10000", cx: 1052, cy: 500, size: 130, rot: 5 },
    ],
  }),
  { kind: "cta", use: "Newsletter sign-up card" }
);

// ── Other storefront page heroes (1600×420) & auth panel (900×1200) ─────────
record(
  "page-blog.jpg",
  await makeAd({
    out: "page-blog.jpg", W: 1600, H: 420, leftDim: 0.62,
    stops: ["#160B33", "#5B21B6", "#1E1B4B"],
    glows: [{ cx: "0.85", cy: "0.3", r: "0.5", color: "#F0ABFC", o: 0.5 }, { cx: "0.62", cy: "0.95", r: "0.4", color: "#FFB200", o: 0.3 }],
    tiles: [
      { slug: "hp-pavilion-15-i5-12th-gen", cx: 1260, cy: 210, size: 290, rot: -5 },
      { slug: "sony-wh-ch720n-headphones", cx: 1465, cy: 130, size: 185, rot: 6 },
      { slug: "infinix-hot-50-pro", cx: 1470, cy: 302, size: 180, rot: -5 },
      { slug: "casio-vintage-digital-watch", cx: 1128, cy: 322, size: 128, rot: 8 },
    ],
  }),
  { kind: "page-header", use: "Blog listing hero → /blog" }
);
record(
  "page-faq.jpg",
  await makeAd({
    out: "page-faq.jpg", W: 1600, H: 420, leftDim: 0.62,
    stops: ["#031B1A", "#0F766E", "#062B3F"],
    glows: [{ cx: "0.85", cy: "0.3", r: "0.5", color: "#5EEAD4", o: 0.5 }, { cx: "0.62", cy: "0.95", r: "0.4", color: "#38BDF8", o: 0.38 }],
    tiles: [
      { slug: "sony-wh-ch720n-headphones", cx: 1260, cy: 210, size: 290, rot: -5 },
      { slug: "oraimo-freepods-4", cx: 1465, cy: 130, size: 185, rot: 6 },
      { slug: "oraimo-20w-fast-charger", cx: 1470, cy: 302, size: 180, rot: -5 },
      { slug: "anker-powercore-10000", cx: 1128, cy: 322, size: 128, rot: 8 },
    ],
  }),
  { kind: "page-header", use: "FAQ / help centre hero → /faq" }
);
record(
  "page-resellers.jpg",
  await makeAd({
    out: "page-resellers.jpg", W: 1600, H: 420, leftDim: 0.62,
    stops: ["#2B0A3D", "#A21CAF", "#7C2D12"],
    glows: [{ cx: "0.85", cy: "0.3", r: "0.5", color: "#F0ABFC", o: 0.5 }, { cx: "0.62", cy: "0.95", r: "0.4", color: "#FFB200", o: 0.35 }],
    tiles: [
      { slug: "nike-air-force-1-07-white", cx: 1260, cy: 210, size: 290, rot: -5 },
      { slug: "jbl-go-4-speaker", cx: 1465, cy: 130, size: 185, rot: 6 },
      { slug: "casio-vintage-digital-watch", cx: 1470, cy: 302, size: 180, rot: -5 },
      { slug: "oraimo-freepods-4", cx: 1128, cy: 322, size: 128, rot: 8 },
    ],
  }),
  { kind: "page-header", use: "Reseller programme hero → /resellers" }
);
record(
  "page-suppliers.jpg",
  await makeAd({
    out: "page-suppliers.jpg", W: 1600, H: 420, leftDim: 0.62,
    stops: ["#03102E", "#1E40AF", "#081B4A"],
    glows: [{ cx: "0.85", cy: "0.3", r: "0.5", color: "#60A5FA", o: 0.5 }, { cx: "0.62", cy: "0.95", r: "0.4", color: "#34D399", o: 0.32 }],
    tiles: [
      { slug: "canon-pixma-g3430-printer", cx: 1260, cy: 210, size: 290, rot: -5 },
      { slug: "hp-pavilion-15-i5-12th-gen", cx: 1465, cy: 130, size: 185, rot: 6 },
      { slug: "ergopro-mesh-office-chair", cx: 1470, cy: 302, size: 180, rot: -5 },
      { slug: "nike-heritage-2-0-backpack", cx: 1128, cy: 322, size: 128, rot: 8 },
    ],
  }),
  { kind: "page-header", use: "Suppliers programme hero → /suppliers" }
);
record(
  "page-b2b.jpg",
  await makeAd({
    out: "page-b2b.jpg", W: 1600, H: 420, leftDim: 0.62,
    stops: ["#06121F", "#0F4C5C", "#0A1B2E"],
    glows: [{ cx: "0.85", cy: "0.3", r: "0.5", color: "#38BDF8", o: 0.5 }, { cx: "0.62", cy: "0.95", r: "0.4", color: "#FBBF24", o: 0.3 }],
    tiles: [
      { slug: "hp-pavilion-15-i5-12th-gen", cx: 1260, cy: 210, size: 290, rot: -5 },
      { slug: "hp-24f-238-inch-monitor", cx: 1465, cy: 130, size: 185, rot: 6 },
      { slug: "canon-pixma-g3430-printer", cx: 1470, cy: 302, size: 180, rot: -5 },
      { slug: "ergopro-mesh-office-chair", cx: 1128, cy: 322, size: 128, rot: 8 },
    ],
  }),
  { kind: "page-header", use: "CHAP Business / B2B hero → /b2b" }
);
record(
  "page-content.jpg",
  await makeAd({
    out: "page-content.jpg", W: 1600, H: 420, leftDim: 0.62,
    stops: ["#060B22", "#0B3BB3", "#0A1E5C"],
    glows: [{ cx: "0.85", cy: "0.3", r: "0.5", color: "#4C7DFF", o: 0.55 }, { cx: "0.62", cy: "0.95", r: "0.4", color: "#FC1424", o: 0.3 }],
    tiles: [
      { slug: "samsung-galaxy-a55-5g", cx: 1260, cy: 210, size: 290, rot: -5 },
      { slug: "nike-air-force-1-07-white", cx: 1465, cy: 130, size: 185, rot: 6 },
      { slug: "lg-190l-double-door-fridge", cx: 1470, cy: 302, size: 180, rot: -5 },
      { slug: "jbl-go-4-speaker", cx: 1128, cy: 322, size: 128, rot: 8 },
    ],
  }),
  { kind: "page-header", use: "Info pages (about, shipping, returns, privacy, terms) header" }
);
record(
  "auth-panel.jpg",
  await makeAd({
    out: "auth-panel.jpg", W: 900, H: 1200, leftDim: 0.2,
    stops: ["#061033", "#0B3BB3", "#0A1E5C"],
    glows: [{ cx: "0.75", cy: "0.55", r: "0.55", color: "#4C7DFF", o: 0.55 }, { cx: "0.6", cy: "0.95", r: "0.45", color: "#FC1424", o: 0.32 }],
    tiles: [
      { slug: "samsung-galaxy-a55-5g", cx: 560, cy: 690, size: 330, rot: -5 },
      { slug: "jbl-go-4-speaker", cx: 755, cy: 420, size: 165, rot: 8 },
      { slug: "casio-vintage-digital-watch", cx: 765, cy: 920, size: 155, rot: -6 },
      { slug: "oraimo-freepods-4", cx: 215, cy: 1030, size: 150, rot: 6 },
    ],
  }),
  { kind: "auth-panel", use: "Login / register side panel" }
);

// ── Blog covers (1200×675, 16:9) ─────────────────────────────────────────────
record(
  "blog-laptops.jpg",
  await makeAd({
    out: "blog-laptops.jpg", W: 1200, H: 675, leftDim: 0.25, stripes: false,
    stops: ["#06201F", "#0F766E", "#0B1B33"],
    glows: [{ cx: "0.75", cy: "0.3", r: "0.6", color: "#2DD4BF", o: 0.5 }, { cx: "0.2", cy: "0.95", r: "0.5", color: "#38BDF8", o: 0.35 }],
    tiles: [
      { slug: "hp-pavilion-15-i5-12th-gen", cx: 370, cy: 350, size: 360, rot: -4 },
      { slug: "apple-macbook-air-m2-13", cx: 760, cy: 310, size: 320, rot: 4 },
      { slug: "lenovo-ideapad-slim-3-ryzen-5", cx: 1010, cy: 455, size: 250, rot: -6 },
    ],
  }),
  { kind: "blog", slug: "best-laptops-under-70000-in-kenya" }
);
record(
  "blog-mpesa.jpg",
  await makeAd({
    out: "blog-mpesa.jpg", W: 1200, H: 675, leftDim: 0.25, stripes: false,
    stops: ["#031F18", "#0B8F5A", "#052E2B"],
    glows: [{ cx: "0.75", cy: "0.3", r: "0.6", color: "#34D399", o: 0.55 }, { cx: "0.2", cy: "0.95", r: "0.5", color: "#A7F3D0", o: 0.3 }],
    tiles: [
      { slug: "samsung-galaxy-a55-5g", cx: 380, cy: 345, size: 360, rot: -4 },
      { slug: "oraimo-20w-fast-charger", cx: 780, cy: 300, size: 300, rot: 5 },
      { slug: "anker-powercore-10000", cx: 1015, cy: 450, size: 250, rot: -6 },
    ],
  }),
  { kind: "blog", slug: "how-to-pay-with-mpesa-on-chap" }
);
record(
  "blog-phones.jpg",
  await makeAd({
    out: "blog-phones.jpg", W: 1200, H: 675, leftDim: 0.25, stripes: false,
    stops: ["#0A0F33", "#1D4ED8", "#312E81"],
    glows: [{ cx: "0.75", cy: "0.3", r: "0.6", color: "#60A5FA", o: 0.55 }, { cx: "0.2", cy: "0.95", r: "0.5", color: "#C4B5FD", o: 0.35 }],
    tiles: [
      { slug: "infinix-hot-50-pro", cx: 370, cy: 345, size: 350, rot: -4 },
      { slug: "tecno-camon-30", cx: 770, cy: 310, size: 320, rot: 4 },
      { slug: "xiaomi-redmi-note-14", cx: 1020, cy: 450, size: 255, rot: -5 },
    ],
  }),
  { kind: "blog", slug: "smartphone-buying-guide-kenya-under-30000" }
);
record(
  "blog-reseller.jpg",
  await makeAd({
    out: "blog-reseller.jpg", W: 1200, H: 675, leftDim: 0.25, stripes: false,
    stops: ["#2B0A3D", "#A21CAF", "#7C2D12"],
    glows: [{ cx: "0.75", cy: "0.3", r: "0.6", color: "#F0ABFC", o: 0.5 }, { cx: "0.2", cy: "0.95", r: "0.5", color: "#FFB200", o: 0.35 }],
    tiles: [
      { slug: "nike-air-force-1-07-white", cx: 380, cy: 345, size: 350, rot: -5 },
      { slug: "jbl-go-4-speaker", cx: 785, cy: 300, size: 300, rot: 5 },
      { slug: "casio-vintage-digital-watch", cx: 1015, cy: 450, size: 250, rot: -6 },
    ],
  }),
  { kind: "blog", slug: "how-reseller-programme-works" }
);
record(
  "blog-home-office.jpg",
  await makeAd({
    out: "blog-home-office.jpg", W: 1200, H: 675, leftDim: 0.25, stripes: false,
    stops: ["#0B1220", "#334155", "#0F2A4A"],
    glows: [{ cx: "0.75", cy: "0.3", r: "0.6", color: "#FBBF24", o: 0.4 }, { cx: "0.2", cy: "0.95", r: "0.5", color: "#38BDF8", o: 0.35 }],
    tiles: [
      { slug: "hp-24f-238-inch-monitor", cx: 400, cy: 330, size: 370, rot: -3 },
      { slug: "ergopro-mesh-office-chair", cx: 800, cy: 320, size: 300, rot: 4 },
      { slug: "logitech-mk270-wireless-combo", cx: 1020, cy: 450, size: 255, rot: -5 },
    ],
  }),
  { kind: "blog", slug: "draft-home-office-setup-guide" }
);

writeFileSync(
  path.join(OUT_DIR, "manifest.json"),
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      count: manifest.length,
      note: "Homepage ad artwork composed from the real product photos in public/products/real (retailer sources: public/products/real/CREDITS.md).",
      files: manifest,
    },
    null,
    2
  ) + "\n"
);
console.log(`\nWrote ${manifest.length} homepage artwork files to public/banners.`);

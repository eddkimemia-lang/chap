#!/usr/bin/env node
/**
 * CHAP.CO.KE — compose real category tile images from the real product photos.
 *
 * Inputs : public/products/real/<slug>.jpg   (downloaded from Kenyan retailers by fetch-real-product-images.mjs)
 * Outputs: public/categories/real/<slug>.jpg          (category tile, 12 top-level + 30 subcategories)
 *          public/categories/real/banners/<slug>.jpg  (1600×420 photo header for the category page: breadcrumb + title band)
 *          public/categories/real/manifest.json
 *
 * Style ("floating studio"):
 *   - top-level categories: 1000×1000 (1:1, matches the square category tiles) soft gradient in the
 *     category palette with one large hero product and two supporting products floating in the frame —
 *     no frames or insets, so the products fill the tile and read big and sharp at thumbnail size.
 *   - subcategories: 600×600 (1:1) single relevant product on a soft tinted studio backdrop.
 *   - product photos with a white background are blended with `multiply` so they sit directly on the
 *     tinted backdrop; lifestyle photos keep a clean white rounded card.
 *
 * Usage:
 *   node scripts/make-real-category-images.mjs
 *   node scripts/make-real-category-images.mjs --only phones-tablets,gaming-entertainment
 *
 * Requires sharp (bundled with Next.js).
 */
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

let sharp;
try { const mod = await import("sharp"); sharp = mod.default ?? mod; sharp.cache(false); } catch { /* handled below */ }
if (!sharp) { console.error("sharp is required to compose category images (it ships with Next.js)."); process.exit(1); }

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const PROD_DIR = path.join(ROOT, "public", "products", "real");
const OUT_DIR = path.join(ROOT, "public", "categories", "real");
const onlyArg = process.argv.indexOf("--only");
const ONLY = onlyArg >= 0 ? (process.argv[onlyArg + 1] || "").split(",").map((s) => s.trim()).filter(Boolean) : [];

// Photos that must sit in a white card even if their border looks light (lifestyle / studio shots with non-white backdrops).
const FORCE_CARD = new Set([
  "highland-4-person-dome-tent",
  "nivea-men-deep-clean-face-wash",
  "new-balance-574-grey",
  "levis-classic-denim-jacket",
  "zara-floral-maxi-dress",
  "converse-chuck-70-low",
  "vans-old-skool-classic",
  "sunshine-7-piece-cookware-set",
  "tenda-2mp-wifi-security-camera",
  "ramtons-6kg-twin-tub-washer",
  "samsung-galaxy-tab-a9-plus",
  "logitech-mk270-wireless-combo",
]);

// palette = [primary, dark], accent from prisma/seed-data.ts CATEGORY_TREE
const CATS = [
  { slug: "phones-tablets", name: "Phones & Tablets", palette: ["#1D4ED8", "#1E1B4B"], accent: "#60A5FA", products: ["samsung-galaxy-a55-5g", "xiaomi-redmi-note-14", "samsung-galaxy-tab-a9-plus"] },
  { slug: "laptops-computers", name: "Laptops & Computers", palette: ["#0F766E", "#0F172A"], accent: "#2DD4BF", products: ["apple-macbook-air-m2-13", "hp-pavilion-15-i5-12th-gen", "hp-24f-238-inch-monitor"] },
  { slug: "electronics", name: "TVs & Electronics", palette: ["#6D28D9", "#1E1B4B"], accent: "#C4B5FD", products: ["lg-55ur7800-4k-smart-tv", "hisense-43a6k-4k-smart-tv", "sony-wh-ch720n-headphones"] },
  { slug: "home-appliances", name: "Home Appliances", palette: ["#0369A1", "#0C4A6E"], accent: "#7DD3FC", products: ["lg-190l-double-door-fridge", "ramtons-6kg-twin-tub-washer", "bruhm-5-5l-air-fryer"] },
  { slug: "kitchen-dining", name: "Kitchen & Dining", palette: ["#B45309", "#7C2D12"], accent: "#FCD34D", products: ["sunshine-7-piece-cookware-set", "ramtons-1-7l-electric-kettle", "mika-2l-blender"] },
  { slug: "sneakers-footwear", name: "Sneakers & Footwear", palette: ["#BE123C", "#4C0519"], accent: "#FDA4AF", products: ["nike-air-force-1-07-white", "adidas-ultraboost-light", "new-balance-574-grey"] },
  { slug: "fashion-accessories", name: "Fashion & Accessories", palette: ["#A21CAF", "#4A044E"], accent: "#F0ABFC", products: ["levis-classic-denim-jacket", "casio-vintage-digital-watch", "nike-heritage-2-0-backpack"] },
  { slug: "smart-home-security", name: "Smart Home & Security", palette: ["#115E59", "#042F2E"], accent: "#5EEAD4", products: ["eufy-2k-video-doorbell", "tenda-2mp-wifi-security-camera", "tuya-16a-smart-plug"] },
  { slug: "office-productivity", name: "Office & Productivity", palette: ["#334155", "#0F172A"], accent: "#FBBF24", products: ["ergopro-mesh-office-chair", "canon-pixma-g3430-printer", "oxford-a4-notebooks-3-pack"] },
  { slug: "gaming-entertainment", name: "Gaming & Entertainment", palette: ["#4338CA", "#111827"], accent: "#A5B4FC", products: ["ps5-slim-digital-1tb", "dualsense-wireless-controller", "xbox-series-s-512gb"] },
  { slug: "beauty-care", name: "Beauty & Personal Care", palette: ["#DB2777", "#500724"], accent: "#FBCFE8", products: ["cerave-moisturising-lotion-473ml", "nivea-men-deep-clean-face-wash", "remington-ceramic-hair-straightener"] },
  { slug: "sports-outdoor", name: "Sports & Outdoor", palette: ["#15803D", "#052E16"], accent: "#86EFAC", products: ["highland-4-person-dome-tent", "adjustable-dumbbell-set-20kg", "lotus-tpe-yoga-mat-6mm"] },

  // ── subcategories (single product photo) ──
  { slug: "smartphones", name: "Smartphones", parent: "phones-tablets", palette: ["#1D4ED8", "#1E1B4B"], accent: "#60A5FA", products: ["samsung-galaxy-a55-5g"] },
  { slug: "tablets", name: "Tablets", parent: "phones-tablets", palette: ["#1D4ED8", "#1E1B4B"], accent: "#60A5FA", products: ["samsung-galaxy-tab-a9-plus"] },
  { slug: "phone-accessories", name: "Phone Accessories", parent: "phones-tablets", palette: ["#1D4ED8", "#1E1B4B"], accent: "#60A5FA", products: ["anker-powercore-10000"] },
  { slug: "laptops", name: "Laptops", parent: "laptops-computers", palette: ["#0F766E", "#0F172A"], accent: "#2DD4BF", products: ["hp-pavilion-15-i5-12th-gen"] },
  { slug: "desktops-monitors", name: "Desktops & Monitors", parent: "laptops-computers", palette: ["#0F766E", "#0F172A"], accent: "#2DD4BF", products: ["hp-24f-238-inch-monitor"] },
  { slug: "printers", name: "Printers & Scanners", parent: "laptops-computers", palette: ["#0F766E", "#0F172A"], accent: "#2DD4BF", products: ["canon-pixma-g3430-printer"] },
  { slug: "computer-accessories", name: "Computer Accessories", parent: "laptops-computers", palette: ["#0F766E", "#0F172A"], accent: "#2DD4BF", products: ["logitech-mk270-wireless-combo"] },
  { slug: "tvs", name: "TVs", parent: "electronics", palette: ["#6D28D9", "#1E1B4B"], accent: "#C4B5FD", products: ["hisense-43a6k-4k-smart-tv"] },
  { slug: "audio", name: "Audio & Headphones", parent: "electronics", palette: ["#6D28D9", "#1E1B4B"], accent: "#C4B5FD", products: ["sony-wh-ch720n-headphones"] },
  { slug: "fridges", name: "Fridges & Freezers", parent: "home-appliances", palette: ["#0369A1", "#0C4A6E"], accent: "#7DD3FC", products: ["lg-190l-double-door-fridge"] },
  { slug: "washing-machines", name: "Washing Machines", parent: "home-appliances", palette: ["#0369A1", "#0C4A6E"], accent: "#7DD3FC", products: ["ramtons-6kg-twin-tub-washer"] },
  { slug: "small-appliances", name: "Small Appliances", parent: "home-appliances", palette: ["#0369A1", "#0C4A6E"], accent: "#7DD3FC", products: ["bruhm-5-5l-air-fryer"] },
  { slug: "cookware", name: "Cookware", parent: "kitchen-dining", palette: ["#B45309", "#7C2D12"], accent: "#FCD34D", products: ["sunshine-7-piece-cookware-set"] },
  { slug: "kettles-blenders", name: "Kettles & Blenders", parent: "kitchen-dining", palette: ["#B45309", "#7C2D12"], accent: "#FCD34D", products: ["mika-2l-blender"] },
  { slug: "mens-sneakers", name: "Men's Sneakers", parent: "sneakers-footwear", palette: ["#BE123C", "#4C0519"], accent: "#FDA4AF", products: ["air-jordan-1-mid-mens"] },
  { slug: "womens-sneakers", name: "Women's Sneakers", parent: "sneakers-footwear", palette: ["#BE123C", "#4C0519"], accent: "#FDA4AF", products: ["new-balance-574-grey"] },
  { slug: "bags-backpacks", name: "Bags & Backpacks", parent: "fashion-accessories", palette: ["#A21CAF", "#4A044E"], accent: "#F0ABFC", products: ["nike-heritage-2-0-backpack"] },
  { slug: "watches-jewellery", name: "Watches & Jewellery", parent: "fashion-accessories", palette: ["#A21CAF", "#4A044E"], accent: "#F0ABFC", products: ["casio-vintage-digital-watch"] },
  { slug: "mens-fashion", name: "Men's Fashion", parent: "fashion-accessories", palette: ["#A21CAF", "#4A044E"], accent: "#F0ABFC", products: ["levis-classic-denim-jacket"] },
  { slug: "womens-fashion", name: "Women's Fashion", parent: "fashion-accessories", palette: ["#A21CAF", "#4A044E"], accent: "#F0ABFC", products: ["zara-floral-maxi-dress"] },
  { slug: "smart-lighting", name: "Smart Lighting & Plugs", parent: "smart-home-security", palette: ["#115E59", "#042F2E"], accent: "#5EEAD4", products: ["tuya-16a-smart-plug"] },
  { slug: "security-cameras", name: "Security Cameras", parent: "smart-home-security", palette: ["#115E59", "#042F2E"], accent: "#5EEAD4", products: ["tenda-2mp-wifi-security-camera"] },
  { slug: "office-chairs", name: "Office Chairs", parent: "office-productivity", palette: ["#334155", "#0F172A"], accent: "#FBBF24", products: ["ergopro-mesh-office-chair"] },
  { slug: "stationery", name: "Stationery & Supplies", parent: "office-productivity", palette: ["#334155", "#0F172A"], accent: "#FBBF24", products: ["oxford-a4-notebooks-3-pack"] },
  { slug: "consoles", name: "Consoles", parent: "gaming-entertainment", palette: ["#4338CA", "#111827"], accent: "#A5B4FC", products: ["ps5-slim-digital-1tb"] },
  { slug: "gaming-accessories", name: "Gaming Accessories", parent: "gaming-entertainment", palette: ["#4338CA", "#111827"], accent: "#A5B4FC", products: ["dualsense-wireless-controller"] },
  { slug: "skincare-grooming", name: "Skincare & Grooming", parent: "beauty-care", palette: ["#DB2777", "#500724"], accent: "#FBCFE8", products: ["cerave-moisturising-lotion-473ml"] },
  { slug: "hair-styling", name: "Hair & Styling", parent: "beauty-care", palette: ["#DB2777", "#500724"], accent: "#FBCFE8", products: ["remington-ceramic-hair-straightener"] },
  { slug: "fitness-equipment", name: "Fitness Equipment", parent: "sports-outdoor", palette: ["#15803D", "#052E16"], accent: "#86EFAC", products: ["adjustable-dumbbell-set-20kg"] },
  { slug: "outdoor-camping", name: "Outdoor & Camping", parent: "sports-outdoor", palette: ["#15803D", "#052E16"], accent: "#86EFAC", products: ["highland-4-person-dome-tent"] },
];

// ── helpers ──────────────────────────────────────────────────────────────────
const hexToRgb = (h) => { const n = parseInt(h.replace("#", ""), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const rgbToHex = (r) => "#" + r.map((v) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, "0")).join("");
const mix = (a, b, t) => { const A = hexToRgb(a), B = hexToRgb(b); return rgbToHex(A.map((v, i) => v + (B[i] - v) * t)); };
const dataUri = (buf) => "data:image/jpeg;base64," + buf.toString("base64");

const prodCache = new Map();
async function loadProduct(slug) {
  if (prodCache.has(slug)) return prodCache.get(slug);
  const file = path.join(PROD_DIR, slug + ".jpg");
  if (!existsSync(file)) throw new Error(`Missing product photo public/products/real/${slug}.jpg — run "npm run images:real" first.`);
  const buf = readFileSync(file);
  const meta = await sharp(buf).metadata();
  // white-background detection: share of near-white pixels on the image border
  const { data, info } = await sharp(buf).resize(40, 40, { fit: "fill" }).raw().toBuffer({ resolveWithObject: true });
  let light = 0, total = 0;
  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      if (x > 1 && x < info.width - 2 && y > 1 && y < info.height - 2) continue;
      const i = (y * info.width + x) * info.channels;
      const r = data[i], g = data[i + 1], b = data[i + 2];
      total++;
      if (Math.min(r, g, b) >= 236 && Math.max(r, g, b) - Math.min(r, g, b) < 22) light++;
    }
  }
  const whiteBg = light / total > 0.9 && !FORCE_CARD.has(slug);
  const prod = { slug, buf, w: meta.width, h: meta.height, whiteBg };
  prodCache.set(slug, prod);
  return prod;
}

/** Compose a "floating studio" tile. items: [{slug, cx, cy, bw, bh}] */
async function makeFloatingTile({ W, H, palette, accent, items }) {
  const [c1, c2] = palette;
  const lightA = mix(accent, "#ffffff", 0.78);
  const lightB = mix(c1, "#ffffff", 0.92);
  const glowCx = W > 700 ? 0.34 : 0.5;
  const bgSvg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g" x1="1" y1="0" x2="0" y2="1">
        <stop offset="0" stop-color="${lightA}"/><stop offset="0.55" stop-color="${mix(lightA, "#ffffff", 0.55)}"/><stop offset="1" stop-color="${lightB}"/>
      </linearGradient>
      <radialGradient id="glow" cx="0.5" cy="0.5" r="0.5">
        <stop offset="0" stop-color="${accent}" stop-opacity="0.36"/><stop offset="1" stop-color="${accent}" stop-opacity="0"/>
      </radialGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#g)"/>
    <circle cx="${W * glowCx}" cy="${H * 0.5}" r="${Math.min(W, H) * 0.44}" fill="url(#glow)"/>
  </svg>`;

  const layers = [];
  for (const it of items) {
    const prod = await loadProduct(it.slug);
    if (it.card || !prod.whiteBg) {
      // white rounded card containing the photo
      const cardW = Math.round(it.bw * 1.04), cardH = Math.round(it.bh * 1.04);
      const pad = Math.round(Math.min(cardW, cardH) * 0.07);
      const s = Math.min((cardW - pad * 2) / prod.w, (cardH - pad * 2) / prod.h);
      const w = Math.round(prod.w * s), h = Math.round(prod.h * s);
      const r = Math.round(cardW * 0.08);
      const svg = `<svg width="${cardW}" height="${cardH}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
        <rect x="4" y="10" width="${cardW - 8}" height="${cardH - 10}" rx="${r}" fill="${c2}" opacity="0.16"/>
        <rect x="2" y="2" width="${cardW - 4}" height="${cardH - 4}" rx="${r}" fill="#ffffff"/>
        <image x="${(cardW - w) / 2}" y="${(cardH - h) / 2}" width="${w}" height="${h}" xlink:href="${dataUri(prod.buf)}"/>
      </svg>`;
      const card = await sharp(Buffer.from(svg)).png().toBuffer();
      layers.push({ input: card, left: Math.round(it.cx - cardW / 2), top: Math.round(it.cy - cardH / 2) });
    } else {
      // white-background product: clean near-white edges and multiply-blend onto the tinted backdrop
      const s = Math.min(it.bw / prod.w, it.bh / prod.h);
      const w = Math.round(prod.w * s), h = Math.round(prod.h * s);
      const resized = await sharp(prod.buf).linear(1.08, -9.6).resize(w, h, { fit: "inside" }).flatten({ background: "#ffffff" }).toBuffer();
      const full = await sharp({ create: { width: W, height: H, channels: 3, background: "#ffffff" } })
        .composite([{ input: resized, left: Math.round(it.cx - w / 2), top: Math.round(it.cy - h / 2) }])
        .png()
        .toBuffer();
      layers.push({ input: full, left: 0, top: 0, blend: "multiply" });
    }
  }
  const buf = await sharp(Buffer.from(bgSvg)).composite(layers).jpeg({ quality: 88, chromaSubsampling: "4:4:4" }).toBuffer();
  return buf;
}

// ── Wide photo header for the category / breadcrumb page band (1600×420) ─────
async function headerTile(prod, size, pad) {
  const radius = Math.round(size * 0.09);
  const box = size - pad * 2;
  const s = Math.min(box / prod.w, box / prod.h);
  const w = prod.w * s, h = prod.h * s;
  const svg = `<svg width="${size}" height="${size}" xmlns="http://www.w3.org/2000/svg" xmlns:xlink="http://www.w3.org/1999/xlink">
    <defs><clipPath id="c"><rect width="${size}" height="${size}" rx="${radius}" ry="${radius}"/></clipPath></defs>
    <g clip-path="url(#c)"><rect width="${size}" height="${size}" fill="#ffffff"/>
    <image x="${(size - w) / 2}" y="${(size - h) / 2}" width="${w}" height="${h}" xlink:href="${dataUri(prod.buf)}"/></g></svg>`;
  return sharp(Buffer.from(svg)).png().toBuffer();
}

async function rotatedWithShadow(tileBuf, rot, margin = 44) {
  let buf = tileBuf;
  if (rot) buf = await sharp(tileBuf).rotate(rot, { background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const ext = await sharp(buf).extend({ top: margin, bottom: margin, left: margin, right: margin, background: { r: 0, g: 0, b: 0, alpha: 0 } }).png().toBuffer();
  const meta = await sharp(ext).metadata();
  const shadow = await sharp({ create: { width: meta.width, height: meta.height, channels: 4, background: { r: 0, g: 0, b: 0, alpha: 0.5 } } })
    .composite([{ input: ext, blend: "dest-in" }])
    .blur(11)
    .png()
    .toBuffer();
  return { buf: ext, shadow, w: meta.width, h: meta.height };
}

async function makeHeaderBanner(cat, products) {
  const W = 1600, H = 420;
  const [p0, p1] = cat.palette;
  const stops = [mix(p1, "#050914", 0.3), p0, p1];
  const bgSvg = `<svg width="${W}" height="${H}" xmlns="http://www.w3.org/2000/svg">
    <defs>
      <linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${stops[0]}"/><stop offset="0.55" stop-color="${stops[1]}"/><stop offset="1" stop-color="${stops[2]}"/></linearGradient>
      <radialGradient id="r1" cx="0.84" cy="0.28" r="0.5"><stop offset="0" stop-color="${cat.accent}" stop-opacity="0.55"/><stop offset="1" stop-color="${cat.accent}" stop-opacity="0"/></radialGradient>
      <radialGradient id="r2" cx="0.62" cy="0.95" r="0.45"><stop offset="0" stop-color="${p0}" stop-opacity="0.7"/><stop offset="1" stop-color="${p0}" stop-opacity="0"/></radialGradient>
      <pattern id="st" width="22" height="22" patternUnits="userSpaceOnUse" patternTransform="rotate(34)"><rect width="7" height="22" fill="#ffffff" opacity="0.035"/></pattern>
      <linearGradient id="scrim" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="#030712" stop-opacity="0.55"/><stop offset="0.42" stop-color="#030712" stop-opacity="0.36"/><stop offset="0.68" stop-color="#030712" stop-opacity="0"/></linearGradient>
    </defs>
    <rect width="${W}" height="${H}" fill="url(#g)"/>
    <rect width="${W}" height="${H}" fill="url(#r1)"/>
    <rect width="${W}" height="${H}" fill="url(#r2)"/>
    <rect width="${W}" height="${H}" fill="url(#st)"/>
    <rect width="${W}" height="${H}" fill="url(#scrim)"/>
  </svg>`;
  const specs = [
    { slug: products[0], cx: 1262, cy: 210, size: 290, rot: -5 },
    { slug: products[1], cx: 1466, cy: 128, size: 185, rot: 6 },
    { slug: products[2], cx: 1470, cy: 302, size: 180, rot: -5 },
    { slug: products[3] ?? null, cx: 1128, cy: 322, size: 128, rot: 8 },
  ].filter((t) => t.slug);
  const shadows = [], cards = [];
  for (const t of specs) {
    const prod = await loadProduct(t.slug);
    const card = await headerTile(prod, t.size, Math.max(12, Math.round(t.size * 0.045)));
    const r = await rotatedWithShadow(card, t.rot);
    const left = Math.round(t.cx - r.w / 2), top = Math.round(t.cy - r.h / 2);
    shadows.push({ input: r.shadow, left, top: top + Math.round(t.size * 0.045) });
    cards.push({ input: r.buf, left, top });
  }
  return sharp(Buffer.from(bgSvg)).composite([...shadows, ...cards]).jpeg({ quality: 85, chromaSubsampling: "4:4:4" }).toBuffer();
}

const topBySlug = new Map(CATS.filter((c) => !c.parent).map((c) => [c.slug, c]));
const BANNER_DIR = path.join(OUT_DIR, "banners");
mkdirSync(OUT_DIR, { recursive: true });
mkdirSync(BANNER_DIR, { recursive: true });
const made = [];
for (const cat of CATS) {
  if (ONLY.length && !ONLY.includes(cat.slug)) continue;
  const isTop = !cat.parent;
  const items = isTop
    ? [
        { slug: cat.products[0], cx: 340, cy: 495, bw: 590, bh: 740 },
        { slug: cat.products[1], cx: 790, cy: 255, bw: 390, bh: 360 },
        { slug: cat.products[2], cx: 790, cy: 725, bw: 390, bh: 360 },
      ]
    : [{ slug: cat.products[0], cx: 300, cy: 300, bw: 480, bh: 480 }];
  const buf = isTop
    ? await makeFloatingTile({ W: 1000, H: 1000, palette: cat.palette, accent: cat.accent, items })
    : await makeFloatingTile({ W: 600, H: 600, palette: cat.palette, accent: cat.accent, items });
  writeFileSync(path.join(OUT_DIR, cat.slug + ".jpg"), buf);

  // wide header banner (breadcrumb + title band on the category page)
  const parent = isTop ? null : topBySlug.get(cat.parent);
  const bannerProducts = isTop ? cat.products.slice(0, 3) : [cat.products[0], ...parent.products.filter((s) => s !== cat.products[0])].slice(0, 4);
  const bannerBuf = await makeHeaderBanner(cat, bannerProducts);
  writeFileSync(path.join(BANNER_DIR, cat.slug + ".jpg"), bannerBuf);

  made.push({ slug: cat.slug, name: cat.name, type: isTop ? "top" : "sub", parent: cat.parent ?? null, products: cat.products, file: cat.slug + ".jpg", bytes: buf.length, bannerFile: "banners/" + cat.slug + ".jpg", bannerBytes: bannerBuf.length, bannerProducts });
  console.log(`${cat.slug.padEnd(22)} ${isTop ? "top 1000x1000" : "sub  600x600 "}  tile ${(buf.length / 1024).toFixed(0)} KB · banner ${(bannerBuf.length / 1024).toFixed(0)} KB`);
}

// merge with any previous manifest entries so --only runs keep the full list
const manifestPath = path.join(OUT_DIR, "manifest.json");
const prev = existsSync(manifestPath) ? JSON.parse(readFileSync(manifestPath, "utf8")) : { categories: [] };
const merged = new Map((prev.categories || []).map((c) => [c.slug, c]));
for (const m of made) merged.set(m.slug, m);
const all = CATS.map((c) => merged.get(c.slug)).filter(Boolean);
writeFileSync(
  manifestPath,
  JSON.stringify(
    {
      generatedAt: new Date().toISOString(),
      count: all.length,
      note: "Category tiles (1:1) and category page header banners (1600×420, banners/<slug>.jpg) composed from real product photos in public/products/real (see public/products/real/CREDITS.md for retailer sources).",
      categories: all,
    },
    null,
    2
  ) + "\n"
);
console.log(`\nWrote ${made.length} category image(s) to public/categories/real (manifest: ${all.length} entries).`);

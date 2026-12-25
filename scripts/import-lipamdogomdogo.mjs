#!/usr/bin/env node
/**
 * CHAP.CO.KE — import the product catalogue published on lipamdogomdogo.com.
 *
 * The source is a public WooCommerce store, so its catalogue is read through the
 * public Store API (https://lipamdogomdogo.com/wp-json/wc/store/v1/products):
 *   • product names, SKUs, prices, stock status, attributes and variation prices
 *   • product image galleries (600×600 WebP thumbnails) → public/products/lmm/<slug>/
 *   • manufacturer brand logos (Samsung, Tecno, Infinix, …) → public/brands/<slug>.webp
 *
 * What is NOT copied:
 *   • the source store's own logo / brand identity ("Lipa Mdogo Mdogo Center") — CHAP keeps its own logo;
 *   • the source store's marketing copy — descriptions, highlights and SEO text are written fresh
 *     from the factual specs (display, storage, camera, battery, etc.).
 *
 * Products are mapped into CHAP's existing catalogue: phones/tablets → Phones & Tablets, smart TVs → TVs,
 * washing machines → Home Appliances. Cars, motorbikes and land/property listings are deliberately
 * excluded. Every imported product uses SKU `LMM-<sourceId>` and variant SKUs `LMM-V-<variationId>`,
 * so re-running the importer is idempotent and never touches CHAP's own seeded products.
 *
 * Usage:
 *   node scripts/import-lipamdogomdogo.mjs                  # fetch (cached), download missing assets, import DB
 *   node scripts/import-lipamdogomdogo.mjs --refresh        # re-fetch catalogue + variation data from the API
 *   node scripts/import-lipamdogomdogo.mjs --force-assets   # re-download every image / logo
 *   node scripts/import-lipamdogomdogo.mjs --optimize-images # recompress cached product images in place (WebP, ≤600px)
 *   node scripts/import-lipamdogomdogo.mjs --assets-only    # only download images and brand logos
 *   node scripts/import-lipamdogomdogo.mjs --skip-assets    # DB import only (uses already downloaded files)
 *   node scripts/import-lipamdogomdogo.mjs --skip-db        # fetch + assets, do not touch the database
 *   node scripts/import-lipamdogomdogo.mjs --prune          # remove LMM-* products/categories/brands no longer imported
 *   node scripts/import-lipamdogomdogo.mjs --limit 20       # only the first N products (useful for a quick test)
 *
 * Requirements: Node 20+, DATABASE_URL pointing at a migrated + seeded CHAP database (npm run db:seed).
 * sharp (bundled with Next.js) is used to resize brand logos when available.
 */
import { existsSync, mkdirSync, readdirSync, readFileSync, rmdirSync, statSync, unlinkSync, writeFileSync } from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { PrismaClient } from "@prisma/client";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const SITE = "https://lipamdogomdogo.com";
const API = `${SITE}/wp-json/wc/store/v1`;
const UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0 Safari/537.36";

const CACHE_DIR = path.join(ROOT, "scripts", ".cache", "lmm");
const PRODUCT_IMG_DIR = path.join(ROOT, "public", "products", "lmm");
const BRAND_LOGO_DIR = path.join(ROOT, "public", "brands");
const CATEGORY_ART_DIR = path.join(ROOT, "public", "categories", "lmm");
const MANIFEST_FILE = path.join(PRODUCT_IMG_DIR, "manifest.json");
const CREDITS_FILE = path.join(PRODUCT_IMG_DIR, "CREDITS.md");
const SNAPSHOT_FILE = path.join(ROOT, "prisma", "lmm-catalog.json");
const PRICE_BOOK_FILE = path.join(ROOT, "prisma", "price-book.json");

const args = process.argv.slice(2);
const flag = (name) => args.includes(name);
const opt = (name, fallback = "") => {
  const i = args.indexOf(name);
  if (i >= 0) return args[i + 1] ?? "";
  const pref = args.find((a) => a.startsWith(`${name}=`));
  return pref ? pref.slice(name.length + 1) : fallback;
};
const REFRESH = flag("--refresh");
const FORCE_ASSETS = flag("--force-assets");
const OPTIMIZE_IMAGES = flag("--optimize-images");
const SKIP_ASSETS = flag("--skip-assets");
const ASSETS_ONLY = flag("--assets-only");
const SKIP_DB = flag("--skip-db");
const PRUNE = flag("--prune");
const QUIET = flag("--quiet");
const LIMIT = Math.max(0, Number(opt("--limit", "0")) || 0);
const log = (...a) => {
  if (!QUIET) console.log(...a);
};

// ─── Small utilities ─────────────────────────────────────────────────────────

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function slugify(input) {
  return String(input)
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\w\s-]/g, "")
    .trim()
    .replace(/[\s_-]+/g, "-")
    .replace(/^-+|-+$/g, "");
}

function escapeRegex(s) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

function cap(s) {
  const t = String(s ?? "").trim();
  return t ? t.charAt(0).toUpperCase() + t.slice(1) : t;
}

function truncate(s, max) {
  const t = String(s ?? "").trim();
  return t.length > max ? `${t.slice(0, max - 1).trimEnd()}…` : t;
}

function decodeEntities(input) {
  return String(input ?? "")
    .replace(/&#x([0-9a-f]+);/gi, (_, n) => String.fromCodePoint(parseInt(n, 16)))
    .replace(/&#(\d+);/g, (_, n) => String.fromCodePoint(Number(n)))
    .replace(/&nbsp;/gi, " ")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;|&#039;/gi, "'")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&ndash;/gi, "–")
    .replace(/&mdash;/gi, "—")
    .replace(/&hellip;/gi, "…")
    .replace(/&amp;/gi, "&");
}

function cleanText(input) {
  return decodeEntities(String(input ?? "").replace(/<[^>]*>/g, " ")).replace(/\s+/g, " ").trim();
}

function stripHtml(html) {
  return cleanText(
    String(html ?? "")
      .replace(/<br\s*\/?>/gi, " ")
      .replace(/<\/(p|div|li|tr|h[1-6])>/gi, " "),
  );
}

async function mapLimit(items, limit, fn) {
  const out = new Array(items.length);
  let next = 0;
  async function worker() {
    for (;;) {
      const i = next++;
      if (i >= items.length) return;
      out[i] = await fn(items[i], i);
    }
  }
  await Promise.all(Array.from({ length: Math.min(limit, items.length) }, worker));
  return out;
}

// ─── HTTP ────────────────────────────────────────────────────────────────────

async function fetchWithRetry(url, { tries = 3, headers = {}, timeoutMs = 30000 } = {}) {
  let lastErr = null;
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA, Accept: "application/json,text/html,*/*", ...headers },
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (res.status >= 500) throw new Error(`HTTP ${res.status}`);
      return res;
    } catch (err) {
      lastErr = err;
      if (i < tries - 1) await sleep(500 * (i + 1));
    }
  }
  throw lastErr ?? new Error(`Failed to fetch ${url}`);
}

async function fetchBuffer(url, tries = 3) {
  for (let i = 0; i < tries; i++) {
    try {
      const res = await fetch(url, {
        headers: { "User-Agent": UA, Accept: "image/avif,image/webp,image/*,*/*;q=0.8", Referer: `${SITE}/` },
        signal: AbortSignal.timeout(30000),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const buf = Buffer.from(await res.arrayBuffer());
      if (buf.length < 200) throw new Error("empty response");
      return buf;
    } catch (err) {
      if (i === tries - 1) return null;
      await sleep(400 * (i + 1));
    }
  }
  return null;
}

// ─── Source catalogue fetching ───────────────────────────────────────────────

async function fetchProductsFromApi() {
  const all = [];
  let page = 1;
  let totalPages = 1;
  do {
    const res = await fetchWithRetry(`${API}/products?per_page=100&page=${page}`);
    if (!res.ok) throw new Error(`Store API returned HTTP ${res.status} on page ${page}`);
    totalPages = Math.max(1, Number(res.headers.get("x-wp-totalpages") || 1));
    const batch = await res.json();
    if (!Array.isArray(batch)) throw new Error("Unexpected Store API response (expected an array of products)");
    all.push(...batch);
    log(`  [fetch] page ${page}/${totalPages} — ${all.length} products so far`);
    page += 1;
  } while (page <= totalPages);
  // De-duplicate by id (a product can shift between pages while paging).
  return [...new Map(all.map((p) => [p.id, p])).values()];
}

async function fetchIphoneIds() {
  const res = await fetchWithRetry(`${API}/products/categories?per_page=100`);
  if (!res.ok) throw new Error(`Categories endpoint returned HTTP ${res.status}`);
  const categories = await res.json();
  const iphones = Array.isArray(categories) ? categories.find((c) => c.slug === "iphones") : null;
  if (!iphones) return [];
  const r2 = await fetchWithRetry(`${API}/products?category=${iphones.id}&per_page=100&_fields=id`);
  if (!r2.ok) return [];
  const rows = await r2.json();
  return Array.isArray(rows) ? rows.map((p) => p.id) : [];
}

async function loadCatalog() {
  const productsCache = path.join(CACHE_DIR, "products.json");
  const iphonesCache = path.join(CACHE_DIR, "iphones.json");
  mkdirSync(CACHE_DIR, { recursive: true });

  let products;
  if (!REFRESH && existsSync(productsCache)) {
    products = JSON.parse(readFileSync(productsCache, "utf8"));
    log(`[catalog] using cached catalogue (${products.length} products) — pass --refresh to re-fetch`);
  } else {
    log("[catalog] fetching product catalogue from the public Store API…");
    products = await fetchProductsFromApi();
    writeFileSync(productsCache, JSON.stringify(products));
  }

  let iphoneIds;
  if (!REFRESH && existsSync(iphonesCache)) {
    iphoneIds = new Set(JSON.parse(readFileSync(iphonesCache, "utf8")));
  } else {
    log("[catalog] resolving iPhones category membership…");
    iphoneIds = new Set(await fetchIphoneIds());
    writeFileSync(iphonesCache, JSON.stringify([...iphoneIds]));
  }

  return { products, iphoneIds };
}

/** Variation prices/options live in a JSON script tag on each variable product's page. */
async function loadVariationData(product) {
  if (product.type !== "variable") return null;
  const cacheFile = path.join(CACHE_DIR, "variations", `${product.id}.json`);
  if (!REFRESH && existsSync(cacheFile)) {
    return JSON.parse(readFileSync(cacheFile, "utf8"));
  }
  let data = null;
  try {
    const res = await fetchWithRetry(`${SITE}/product/${product.slug}/`, { headers: { Accept: "text/html" } });
    if (res.ok) {
      const html = await res.text();
      const match = html.match(/<script[^>]*class="[^"]*\blmdm-u-page-product-data\b[^"]*"[^>]*>([\s\S]*?)<\/script>/);
      if (match) {
        const json = JSON.parse(match[1]);
        data = { attributes: json.attributes ?? [], variations: json.variations ?? [] };
      }
    }
  } catch (err) {
    log(`  ! could not read variations for ${product.slug}: ${err.message}`);
  }
  mkdirSync(path.dirname(cacheFile), { recursive: true });
  writeFileSync(cacheFile, JSON.stringify(data));
  return data;
}

// ─── Category mapping ────────────────────────────────────────────────────────

/** Source category slug → CHAP category slug (existing seeded categories only). */
const SOURCE_CATEGORY_MAP = {
  iphones: "smartphones",
  tablets: "tablets",
  "smart-tvs": "tvs",
  "home-appliances": "washing-machines",
};

/** Source categories deliberately excluded from the import: cars, motorbikes and land/property. */
const EXCLUDED_SOURCE_CATEGORY_SLUGS = new Set([
  "cars",
  "suvs-crossovers",
  "hatchbacks",
  "mpvs-minivans",
  "saloons-sedans",
  "station-wagons",
  "vans-trucks-buses",
  "vans-buses",
  "electric-motorbikes",
  "properties",
  "land-plots",
]);

/** Categories/brands/logos created by earlier versions of this importer for cars & land — cleaned up on --prune. */
const RETIRED_CATEGORY_SLUGS = [
  "suvs-crossovers",
  "hatchbacks",
  "mpvs-minivans",
  "saloons-sedans",
  "station-wagons",
  "vans-trucks-buses",
  "electric-motorbikes",
  "land-plots",
  "cars",
  "property-land",
];
const RETIRED_BRAND_SLUGS = [
  "toyota",
  "mazda",
  "subaru",
  "nissan",
  "honda",
  "mitsubishi",
  "suzuki",
  "lexus",
  "mercedes-benz",
  "bmw",
  "audi",
  "volkswagen",
  "volvo",
  "isuzu",
  "peugeot",
  "land-rover",
  "ford",
  "hyundai",
  "kia",
  "jeep",
  "chevrolet",
  "changan",
  "byd",
  "renault",
  "gwm",
  "haval",
  "chery",
  "mahindra",
  "tata",
  "hino",
  "scania",
  "man",
  "foton",
  "bajaj",
  "yamaha",
  "porsche",
  "jaguar",
  "mini",
  "daihatsu",
];

const SOURCE_BRAND_CATEGORY_SLUGS = new Set([
  "samsung",
  "vivo",
  "tecno",
  "oppo",
  "infinix",
  "itel",
  "redmi",
  "realme",
  "hmd",
  "motorola",
  "honor",
  "philips",
  "safaricom",
  "zte",
  "villaon",
]);

const CATEGORY_NAMES = {
  smartphones: "Smartphones",
  tablets: "Tablets",
  tvs: "TVs",
  "washing-machines": "Washing Machines",
  "small-appliances": "Small Appliances",
};

/** CHAP top-level department for each mapped category slug (used as the brand's default category). */
const TOP_DEPARTMENT = {
  smartphones: "phones-tablets",
  tablets: "phones-tablets",
  tvs: "electronics",
  "washing-machines": "home-appliances",
  "small-appliances": "home-appliances",
};

function pickCategorySlug(product, iphoneIds) {
  const slugs = (product.categories ?? []).map((c) => c.slug);
  // Excluded lines: cars, motorbikes, land and property are never imported.
  if (slugs.some((s) => EXCLUDED_SOURCE_CATEGORY_SLUGS.has(s))) return null;
  // Tablets before phone brand categories (e.g. Tecno MegaPad is tagged ["Tablets", "Tecno"]).
  if (slugs.includes("tablets") || (/tablet|megapad/i.test(product.name) && slugs.some((s) => SOURCE_BRAND_CATEGORY_SLUGS.has(s)))) {
    return "tablets";
  }
  if (slugs.includes("smart-tvs")) return "tvs";
  if (slugs.includes("home-appliances")) {
    return /washing/i.test(product.name) ? "washing-machines" : "small-appliances";
  }
  if (iphoneIds.has(product.id) || slugs.includes("iphones")) return "smartphones";
  if (slugs.some((s) => SOURCE_BRAND_CATEGORY_SLUGS.has(s))) return "smartphones";
  return null;
}

// ─── Brand detection & logos ─────────────────────────────────────────────────

/** Canonical manufacturer brands sold in the imported catalogue (phones, tablets & electronics only). */
const KNOWN_BRANDS = [
  "Apple",
  "Samsung",
  "Tecno",
  "Infinix",
  "Vivo",
  "Oppo",
  "Itel",
  "Redmi",
  "Realme",
  "HMD",
  "Motorola",
  "Honor",
  "Philips",
  "Safaricom",
  "ZTE",
  "Villaon",
];

const CANONICAL_BY_LOWER = new Map(KNOWN_BRANDS.map((b) => [b.toLowerCase(), b]));

function canonicalBrand(raw) {
  const key = cleanText(raw).toLowerCase();
  return CANONICAL_BY_LOWER.get(key) ?? null;
}

function detectBrand(product) {
  for (const b of product.brands ?? []) {
    const match = canonicalBrand(b?.name);
    if (match) return match;
  }
  for (const c of product.categories ?? []) {
    const match = canonicalBrand(c?.name);
    if (match) return match;
  }
  const text = cleanText(product.name);
  const byLength = [...KNOWN_BRANDS].sort((a, b) => b.length - a.length);
  for (const name of byLength) {
    const re = new RegExp(`(^|[^a-z0-9])${escapeRegex(name)}([^a-z0-9]|$)`, "i");
    if (re.test(text)) return name;
  }
  if (/\biphone\b/i.test(text)) return "Apple";
  return null;
}

/**
 * Manufacturer logos published in the source site's public WordPress media library.
 * Keyed by canonical CHAP brand name; value is the path under /wp-content/uploads/.
 * The source store's own logo is deliberately NOT included.
 */
const BRAND_LOGO_SOURCES = {
  Apple: "2026/02/Apple-Logo.webp",
  Samsung: "2025/08/Samsung-Logo.webp",
  Tecno: "2025/08/Tecno-Logo.webp",
  Infinix: "2025/08/Infinix-Logo.webp",
  Itel: "2025/08/Itel-Logo.webp",
  Oppo: "2025/08/Oppo-Logo.webp",
  Redmi: "2025/08/Redmi-Logo.webp",
  Vivo: "2025/08/vivo-logo.webp",
  Realme: "2024/11/Realme-Logo.webp",
  HMD: "2025/08/HMD-Logo.webp",
  Motorola: "2026/06/Motorola-Phones-Logo.webp",
  Honor: "2026/06/Honor-Phones-Logo.webp",
  Villaon: "2026/06/Villaon-Phones-Logo.webp",
  Safaricom: "2025/10/Safaricom.webp",
};

function findBrandLogoLocal(brand) {
  const slug = slugify(brand);
  for (const ext of ["webp", "png", "jpg", "jpeg"]) {
    if (existsSync(path.join(BRAND_LOGO_DIR, `${slug}.${ext}`))) return `/brands/${slug}.${ext}`;
  }
  return null;
}

// ─── Spec / content generation (original copy, factual specs) ────────────────

function parseSpecTable(html) {
  const rows = [...String(html ?? "").matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/gi)];
  const pairs = [];
  for (const row of rows) {
    const cells = [...row[1].matchAll(/<t[dh][^>]*>([\s\S]*?)<\/t[dh]>/gi)].map((m) => stripHtml(m[1]));
    if (cells.length !== 2) continue;
    const [label, value] = cells;
    if (!label || !value || label.length > 48 || value.length > 400) continue;
    pairs.push({ label, value });
  }
  return pairs;
}

function parseAttributeSpecs(product) {
  const pairs = [];
  for (const attr of product.attributes ?? []) {
    const label = cleanText(attr?.name);
    if (!label || /deposit/i.test(label)) continue;
    const values = (attr.terms ?? [])
      .map((t) => cleanText(t?.name))
      .filter(Boolean);
    if (!values.length) continue;
    pairs.push({ label, value: values.join(" / ") });
  }
  return pairs;
}

function dedupeSpecs(pairs) {
  const seen = new Set();
  const out = [];
  for (const pair of pairs) {
    const label = cleanText(pair.label);
    const value = cleanText(pair.value);
    if (!label || !value) continue;
    const key = label.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    out.push({ label, value: truncate(value, 240) });
  }
  return out;
}

function buildDescription({ name, categoryName, brandName, highlights, condition, warrantyMonths }) {
  const paragraphs = [];
  paragraphs.push(
    `${name} is available at CHAP Super Deals${categoryName ? ` in our ${categoryName} collection` : ""}.`,
  );
  if (highlights.length) {
    paragraphs.push(`At a glance:\n${highlights.map((h) => `• ${h}`).join("\n")}`);
  }
  paragraphs.push(
    `Buy genuine products at CHAP Super Deals with M-Pesa checkout, pay on delivery or Lipa Mdogo Mdogo weekly installments where eligible, and fast delivery across all 47 counties in Kenya.${
      warrantyMonths > 0 ? ` Backed by a ${warrantyMonths}-month warranty.` : ""
    }`,
  );
  const meta = [brandName ? `Brand: ${brandName}` : null, `Condition: ${cap(condition.toLowerCase())}`].filter(Boolean);
  if (meta.length) paragraphs.push(meta.join(" · "));
  return paragraphs.join("\n\n");
}

function buildVariants(product, variationData) {
  if (product.type !== "variable") return [];
  const out = [];
  const variations = variationData?.variations ?? [];

  if (variations.length) {
    const attrDefs = new Map((variationData.attributes ?? []).map((a) => [a.key ?? `attribute_${a.name}`, a]));
    for (const [i, v] of variations.entries()) {
      const options = [];
      for (const [key, rawVal] of Object.entries(v.attributes ?? {})) {
        const val = String(rawVal ?? "").trim();
        if (!val) continue;
        const def = attrDefs.get(key);
        const label =
          def?.label ||
          cap(key.replace(/^attribute_/, "").replace(/^pa_/, "").replace(/[-_]+/g, " "));
        const term =
          (def?.options ?? []).find((o) => String(o.value) === val)?.label ||
          (val.length <= 5 ? val.toUpperCase() : cap(val));
        options.push({ name: label, value: cleanText(term) });
      }
      const priceCents = Math.round(Number(v.price ?? product.prices?.price ?? 0) * 100);
      if (!options.length || !(priceCents > 0)) continue;
      out.push({
        name: options.map((o) => o.value).join(" / "),
        sku: `LMM-V-${v.id ?? `${product.id}-${i + 1}`}`,
        options,
        priceCents,
        compareAtCents: null,
        costCents: Math.round(priceCents * 0.86),
        stock: v.in_stock === false ? 0 : 5,
        active: v.active !== false,
        sortOrder: i,
      });
    }
  }

  // Fallback: the Store API still lists variants (ids + attributes) even when the page fetch failed.
  if (!out.length && Array.isArray(product.variations) && product.variations.length) {
    const attrByTaxonomy = new Map((product.attributes ?? []).map((a) => [a.taxonomy, a]));
    const priceCents = Math.round(Number(product.prices?.price ?? 0) * 100);
    for (const [i, v] of product.variations.entries()) {
      const options = [];
      for (const a of v.attributes ?? []) {
        const def = attrByTaxonomy.get(a.taxonomy);
        const term = def?.terms?.find((t) => t.slug === a.value)?.name ?? String(a.value ?? "").toUpperCase();
        if (!term) continue;
        options.push({ name: cleanText(def?.name || a.name || "Option"), value: cleanText(term) });
      }
      if (!options.length || !(priceCents > 0)) continue;
      out.push({
        name: options.map((o) => o.value).join(" / "),
        sku: `LMM-V-${v.id ?? `${product.id}-${i + 1}`}`,
        options,
        priceCents,
        compareAtCents: null,
        costCents: Math.round(priceCents * 0.86),
        stock: 5,
        active: true,
        sortOrder: i,
      });
    }
  }

  return out;
}

function safeSlug(input, fallback) {
  const s = slugify(input);
  return s || fallback;
}

function transformProduct(product, iphoneIds, variationData) {
  const name = cleanText(product.name);
  const sourceId = product.id;
  const slug = safeSlug(product.slug || name, `lmm-${sourceId}`);
  const categorySlug = pickCategorySlug(product, iphoneIds);
  if (!categorySlug) return null; // excluded line (cars, motorbikes, land/property) or unknown category
  const categoryName = CATEGORY_NAMES[categorySlug] ?? "";
  const brand = detectBrand(product);
  const shortText = stripHtml(product.short_description);

  let condition = "NEW";
  if (/\bused\b/i.test(shortText) || /\bused\b/i.test(name)) condition = "USED";
  else if (/certified renewed|refurbished/i.test(`${name} ${shortText}`)) condition = "REFURBISHED";
  const warrantyMonths = condition === "REFURBISHED" ? 6 : 12;

  // Specs — factual attributes only (never the source's marketing prose).
  const specs = dedupeSpecs([
    ...parseSpecTable(product.short_description),
    ...parseAttributeSpecs(product),
    ...(brand ? [{ label: "Brand", value: brand }] : []),
    { label: "Condition", value: cap(condition.toLowerCase()) },
    { label: "Warranty", value: warrantyMonths > 0 ? `${warrantyMonths} months` : "No manufacturer warranty" },
  ]).slice(0, 40);

  const highlights = [];
  const skipLabels = new Set(["brand", "condition", "warranty"]);
  for (const s of specs) {
    if (skipLabels.has(s.label.toLowerCase())) continue;
    highlights.push(truncate(`${s.label}: ${s.value}`, 72));
    if (highlights.length >= 6) break;
  }

  const variants = buildVariants(product, variationData);
  const apiPrice = Number(product.prices?.price ?? 0);
  const variantMin = variants.length ? Math.min(...variants.map((v) => v.priceCents)) : null;
  const priceCents = variantMin ?? Math.round(apiPrice * 100);
  if (!(priceCents > 0)) return null;

  const stock = variants.length ? variants.reduce((sum, v) => sum + (v.active ? v.stock : 0), 0) : 12;

  const shippingClass = categorySlug === "washing-machines" ? "HEAVY" : categorySlug === "tvs" ? "FRAGILE" : "STANDARD";
  const weightGrams = (() => {
    const w = Number(product.weight);
    if (Number.isFinite(w) && w > 0) return Math.max(100, Math.round(w * 1000));
    if (categorySlug === "tvs") return 15_000;
    if (categorySlug === "washing-machines") return 65_000;
    return 400;
  })();

  const deliveryEstimateText =
    shippingClass === "HEAVY" ? "2–5 business days" : shippingClass === "FRAGILE" ? "2–4 business days" : "1–3 business days";

  const description = buildDescription({
    name,
    categoryName,
    brandName: brand,
    highlights,
    condition,
    warrantyMonths,
  });

  const seoTitle = `${name} — Buy Online in Kenya | CHAP`;
  const seoDescription = `Buy ${name}${brand ? ` by ${brand}` : ""} at CHAP Super Deals${
    categoryName ? ` in ${categoryName}` : ""
  }. Genuine products, M-Pesa checkout and delivery across Kenya.`.slice(0, 160);
  const keywords = [brand, name, categoryName, "buy online kenya", "price in kenya"].filter(Boolean).join(", ").toLowerCase();

  // Every local image is stored as WebP (≤600px); non-WebP source files are transcoded on download.
  const images = (product.images ?? []).slice(0, 20).map((img, i) => {
    const source = img.thumbnail || img.src;
    const file = `${String(i + 1).padStart(2, "0")}.webp`;
    return {
      source,
      sourceFull: img.src,
      local: `/products/lmm/${slug}/${file}`,
      dest: path.join(PRODUCT_IMG_DIR, slug, file),
      alt: cleanText(img.alt || img.name || name),
    };
  });

  return {
    sourceId,
    sourceUrl: product.permalink || `${SITE}/product/${product.slug}/`,
    sourceSku: product.sku || null,
    sourceCategories: (product.categories ?? []).map((c) => cleanText(c.name)),
    name,
    slug,
    sku: `LMM-${sourceId}`,
    categorySlug,
    categoryName,
    brand,
    description,
    highlights,
    specs,
    condition,
    warrantyMonths,
    warrantyInfo:
      warrantyMonths > 0
        ? `${warrantyMonths}-month warranty against manufacturing defects.`
        : "Sold as described; no manufacturer warranty.",
    shippingClass,
    weightGrams,
    deliveryEstimateText,
    priceCents,
    costCents: Math.round(priceCents * 0.86),
    stock,
    variants,
    seoTitle,
    seoDescription,
    keywords,
    images,
  };
}

async function buildCatalog(products, iphoneIds) {
  const variable = products.filter((p) => p.type === "variable");
  log(`[variations] reading variation prices for ${variable.length} variable products…`);
  const variationData = new Map();
  let processed = 0;
  await mapLimit(variable, 4, async (p) => {
    variationData.set(p.id, await loadVariationData(p));
    processed += 1;
    if (processed % 10 === 0 || processed === variable.length) {
      log(`  [variations] ${processed}/${variable.length}`);
    }
  });

  const catalog = [];
  const skipped = [];
  for (const p of products) {
    const item = transformProduct(p, iphoneIds, variationData.get(p.id));
    if (!item) {
      skipped.push(`${p.id} ${p.name} (no price or unrecognised category)`);
      continue;
    }
    if (!item.categorySlug) {
      skipped.push(`${p.id} ${p.name} (no category mapping)`);
      continue;
    }
    catalog.push(item);
  }
  if (skipped.length) {
    log(`[catalog] skipped ${skipped.length} product(s) (excluded lines or unmapped categories)`);
  }
  return catalog;
}

// ─── Assets: product images, brand logos, category artwork ───────────────────

async function loadSharp() {
  try {
    const mod = await import("sharp");
    const sharp = mod.default ?? mod;
    sharp.cache(false);
    return sharp;
  } catch {
    return null; // sharp is optional — files are then saved in their original format
  }
}

async function downloadProductImages(catalog, sharp) {
  mkdirSync(PRODUCT_IMG_DIR, { recursive: true });
  const tasks = catalog.flatMap((item) => item.images);
  let downloaded = 0;
  let cached = 0;
  let optimized = 0;
  let savedBytes = 0;
  let failed = 0;
  let bytes = 0;
  let done = 0;

  const transcode = async (buf) => {
    if (!sharp) return buf;
    try {
      return await sharp(buf)
        .resize({ width: 600, height: 600, fit: "inside", withoutEnlargement: true })
        .webp({ quality: 72, effort: 4 })
        .toBuffer();
    } catch {
      return buf;
    }
  };

  await mapLimit(tasks, 8, async (img) => {
    try {
      const exists = existsSync(img.dest) && statSync(img.dest).size > 300;
      if (exists && !FORCE_ASSETS && !OPTIMIZE_IMAGES) {
        cached += 1;
        return;
      }
      if (exists && !FORCE_ASSETS && OPTIMIZE_IMAGES) {
        const before = readFileSync(img.dest);
        const out = sharp ? await transcode(before) : before;
        if (out.length < before.length) {
          writeFileSync(img.dest, out);
          optimized += 1;
          savedBytes += before.length - out.length;
        } else {
          cached += 1;
        }
        return;
      }
      const buf = await fetchBuffer(img.source);
      if (!buf) {
        failed += 1;
        return;
      }
      const out = await transcode(buf);
      mkdirSync(path.dirname(img.dest), { recursive: true });
      writeFileSync(img.dest, out);
      downloaded += 1;
      bytes += out.length;
    } catch (err) {
      failed += 1;
      log(`  ! image failed ${img.source}: ${err.message}`);
    } finally {
      done += 1;
      if (done % 300 === 0 || done === tasks.length) {
        log(
          `  [assets] ${done}/${tasks.length} product images (${downloaded} new, ${optimized} optimised, ${cached} cached, ${failed} failed)`,
        );
      }
    }
  });

  const totalBytes = tasks.reduce((n, img) => n + (existsSync(img.dest) ? statSync(img.dest).size : 0), 0);
  return { total: tasks.length, downloaded, optimized, skipped: cached, failed, bytes, savedBytes, totalBytes };
}

/** Remove files in public/products/lmm that are no longer referenced (e.g. renamed or removed products). */
function pruneStaleImageFiles(catalog) {
  if (!existsSync(PRODUCT_IMG_DIR)) return 0;
  const keep = new Set(catalog.flatMap((item) => item.images.map((img) => path.resolve(img.dest))));
  let removed = 0;
  for (const entry of readdirSync(PRODUCT_IMG_DIR, { withFileTypes: true })) {
    if (!entry.isDirectory()) continue;
    const dir = path.join(PRODUCT_IMG_DIR, entry.name);
    for (const file of readdirSync(dir)) {
      const full = path.resolve(dir, file);
      if (!keep.has(full)) {
        unlinkSync(full);
        removed += 1;
      }
    }
    if (readdirSync(dir).length === 0) rmdirSync(dir);
  }
  return removed;
}

async function downloadBrandLogos(brandsInUse, sharp) {
  mkdirSync(BRAND_LOGO_DIR, { recursive: true });
  const results = [];
  const targets = Object.entries(BRAND_LOGO_SOURCES).filter(([brand]) => brandsInUse.has(brand));
  let processed = 0;
  await mapLimit(targets, 6, async ([brand, rel]) => {
    const slug = slugify(brand);
    const existing = findBrandLogoLocal(brand);
    if (existing && !FORCE_ASSETS) {
      results.push({ brand, local: existing, source: `${SITE}/wp-content/uploads/${rel}`, cached: true });
      return;
    }
    const source = `${SITE}/wp-content/uploads/${rel}`;
    const buf = await fetchBuffer(source);
    if (!buf) {
      log(`  ! brand logo failed: ${brand} (${rel})`);
      return;
    }
    let out = buf;
    let ext = path.extname(rel).slice(1).toLowerCase() || "webp";
    if (sharp) {
      try {
        out = await sharp(buf).resize({ width: 400, withoutEnlargement: true }).webp({ quality: 86 }).toBuffer();
        ext = "webp";
      } catch {
        /* keep the original file if conversion fails */
      }
    }
    // Remove a stale file with a different extension so findBrandLogoLocal() stays deterministic.
    for (const otherExt of ["webp", "png", "jpg", "jpeg"]) {
      if (otherExt === ext) continue;
      const stale = path.join(BRAND_LOGO_DIR, `${slug}.${otherExt}`);
      if (existsSync(stale)) {
        try {
          writeFileSync(stale, "");
        } catch {
          /* ignore */
        }
      }
    }
    const dest = path.join(BRAND_LOGO_DIR, `${slug}.${ext}`);
    writeFileSync(dest, out);
    results.push({ brand, local: `/brands/${slug}.${ext}`, source, cached: false });
    processed += 1;
    if (processed % 10 === 0) log(`  [logos] ${processed} downloaded…`);
  });

  log(`[logos] ${results.length}/${targets.length} manufacturer brand logos ready in public/brands/`);
  return results;
}

async function importToDb(catalog, logoResults) {
  const db = new PrismaClient();
  const stats = {
    brandsCreated: 0,
    productsCreated: 0,
    productsUpdated: 0,
    productsSkipped: 0,
    variants: 0,
    images: 0,
    prunedProducts: 0,
    prunedCategories: 0,
    prunedBrands: 0,
  };

  try {
    // 1. Existing CHAP categories the source catalogue maps into (smartphones, tablets, TVs, washing machines).
    const catBySlug = new Map();
    for (const slug of [...new Set(catalog.map((p) => p.categorySlug))]) {
      const category = await db.category.findUnique({ where: { slug } });
      if (!category) {
        throw new Error(
          `CHAP category "${slug}" does not exist. Seed the database first (npm run db:seed) or check the mapping in SOURCE_CATEGORY_MAP.`,
        );
      }
      catBySlug.set(slug, category);
    }

    // 2. Brands (manufacturer makes), reusing existing CHAP brands by name/slug.
    const brandFirstDepartment = new Map();
    for (const item of catalog) {
      if (item.brand && !brandFirstDepartment.has(item.brand)) {
        brandFirstDepartment.set(item.brand, TOP_DEPARTMENT[item.categorySlug] ?? null);
      }
    }
    const existingBrands = await db.brand.findMany();
    const brandByLower = new Map(existingBrands.map((b) => [b.name.toLowerCase(), b]));
    const brandBySlug = new Map(existingBrands.map((b) => [b.slug, b]));
    const logoByBrand = new Map((logoResults ?? []).map((l) => [l.brand, l.local]));

    for (const [name, departmentSlug] of brandFirstDepartment) {
      const slug = slugify(name);
      const existing = brandByLower.get(name.toLowerCase()) ?? brandBySlug.get(slug);
      const logoUrl = logoByBrand.get(name) ?? findBrandLogoLocal(name);
      if (existing) {
        const patch = {};
        if (logoUrl && existing.logoUrl !== logoUrl) patch.logoUrl = logoUrl;
        if (!existing.categoryId && departmentSlug && catBySlug.has(departmentSlug)) {
          patch.categoryId = catBySlug.get(departmentSlug).id;
        }
        const updated = Object.keys(patch).length ? await db.brand.update({ where: { id: existing.id }, data: patch }) : existing;
        brandByLower.set(name.toLowerCase(), updated);
        brandBySlug.set(updated.slug, updated);
      } else {
        const created = await db.brand.create({
          data: {
            name,
            slug,
            logoUrl,
            categoryId: departmentSlug && catBySlug.has(departmentSlug) ? catBySlug.get(departmentSlug).id : null,
            description: `Shop ${name} products at CHAP Super Deals.`,
          },
        });
        stats.brandsCreated += 1;
        brandByLower.set(name.toLowerCase(), created);
        brandBySlug.set(created.slug, created);
      }
    }

    // 4. Products — idempotent upsert keyed by SKU LMM-<sourceId>.
    const wantedSlugs = catalog.map((p) => p.slug);
    const wantedSkus = catalog.map((p) => p.sku);
    const existingProducts = await db.product.findMany({
      where: { OR: [{ sku: { in: wantedSkus } }, { slug: { in: wantedSlugs } }] },
      include: { variants: { select: { id: true, sku: true } } },
    });
    const existingBySku = new Map(existingProducts.map((p) => [p.sku, p]));
    const existingBySlug = new Map(existingProducts.map((p) => [p.slug, p]));
    const importedProductIds = [];
    const now = new Date();

    for (const item of catalog) {
      const category = catBySlug.get(item.categorySlug);
      const brand = item.brand ? brandByLower.get(item.brand.toLowerCase()) ?? null : null;
      const images = item.images
        .filter((img) => existsSync(img.dest))
        .map((img, i) => ({ url: img.local, alt: img.alt, sortOrder: i }));
      const existing = existingBySku.get(item.sku) ?? existingBySlug.get(item.slug) ?? null;

      if (existing && !existing.sku.startsWith("LMM-")) {
        log(`  ! skipping ${item.slug}: slug already belongs to CHAP product ${existing.sku}`);
        stats.productsSkipped += 1;
        continue;
      }

      const productData = {
        name: item.name,
        slug: item.slug,
        sku: item.sku,
        categoryId: category.id,
        brandId: brand?.id ?? null,
        description: item.description,
        highlights: item.highlights,
        specs: item.specs,
        condition: item.condition,
        warrantyMonths: item.warrantyMonths,
        warrantyInfo: item.warrantyInfo,
        status: "ACTIVE",
        featured: false,
        source: "OWNED",
        supplierId: null,
        shippingClass: item.shippingClass,
        deliveryEstimateText: item.deliveryEstimateText,
        weightGrams: item.weightGrams,
        priceCents: item.priceCents,
        compareAtCents: item.compareAtCents ?? null,
        costCents: item.costCents,
        resellerCommissionPct: null,
        stock: item.stock,
        lowStockAt: 3,
        videoUrl: null,
        seoTitle: item.seoTitle,
        seoDescription: item.seoDescription,
        keywords: item.keywords,
        searchHint: item.brand ?? null,
        approvedAt: now,
        createdAt: existing?.createdAt ?? now,
      };

      const variantData = item.variants.map((v, i) => ({
        name: v.name,
        sku: v.sku,
        options: v.options,
        priceCents: v.priceCents,
        compareAtCents: v.compareAtCents ?? null,
        costCents: v.costCents,
        stock: v.stock,
        active: v.active,
        sortOrder: i,
        imageUrl: null,
      }));

      if (!existing) {
        const created = await db.product.create({
          data: {
            ...productData,
            images: { create: images },
            variants: { create: variantData },
          },
          select: { id: true },
        });
        importedProductIds.push(created.id);
        stats.productsCreated += 1;
      } else {
        await db.$transaction(async (tx) => {
          await tx.product.update({
            where: { id: existing.id },
            data: { ...productData, images: { deleteMany: {}, create: images } },
          });
          const keep = new Set(variantData.map((v) => v.sku));
          const stale = existing.variants.filter((v) => !keep.has(v.sku));
          if (stale.length) {
            await tx.productVariant.deleteMany({ where: { id: { in: stale.map((v) => v.id) } } });
          }
          for (const v of variantData) {
            const match = existing.variants.find((ev) => ev.sku === v.sku);
            if (match) {
              await tx.productVariant.update({ where: { id: match.id }, data: { ...v, productId: existing.id } });
            } else {
              await tx.productVariant.create({ data: { ...v, productId: existing.id } });
            }
          }
        });
        importedProductIds.push(existing.id);
        stats.productsUpdated += 1;
      }
      stats.variants += variantData.length;
      stats.images += images.length;
    }

    if (PRUNE) {
      // Remove LMM-* products that are no longer imported (e.g. cars, land, or delisted items).
      const removed = await db.product.deleteMany({
        where: { sku: { startsWith: "LMM-" }, id: { notIn: importedProductIds } },
      });
      stats.prunedProducts = removed.count;

      // Remove car-make brands left without products (and their logo files).
      const retiredBrands = await db.brand.findMany({
        where: { slug: { in: RETIRED_BRAND_SLUGS } },
        select: { id: true, slug: true, _count: { select: { products: true } } },
      });
      for (const brand of retiredBrands) {
        if (brand._count.products > 0) continue;
        await db.brand.delete({ where: { id: brand.id } });
        stats.prunedBrands += 1;
        for (const ext of ["webp", "png", "jpg", "jpeg"]) {
          const logoFile = path.join(BRAND_LOGO_DIR, `${brand.slug}.${ext}`);
          if (existsSync(logoFile)) unlinkSync(logoFile);
        }
      }

      // Remove retired car/land categories (children first), only once nothing references them.
      for (const slug of RETIRED_CATEGORY_SLUGS) {
        const category = await db.category.findUnique({
          where: { slug },
          select: { id: true, _count: { select: { products: true, children: true, brands: true } } },
        });
        if (category && category._count.products === 0 && category._count.children === 0 && category._count.brands === 0) {
          await db.category.delete({ where: { id: category.id } });
          stats.prunedCategories += 1;
        }
      }

      // Remove leftover category artwork for the retired departments.
      for (const file of ["cars.svg", "property-land.svg"]) {
        const art = path.join(CATEGORY_ART_DIR, file);
        if (existsSync(art)) unlinkSync(art);
      }
      if (existsSync(CATEGORY_ART_DIR) && readdirSync(CATEGORY_ART_DIR).length === 0) rmdirSync(CATEGORY_ART_DIR);

      log(
        `[db] pruned ${stats.prunedProducts} stale product(s), ${stats.prunedCategories} category(ies), ${stats.prunedBrands} brand(s)`,
      );
    }

    log(
      `[db] products: ${stats.productsCreated} created, ${stats.productsUpdated} updated, ${stats.productsSkipped} skipped · ${stats.variants} variants · ${stats.images} images · ${stats.brandsCreated} brands created`,
    );
  } finally {
    await db.$disconnect();
  }

  return stats;
}

// ─── Manifest + credits ──────────────────────────────────────────────────────

function writeManifest(catalog, logoResults) {
  mkdirSync(PRODUCT_IMG_DIR, { recursive: true });
  const products = catalog.map((item) => {
    const localImages = item.images.map((img) => img.local).filter((url) => existsSync(path.join(PRODUCT_IMG_DIR, url.replace("/products/lmm/", ""))));
    return {
      id: item.sourceId,
      slug: item.slug,
      name: item.name,
      sku: item.sku,
      priceKes: Math.round(item.priceCents / 100),
      category: item.categorySlug,
      brand: item.brand,
      sourceUrl: item.sourceUrl,
      images: localImages,
    };
  });
  const imageTotal = products.reduce((n, p) => n + p.images.length, 0);
  const manifest = {
    generatedAt: new Date().toISOString(),
    source: SITE,
    sourceApi: `${API}/products`,
    note: "Product photos and manufacturer brand logos belong to their respective owners. Used here for the CHAP demo catalogue — replace with licensed photography before a commercial launch.",
    totals: { products: products.length, images: imageTotal, brandLogos: logoResults?.length ?? 0 },
    brandLogos: (logoResults ?? []).map((l) => ({ brand: l.brand, local: l.local, source: l.source })),
    products,
  };
  writeFileSync(MANIFEST_FILE, JSON.stringify(manifest, null, 2));

  const credits = [
    "# Imported catalogue — Lipa Mdogo Mdogo (lipamdogomdogo.com)",
    "",
    `Imported from the public WooCommerce Store API at ${SITE} (${products.length} products, ${imageTotal} product images).`,
    "",
    "- Product pages: `https://lipamdogomdogo.com/product/<slug>/` — see `manifest.json` for the exact source URL and source image of every product.",
    "- Product photos were downloaded as 600×600 WebP thumbnails into `public/products/lmm/<slug>/`.",
    "- Manufacturer brand logos were downloaded into `public/brands/`.",
    "",
    "> Product names, logos and imagery are trademarks/copyright of their respective owners. They are used here to represent the products in the CHAP demo shop — confirm you have the right to use them, or replace them with your own licensed photography, before launching a commercial store.",
    "",
  ].join("\n");
  writeFileSync(CREDITS_FILE, credits);
}

/**
 * Apply the audited competitive price book (`prisma/price-book.json`) to the imported catalogue.
 * The source store's list price is a Lipa Mdogo Mdogo deposit for many products, so prices are
 * benchmarked against live Kenyan retail prices and stored per product/variant in the price book;
 * re-running the importer keeps those prices instead of reverting to source deposits.
 */
function applyPriceBook(catalog) {
  if (!existsSync(PRICE_BOOK_FILE)) return 0;
  const book = JSON.parse(readFileSync(PRICE_BOOK_FILE, "utf8"));
  const bySlug = new Map((book.products ?? []).filter((p) => p.kind === "LMM").map((p) => [p.slug, p]));
  let applied = 0;
  for (const item of catalog) {
    const entry = bySlug.get(item.slug);
    if (!entry) continue;
    item.priceCents = entry.priceCents;
    item.compareAtCents = entry.compareAtCents ?? null;
    item.costCents = entry.costCents;
    const vByName = new Map((entry.variants ?? []).map((v) => [v.name, v]));
    for (const v of item.variants) {
      const pv = vByName.get(v.name);
      if (!pv) continue;
      v.priceCents = pv.priceCents;
      v.compareAtCents = pv.compareAtCents ?? null;
      v.costCents = pv.costCents;
    }
    applied += 1;
  }
  return applied;
}

/**
 * Write the DB-ready catalogue snapshot (`prisma/lmm-catalog.json`).
 * `scripts/sync-lmm-catalog.mjs` applies it to a database without network access —
 * used by `vercel-build` so production/preview databases receive the catalogue.
 */
function writeSnapshot(catalog) {
  const brands = new Map();
  for (const item of catalog) {
    if (!item.brand || brands.has(item.brand)) continue;
    brands.set(item.brand, {
      name: item.brand,
      slug: slugify(item.brand),
      logoUrl: findBrandLogoLocal(item.brand),
      department: TOP_DEPARTMENT[item.categorySlug] ?? null,
    });
  }
  const snapshot = {
    generatedAt: new Date().toISOString(),
    source: SITE,
    note: "Generated by scripts/import-lipamdogomdogo.mjs. Applied to a database by scripts/sync-lmm-catalog.mjs (runs during vercel-build).",
    brands: [...brands.values()].sort((a, b) => a.name.localeCompare(b.name)),
    products: catalog.map((item) => ({
      sourceId: item.sourceId,
      slug: item.slug,
      sku: item.sku,
      name: item.name,
      categorySlug: item.categorySlug,
      brand: item.brand,
      description: item.description,
      highlights: item.highlights,
      specs: item.specs,
      condition: item.condition,
      warrantyMonths: item.warrantyMonths,
      warrantyInfo: item.warrantyInfo,
      shippingClass: item.shippingClass,
      weightGrams: item.weightGrams,
      deliveryEstimateText: item.deliveryEstimateText,
      priceCents: item.priceCents,
      compareAtCents: item.compareAtCents ?? null,
      costCents: item.costCents,
      stock: item.stock,
      seoTitle: item.seoTitle,
      seoDescription: item.seoDescription,
      keywords: item.keywords,
      variants: item.variants.map((v) => ({
        name: v.name,
        sku: v.sku,
        options: v.options,
        priceCents: v.priceCents,
        compareAtCents: v.compareAtCents ?? null,
        costCents: v.costCents,
        stock: v.stock,
        active: v.active,
        sortOrder: v.sortOrder,
      })),
      images: item.images.filter((img) => existsSync(img.dest)).map((img) => ({ url: img.local, alt: img.alt })),
    })),
  };
  writeFileSync(SNAPSHOT_FILE, JSON.stringify(snapshot, null, 2));
  return snapshot;
}

// ─── Main ────────────────────────────────────────────────────────────────────

async function main() {
  log("CHAP ⇐ lipamdogomdogo.com catalogue import");
  const { products: rawProducts, iphoneIds } = await loadCatalog();
  const sourceProducts = LIMIT > 0 ? rawProducts.slice(0, LIMIT) : rawProducts;
  log(`[catalog] ${sourceProducts.length} source products · ${iphoneIds.size} iPhone-category members`);

  const catalog = await buildCatalog(sourceProducts, iphoneIds);
  const priced = applyPriceBook(catalog);
  if (priced > 0) log(`[pricing] applied competitive price book to ${priced}/${catalog.length} products`);
  const brandsInUse = new Set(catalog.map((p) => p.brand).filter(Boolean));

  const categoryCount = {};
  for (const item of catalog) categoryCount[item.categorySlug] = (categoryCount[item.categorySlug] ?? 0) + 1;
  log(`[catalog] mapped ${catalog.length} products → ${Object.keys(categoryCount).length} categories`);
  for (const [slug, count] of Object.entries(categoryCount).sort((a, b) => b[1] - a[1])) {
    log(`  · ${String(count).padStart(3)} ${slug}`);
  }
  const imageCount = catalog.reduce((n, p) => n + p.images.length, 0);
  const variantCount = catalog.reduce((n, p) => n + p.variants.length, 0);
  log(`[catalog] ${imageCount} images · ${variantCount} variants · ${brandsInUse.size} brands: ${[...brandsInUse].sort().join(", ")}`);

  let logoResults = [];
  const sharp = await loadSharp();

  if (!SKIP_ASSETS) {
    log(`[assets] downloading product images${sharp ? " (WebP, ≤600px)" : ""}…`);
    const imgStats = await downloadProductImages(catalog, sharp);
    const pruned = LIMIT === 0 ? pruneStaleImageFiles(catalog) : 0;
    log(
      `[assets] done: ${imgStats.downloaded} downloaded, ${imgStats.optimized} optimised${
        imgStats.optimized ? ` (saved ${(imgStats.savedBytes / 1048576).toFixed(1)} MB)` : ""
      }, ${imgStats.skipped} already cached, ${imgStats.failed} failed · ${(imgStats.totalBytes / 1048576).toFixed(1)} MB on disk${
        pruned ? ` · removed ${pruned} stale file(s)` : ""
      }`,
    );
    log("[assets] downloading manufacturer brand logos…");
    logoResults = await downloadBrandLogos(brandsInUse, sharp);
  } else {
    logoResults = [...brandsInUse]
      .map((brand) => {
        const local = findBrandLogoLocal(brand);
        return local ? { brand, local, source: `${SITE}/wp-content/uploads/${BRAND_LOGO_SOURCES[brand] ?? ""}`, cached: true } : null;
      })
      .filter(Boolean);
  }

  let dbStats = null;
  if (!ASSETS_ONLY && !SKIP_DB) {
    log("[db] importing into CHAP database…");
    dbStats = await importToDb(catalog, logoResults);
  }

  writeManifest(catalog, logoResults);
  const snapshot = writeSnapshot(catalog);
  log(
    `[manifest] wrote public/products/lmm/manifest.json, CREDITS.md and prisma/lmm-catalog.json (${snapshot.products.length} products for DB sync)`,
  );

  const downloadedImgs = catalog.flatMap((p) => p.images).filter((img) => existsSync(img.dest)).length;
  log("");
  log("Summary");
  log(`  Products:        ${catalog.length}${dbStats ? ` (${dbStats.productsCreated} new, ${dbStats.productsUpdated} updated)` : ""}`);
  log(`  Product images:  ${downloadedImgs}/${imageCount} on disk`);
  log(`  Variants:        ${variantCount}`);
  log(`  Brands:          ${brandsInUse.size} in use · ${logoResults.length} logos downloaded`);
  log(`  Categories used: ${Object.keys(categoryCount).length}`);
  if (!dbStats && !ASSETS_ONLY && SKIP_DB) log("  (database import skipped with --skip-db)");
}

main().catch((err) => {
  console.error("\nImport failed:", err?.stack || err);
  process.exit(1);
});

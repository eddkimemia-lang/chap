// Generates static CHAP artwork (SVG placeholders, default banners and category/blog
// fallbacks) into /public with zero dependencies. Product-specific images are written
// by prisma/seed.ts. Colours follow the official chap.co.ke logo: royal blue + signal red.
// Run: npm run images
import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const pub = join(root, "public");

function write(rel, content) {
  const full = join(pub, rel);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
  console.log(`✓ public/${rel}`);
}

const FONT = `font-family="Inter, Segoe UI, Helvetica, Arial, sans-serif"`;
const BLUE = "#0044D0";
const BLUE_LIGHT = "#5A83F7";
const BLUE_PALE = "#8AA9FF";
const BLUE_DEEP = "#00206A";
const NAVY = "#0A0F1C";
const RED = "#FC1424";
const RED_TEXT = "#FF5A65";
const SLATE = "#64748B";

/** Stacked "chap.co.ke" wordmark (blue + red), baseline-aligned. */
function wordmark(x, y, size, { onDark = false } = {}) {
  const main = onDark ? "#FFFFFF" : BLUE;
  const dot = onDark ? RED_TEXT : RED;
  const edge = onDark ? "#CBD5E1" : "#334155";
  const weight = 900;
  const fs = size;
  // Approximate advance widths: chap ≈ 2.05em, .co.ke ≈ 2.75em
  const chap = `chap`;
  const rest = `.co.ke`;
  return `<text x="${x}" y="${y}" ${FONT} font-size="${fs}" font-weight="${weight}" letter-spacing="-0.01em"><tspan fill="${edge}">${chap}</tspan><tspan fill="${dot}">${rest}</tspan></text>`;
}

// ── Product placeholder (800×800) ────────────────────────────────────────────
write(
  "products/placeholder.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
  <rect width="800" height="800" fill="#F1F5F9"/>
  <rect x="0" y="0" width="800" height="8" fill="${BLUE}"/>
  <rect x="740" y="0" width="60" height="8" fill="${RED}"/>
  <g transform="translate(400 392)" text-anchor="middle">
    <text y="0" ${FONT} font-size="88" font-weight="900" letter-spacing="-0.02em"><tspan fill="${BLUE}">chap</tspan><tspan fill="${RED}">.co.ke</tspan></text>
    <text y="56" ${FONT} font-size="20" font-weight="700" fill="${SLATE}" letter-spacing="5">SUPER DEALS</text>
  </g>
  <text x="400" y="728" text-anchor="middle" ${FONT} font-size="20" font-weight="500" fill="#94A3B8">Product image coming soon</text>
</svg>`
);

// ── Category placeholder (600×450) ───────────────────────────────────────────
write(
  "categories/placeholder.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450" width="600" height="450">
  <rect width="600" height="450" fill="${NAVY}"/>
  <rect x="0" y="0" width="470" height="8" fill="${BLUE}"/>
  <rect x="470" y="0" width="130" height="8" fill="${RED}"/>
  <text x="44" y="212" ${FONT} font-size="34" font-weight="900" fill="#FFFFFF">Shop by category</text>
  <text x="44" y="246" ${FONT} font-size="15" font-weight="600" fill="${BLUE_PALE}" letter-spacing="3">CHAP SUPER DEALS</text>
  <text x="44" y="392" ${FONT} font-size="24" font-weight="900"><tspan fill="#FFFFFF">chap</tspan><tspan fill="${RED_TEXT}">.co.ke</tspan></text>
</svg>`
);

// ── Blog default cover (1200×630) ────────────────────────────────────────────
write(
  "banners/blog-default.svg",
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1200 630" width="1200" height="630">
  <rect width="1200" height="630" fill="${NAVY}"/>
  <rect x="0" y="0" width="960" height="10" fill="${BLUE}"/>
  <rect x="960" y="0" width="240" height="10" fill="${RED}"/>
  <rect x="80" y="92" width="56" height="4" fill="${BLUE_LIGHT}"/>
  <text x="80" y="132" ${FONT} font-size="19" font-weight="800" fill="${BLUE_PALE}" letter-spacing="4">CHAP GUIDE</text>
  <text x="80" y="292" ${FONT} font-size="82" font-weight="900" fill="#FFFFFF">Super Deals.</text>
  <text x="80" y="384" ${FONT} font-size="82" font-weight="900" fill="${RED_TEXT}">Smart Shopping.</text>
  <text x="80" y="452" ${FONT} font-size="25" font-weight="500" fill="#CBD5E1">Buying guides, comparisons and deal announcements for Kenya.</text>
  <rect x="80" y="512" width="1040" height="1" fill="#1E293B"/>
  ${wordmark(80, 566, 40, { onDark: true })}
  <text x="1120" y="566" text-anchor="end" ${FONT} font-size="19" font-weight="600" fill="#94A3B8">chap.co.ke</text>
</svg>`
);

// ── Hero / campaign / strip banners ──────────────────────────────────────────
const heroes = [
  {
    file: "hero-super-deals.svg",
    bg: BLUE_DEEP,
    accent: RED_TEXT,
    bar: RED,
    eyebrow: "CHAP SUPER DEALS",
    line1: "Super Deals.",
    line2: "Smart Shopping.",
    sub: "Limited-time prices on electronics, home & fashion — delivered across all 47 counties.",
  },
  {
    file: "hero-weekend-flash.svg",
    bg: NAVY,
    accent: RED_TEXT,
    bar: BLUE,
    eyebrow: "WEEKEND FLASH SALE",
    line1: "48 hours.",
    line2: "Serious savings.",
    sub: "Flash prices on laptops, phones and home essentials. When the countdown ends, so do the deals.",
  },
  {
    file: "hero-payday.svg",
    bg: BLUE,
    accent: "#FFFFFF",
    bar: RED,
    eyebrow: "PAYDAY DEALS",
    line1: "It's payday.",
    line2: "Treat yourself.",
    sub: "Payday-only offers on the brands you love, with M-Pesa checkout in seconds.",
  },
  {
    file: "strip-mpesa.svg",
    bg: NAVY,
    accent: BLUE_PALE,
    bar: BLUE,
    eyebrow: "SECURE CHECKOUT",
    line1: "Pay with M-Pesa.",
    line2: "In seconds.",
    sub: "Verified STK Push payments — plus cash on delivery in approved zones.",
    strip: true,
  },
  {
    file: "strip-suppliers.svg",
    bg: BLUE_DEEP,
    accent: RED_TEXT,
    bar: RED,
    eyebrow: "SELL WITH CHAP",
    line1: "Grow your business.",
    line2: "We handle the rest.",
    sub: "Join verified suppliers reaching customers in every Kenyan county.",
    strip: true,
  },
];

for (const h of heroes) {
  const H = h.strip ? 320 : 700;
  const big = h.strip ? 54 : 86;
  write(
    `banners/${h.file}`,
    `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 ${H}" width="1600" height="${H}">
  <rect width="1600" height="${H}" fill="${h.bg}"/>
  <rect x="0" y="0" width="1280" height="8" fill="${BLUE_LIGHT}"/>
  <rect x="1280" y="0" width="320" height="8" fill="${h.bar}"/>
  <rect x="84" y="${h.strip ? 46 : 86}" width="4" height="${h.strip ? 26 : 30}" fill="${h.accent}"/>
  <text x="104" y="${h.strip ? 68 : 108}" ${FONT} font-size="21" font-weight="800" fill="${h.accent}" letter-spacing="3">${h.eyebrow}</text>
  <text x="84" y="${h.strip ? 176 : 282}" ${FONT} font-size="${big}" font-weight="900" fill="#FFFFFF">${h.line1}</text>
  <text x="84" y="${h.strip ? 240 : 392}" ${FONT} font-size="${big}" font-weight="900" fill="${h.accent}">${h.line2}</text>
  ${h.strip ? "" : `<text x="84" y="${h.strip ? 300 : 470}" ${FONT} font-size="27" font-weight="500" fill="#CBD5E1">${h.sub}</text>`}
  ${
    h.strip
      ? `<text x="1516" y="${H - 84}" text-anchor="end" ${FONT} font-size="26" font-weight="900"><tspan fill="#FFFFFF">chap</tspan><tspan fill="${RED_TEXT}">.co.ke</tspan></text>`
      : `<text x="1516" y="${H - 78}" text-anchor="end" ${FONT} font-size="34" font-weight="900" fill="#FFFFFF" opacity=".9">chap<tspan fill="${h.accent}">.co.ke</tspan></text>`
  }
</svg>`
  );
}

console.log("Done. Static artwork generated under public/.");

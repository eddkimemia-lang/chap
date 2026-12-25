/* eslint-disable no-console */
/**
 * CHAP database seed — realistic Kenyan demo data for every module.
 *
 * Usage (after DATABASE_URL is configured and migrations are applied):
 *   npm run db:deploy   (or: npx prisma migrate deploy)
 *   npm run db:seed
 *
 * The seed is idempotent: it clears all tables first, then recreates everything.
 * It also writes branded SVG product/category artwork into /public.
 */
import { PrismaClient, type Prisma, type Role, type ProductStatus, type OrderStatus, type PaymentStatus, type SubOrderStatus, type CommissionStatus, type SettlementStatus, type RefundStatus } from "@prisma/client";
import { randomBytes, randomInt, scryptSync } from "node:crypto";
import { existsSync, mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import {
  BLOG_POSTS,
  BRANDS,
  CATEGORY_TREE,
  FAQS,
  KENYA_ZONES,
  PICKUP_POINTS,
  PRODUCTS,
  type Glyph,
  type SeedCategory,
  type SeedProduct,
} from "./seed-data";

const db = new PrismaClient();
const NOW = new Date();
const k = (kes: number) => Math.round(kes * 100);
const HOUR = 3_600_000;
const DAY = 24 * HOUR;
const hoursAgo = (h: number) => new Date(NOW.getTime() - h * HOUR);
const daysAgo = (d: number, hour = 10) => {
  const x = new Date(NOW.getTime() - d * DAY);
  x.setHours(hour, 0, 0, 0);
  return x;
};
const hoursFromNow = (h: number) => new Date(NOW.getTime() + h * HOUR);

function hashPassword(password: string): string {
  const salt = randomBytes(16).toString("hex");
  const key = scryptSync(password, salt, 64);
  return `scrypt$${salt}$${key.toString("hex")}`;
}

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
function randomCode(length = 6): string {
  const bytes = randomBytes(length);
  let out = "";
  for (let i = 0; i < length; i++) out += ALPHABET[bytes[i] % ALPHABET.length];
  return out;
}
function slugify(input: string): string {
  return input.toLowerCase().normalize("NFKD").replace(/[^\w\s-]/g, "").trim().replace(/[\s_-]+/g, "-").replace(/^-+|-+$/g, "");
}
function pick<T>(arr: T[]): T {
  return arr[randomInt(0, arr.length)];
}

const PUBLIC_DIR = join(process.cwd(), "public");
function writePublic(rel: string, content: string) {
  const full = join(PUBLIC_DIR, rel);
  mkdirSync(dirname(full), { recursive: true });
  writeFileSync(full, content);
}
/**
 * Prefer a real photo from `public/<kind>/real/<slug>.jpg` when it has been downloaded
 * (`npm run images:real` for products, `npm run images:categories` for categories);
 * otherwise fall back to the generated SVG artwork in `public/<kind>/<slug>.svg`.
 */
function imageFor(kind: "products" | "categories", slug: string, fallbackSvg: string): string {
  return existsSync(join(PUBLIC_DIR, kind, "real", `${slug}.jpg`)) ? `/${kind}/real/${slug}.jpg` : fallbackSvg;
}

// ─── SVG artwork ─────────────────────────────────────────────────────────────

const FONT = `font-family="Inter, Segoe UI, Helvetica, Arial, sans-serif"`;

function glyphSvg(glyph: Glyph): string {
  const s = `fill="none" stroke="#ffffff" stroke-width="9" stroke-linecap="round" stroke-linejoin="round"`;
  switch (glyph) {
    case "phone":
      return `<rect x="72" y="8" width="96" height="204" rx="24" ${s}/><rect x="88" y="38" width="64" height="126" rx="8" fill="#ffffff" opacity=".22"/><circle cx="120" cy="188" r="8" fill="#ffffff"/>`;
    case "laptop":
      return `<rect x="34" y="22" width="172" height="118" rx="12" ${s}/><rect x="52" y="40" width="136" height="82" rx="6" fill="#ffffff" opacity=".18"/><path d="M10 168 H230 L210 198 H30 Z" fill="#ffffff" opacity=".92"/>`;
    case "tv":
      return `<rect x="18" y="24" width="204" height="128" rx="12" ${s}/><rect x="36" y="42" width="168" height="92" rx="6" fill="#ffffff" opacity=".18"/><path d="M120 152 V186 M78 200 H162" ${s}/><circle cx="188" cy="168" r="6" fill="#ffffff"/>`;
    case "fridge":
      return `<rect x="58" y="8" width="124" height="204" rx="18" ${s}/><path d="M58 86 H182" ${s}/><path d="M80 40 V66 M80 110 V150" ${s}/>`;
    case "kitchen":
      return `<rect x="50" y="86" width="140" height="104" rx="18" ${s}/><path d="M40 86 H200" ${s}/><path d="M104 60 H136 M120 38 V60" ${s}/><path d="M34 120 H50 M190 120 H206" ${s}/><path d="M92 180 C96 160 104 160 108 180 M132 180 C136 160 144 160 148 180" stroke="#ffffff" stroke-width="7" fill="none" stroke-linecap="round"/>`;
    case "sneaker":
      return `<path d="M16 154 C42 132 70 136 98 112 L126 78 L156 106 C182 118 208 124 230 146 L230 172 H16 Z" fill="#ffffff" opacity=".92"/><path d="M74 130 L98 148 M98 112 L124 136 M124 96 L148 120" stroke="#ffffff" stroke-width="7" opacity=".5"/><path d="M16 172 H230" stroke="#ffffff" stroke-width="9" stroke-linecap="round"/>`;
    case "bag":
      return `<rect x="46" y="74" width="148" height="132" rx="24" ${s}/><path d="M84 74 C84 20 156 20 156 74" ${s}/><path d="M46 122 C90 144 150 144 194 122" ${s}/>`;
    case "shield":
      return `<path d="M120 10 L206 44 V112 C206 164 170 196 120 212 C70 196 34 164 34 112 V44 Z" ${s}/><path d="M134 62 L88 122 H116 L106 168 L154 104 H126 Z" fill="#ffffff"/>`;
    case "office":
      return `<rect x="22" y="66" width="196" height="132" rx="20" ${s}/><rect x="88" y="36" width="64" height="30" rx="10" ${s}/><path d="M22 122 H218" ${s}/><rect x="108" y="112" width="24" height="20" rx="5" fill="#ffffff"/>`;
    case "game":
      return `<path d="M62 66 H178 C212 66 230 108 228 150 C226 188 196 200 176 174 L158 148 H82 L64 174 C44 200 14 188 12 150 C10 108 28 66 62 66 Z" ${s}/><path d="M66 108 V140 M50 124 H82" ${s}/><circle cx="160" cy="112" r="7" fill="#ffffff"/><circle cx="180" cy="132" r="7" fill="#ffffff"/>`;
    case "beauty":
      return `<rect x="86" y="76" width="68" height="130" rx="18" ${s}/><rect x="104" y="44" width="32" height="32" ${s}/><rect x="96" y="20" width="48" height="24" rx="8" fill="#ffffff" opacity=".9"/><path d="M188 48 L194 66 L212 72 L194 78 L188 96 L182 78 L164 72 L182 66 Z" fill="#ffffff"/>`;
    case "sport":
      return `<rect x="52" y="98" width="136" height="24" rx="10" ${s}/><rect x="24" y="66" width="30" height="88" rx="10" ${s}/><rect x="186" y="66" width="30" height="88" rx="10" ${s}/><rect x="6" y="80" width="20" height="60" rx="8" fill="#ffffff" opacity=".85"/><rect x="214" y="80" width="20" height="60" rx="8" fill="#ffffff" opacity=".85"/>`;
    default:
      return `<rect x="24" y="24" width="84" height="84" rx="20" fill="#ffffff" opacity=".9"/><rect x="132" y="24" width="84" height="84" rx="20" ${s}/><rect x="24" y="132" width="84" height="84" rx="20" ${s}/><rect x="132" y="132" width="84" height="84" rx="42" fill="#ffffff" opacity=".9"/>`;
  }
}

function wrapLines(text: string, max: number, maxLines: number): string[] {
  const words = text.split(/\s+/);
  const lines: string[] = [];
  let cur = "";
  for (const w of words) {
    if ((cur ? `${cur} ${w}` : w).length > max) {
      if (cur) lines.push(cur);
      cur = w;
    } else {
      cur = cur ? `${cur} ${w}` : w;
    }
  }
  if (cur) lines.push(cur);
  if (lines.length > maxLines) {
    const kept = lines.slice(0, maxLines);
    kept[maxLines - 1] = `${kept[maxLines - 1].replace(/[\s,.-]+$/, "")}…`;
    return kept;
  }
  return lines;
}

function writeProductArt(p: SeedProduct, meta: SeedCategory) {
  const [c1, c2] = meta.palette;
  const lines = wrapLines(p.name, 26, 2);
  const nameSvg = lines
    .map((l, i) => `<text x="56" y="${648 + i * 50}" ${FONT} font-size="40" font-weight="900" fill="#ffffff">${escapeXml(l)}</text>`)
    .join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 800" width="800" height="800">
  <defs>
    <linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>
    <radialGradient id="glow" cx=".78" cy=".2" r=".55"><stop offset="0" stop-color="${meta.accent}" stop-opacity=".55"/><stop offset="1" stop-color="${meta.accent}" stop-opacity="0"/></radialGradient>
  </defs>
  <rect width="800" height="800" fill="url(#bg)"/>
  <rect width="800" height="800" fill="url(#glow)"/>
  <circle cx="668" cy="112" r="170" fill="#ffffff" opacity=".07"/>
  <circle cx="110" cy="670" r="220" fill="#ffffff" opacity=".05"/>
  <g transform="translate(230 120) scale(1.42)" opacity=".96">${glyphSvg(meta.glyph)}</g>
  <text x="56" y="560" ${FONT} font-size="24" font-weight="800" fill="${meta.accent}" letter-spacing="5">${escapeXml(p.brand.toUpperCase())}</text>
  ${nameSvg}
  <rect x="56" y="720" width="96" height="9" rx="4.5" fill="${meta.accent}"/>
  <text x="744" y="732" text-anchor="end" ${FONT} font-size="25" font-weight="900" fill="#ffffff" opacity=".82">CHAP<tspan fill="${meta.accent}">.</tspan></text>
</svg>`;
  writePublic(`products/${p.slug}.svg`, svg);
}

function writeCategoryArt(c: SeedCategory) {
  const [c1, c2] = c.palette;
  const name = wrapLines(c.name, 20, 2);
  const nameSvg = name.map((l, i) => `<text x="300" y="${332 + i * 42}" text-anchor="middle" ${FONT} font-size="34" font-weight="900" fill="#ffffff">${escapeXml(l)}</text>`).join("");
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 450" width="600" height="450">
  <defs><linearGradient id="bg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${c1}"/><stop offset="1" stop-color="${c2}"/></linearGradient>
  <radialGradient id="glow" cx=".85" cy=".15" r=".6"><stop offset="0" stop-color="${c.accent}" stop-opacity=".5"/><stop offset="1" stop-color="${c.accent}" stop-opacity="0"/></radialGradient></defs>
  <rect width="600" height="450" fill="url(#bg)"/>
  <rect width="600" height="450" fill="url(#glow)"/>
  <circle cx="80" cy="400" r="130" fill="#ffffff" opacity=".06"/>
  <g transform="translate(170 34) scale(1.05)">${glyphSvg(c.glyph)}</g>
  ${nameSvg}
</svg>`;
  writePublic(`categories/${c.slug}.svg`, svg);
}

function escapeXml(s: string): string {
  return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");
}

// ─── Static definitions ──────────────────────────────────────────────────────

const PASSWORDS = {
  admin: "Admin@2026",
  staff: "Staff@2026",
  customer: "Customer@2026",
  supplier: "Supplier@2026",
  reseller: "Reseller@2026",
};

const SETTINGS = {
  whatsappNumber: "254729396174",
  supportPhone: "+254 729 396 174",
  supportEmail: "support@chap.co.ke",
  codEnabled: true,
  codMaxCents: k(50000),
  codHighRiskCents: k(15000),
  lipaMdogoEnabled: true,
  lipaMdogoDepositPct: 30,
  lipaMdogoInterestPct: 10,
  lipaMdogoMaxCents: k(300000),
  returnWindowDays: 7,
  resellerMinPayoutCents: k(1000),
  welcomeDiscountPct: 10,
  welcomeMinSubtotalCents: k(2000),
  welcomeMaxDiscountCents: k(1000),
  welcomeCouponDays: 30,
  referralEnabled: true,
  referralFriendDiscountPct: 15,
  referralRewardCents: k(500),
  referralRewardMinSpendCents: k(2000),
  referralRewardExpiryDays: 60,
  pointsPerKes100: 1,
  loyaltyPointValueCents: 100,
  loyaltyMaxRedeemPct: 20,
  tierPlusCents: k(50000),
  tierVipCents: k(200000),
  plusEarnMultiplier: 1.25,
  vipEarnMultiplier: 1.5,
  defaultResellerCommissionPct: 4,
  paymentFeePct: 1.5,
  deliverySubsidyCents: k(150),
  lowMarginPct: 8,
  freeDeliveryThresholdCents: k(10000),
  supplierFulfilmentDeadlineHours: 48,
  autoApproveReviews: false,
  resellerCookieDays: 30,
  heroAutoplay: true,
};

const TABLES = [
  "notification",
  "loyaltyTransaction",
  "loyaltyAccount",
  "refund",
  "shipment",
  "resellerCommission",
  "resellerClick",
  "supplierSettlement",
  "payout",
  "payment",
  "orderItem",
  "subOrder",
  "order",
  "cartItem",
  "cart",
  "review",
  "wishlistItem",
  "couponRedemption",
  "coupon",
  "campaignProduct",
  "campaign",
  "bundleItem",
  "bundle",
  "productAssociation",
  "supplierOffer",
  "inventoryItem",
  "warehouse",
  "productVariant",
  "productImage",
  "product",
  "supplierDocument",
  "supplier",
  "reseller",
  "ticketMessage",
  "supportTicket",
  "quoteRequest",
  "newsletterSubscriber",
  "banner",
  "blogPost",
  "fAQ",
  "contentPage",
  "pickupPoint",
  "deliveryZone",
  "analyticsEvent",
  "searchLog",
  "auditLog",
  "session",
  "user",
  "category",
  "brand",
  "setting",
];

async function clearDatabase() {
  for (const table of TABLES) {
    await (db as unknown as Record<string, { deleteMany: () => Promise<unknown> }>)[table].deleteMany();
  }
}

// ─── Seed ────────────────────────────────────────────────────────────────────

async function main() {
  console.log("🌱 Seeding CHAP database…");
  await clearDatabase();

  // ── Settings ────────────────────────────────────────────────────────────────
  await db.setting.create({ data: { key: "store", value: SETTINGS } });

  // ── Users ───────────────────────────────────────────────────────────────────
  type U = { id: string; name: string; email: string; phone: string };
  const users: Record<string, U> = {};
  async function addUser(key: string, name: string, email: string, phone: string, role: Role, password: string, createdAt = daysAgo(90)) {
    const created = await db.user.create({
      data: { name, email, phone, role, passwordHash: hashPassword(password), emailVerifiedAt: createdAt, lastLoginAt: daysAgo(1, 8), createdAt },
      select: { id: true, name: true, email: true, phone: true },
    });
    users[key] = { id: created.id, name: created.name, email: created.email, phone: created.phone ?? "" };
    return users[key];
  }

  const admin = await addUser("admin", "Amina Mwangi", "admin@chap.co.ke", "0700000001", "SUPER_ADMIN", PASSWORDS.admin);
  const ops = await addUser("ops", "Brian Kariuki", "ops@chap.co.ke", "0700000002", "OPS_MANAGER", PASSWORDS.staff);
  const pm = await addUser("pm", "Cynthia Wambui", "products@chap.co.ke", "0700000003", "PRODUCT_MANAGER", PASSWORDS.staff);
  const finance = await addUser("finance", "Peter Njoroge", "finance@chap.co.ke", "0700000004", "FINANCE_MANAGER", PASSWORDS.staff);
  const support = await addUser("support", "Diana Achieng", "support@chap.co.ke", "0700000005", "SUPPORT", PASSWORDS.staff);

  const supUserSokoni = await addUser("u_sokoni", "Brian Otieno", "orders@sokonited.co.ke", "0711000001", "SUPPLIER", PASSWORDS.supplier);
  const supUserMavuno = await addUser("u_mavuno", "Grace Njeri", "sales@mavunohome.co.ke", "0711000002", "SUPPLIER", PASSWORDS.supplier);
  const supUserKicks = await addUser("u_kicks", "Yusuf Hassan", "orders@kicks254.co.ke", "0711000003", "SUPPLIER", PASSWORDS.supplier);
  const supUserPixel = await addUser("u_pixel", "Kevin Mutua", "hello@pixelpoint.co.ke", "0711000004", "SUPPLIER", PASSWORDS.supplier);
  const supUserZawadi = await addUser("u_zawadi", "Lilian Auma", "orders@zawadibeauty.co.ke", "0711000005", "SUPPLIER", PASSWORDS.supplier, daysAgo(3));

  const custJohn = await addUser("john", "John Kamau", "john.kamau@gmail.com", "0722000001", "CUSTOMER", PASSWORDS.customer);
  const custGrace = await addUser("grace", "Grace Achieng", "grace.achieng@gmail.com", "0722000002", "CUSTOMER", PASSWORDS.customer);
  const custDavid = await addUser("david", "David Mutua", "david.mutua@yahoo.com", "0722000003", "CUSTOMER", PASSWORDS.customer);
  const custFatuma = await addUser("fatuma", "Fatuma Ali", "fatuma.ali@gmail.com", "0722000004", "CUSTOMER", PASSWORDS.customer);
  const custSamuel = await addUser("samuel", "Samuel Kiprop", "samuel.kiprop@gmail.com", "0722000005", "CUSTOMER", PASSWORDS.customer);
  const custMercy = await addUser("mercy", "Mercy Wanjiru", "mercy.wanjiru@gmail.com", "0722000006", "CUSTOMER", PASSWORDS.customer);

  const resUserGrace = await addUser("u_res_grace", "Grace Wanjiku", "grace.wanjiku.reseller@gmail.com", "0733000001", "RESELLER", PASSWORDS.reseller);
  const resUserKelvin = await addUser("u_res_kelvin", "Kelvin Omondi", "kelvin.omondi@gmail.com", "0733000002", "RESELLER", PASSWORDS.reseller);
  const resUserAmina = await addUser("u_res_amina", "Amina Hassan", "amina.hassan@gmail.com", "0733000003", "RESELLER", PASSWORDS.reseller);
  const resUserDennis = await addUser("u_res_dennis", "Dennis Kiprop", "dennis.kiprop@gmail.com", "0733000004", "RESELLER", PASSWORDS.reseller, daysAgo(2));

  // ── Categories ──────────────────────────────────────────────────────────────
  const catIds: Record<string, string> = {};
  const topMeta: Record<string, SeedCategory> = {};
  const parentSlugFor: Record<string, string> = {};

  for (const [i, c] of CATEGORY_TREE.entries()) {
    writeCategoryArt(c);
    const parent = await db.category.create({
      data: {
        name: c.name,
        slug: c.slug,
        description: c.description,
        imageUrl: imageFor("categories", c.slug, `/categories/${c.slug}.svg`),
        icon: c.icon,
        sortOrder: i,
        active: true,
        minMarginPct: c.minMarginPct,
        seoTitle: `${c.name} — Best Prices in Kenya | CHAP`,
        seoDescription: c.description,
      },
    });
    catIds[c.slug] = parent.id;
    topMeta[c.slug] = c;
    parentSlugFor[c.slug] = c.slug;
    for (const [j, ch] of (c.children ?? []).entries()) {
      const child = await db.category.create({
        data: {
          name: ch.name,
          slug: ch.slug,
          parentId: parent.id,
          imageUrl: imageFor("categories", ch.slug, `/categories/${c.slug}.svg`),
          icon: c.icon,
          sortOrder: j,
          active: true,
          minMarginPct: c.minMarginPct,
          seoDescription: `${ch.name} at CHAP Super Deals — ${c.description}`,
        },
      });
      catIds[ch.slug] = child.id;
      parentSlugFor[ch.slug] = c.slug;
    }
  }

  // ── Brands ──────────────────────────────────────────────────────────────────
  const brandIds: Record<string, string> = {};
  for (const b of BRANDS) {
    const brand = await db.brand.create({
      data: { name: b.name, slug: slugify(b.name), categoryId: catIds[b.category] ?? null, description: `Shop ${b.name} products at CHAP Super Deals.` },
    });
    brandIds[b.name] = brand.id;
  }

  // ── Warehouses ──────────────────────────────────────────────────────────────
  const whNairobi = await db.warehouse.create({ data: { name: "CHAP Nairobi Hub", county: "Nairobi", town: "Industrial Area", address: "Lusaka Road, Warehouse 4B" } });
  const whMombasa = await db.warehouse.create({ data: { name: "CHAP Mombasa Depot", county: "Mombasa", town: "Changamwe", address: "Miritini Container Depot, Gate 2" } });

  // ── Suppliers ───────────────────────────────────────────────────────────────
  const supplierIds: Record<string, string> = {};
  const supplierDefs: {
    key: string;
    userId: string;
    businessName: string;
    contactPerson: string;
    phone: string;
    email: string;
    location: string;
    regNumber: string;
    kraPin: string;
    categories: string[];
    payoutMethod: "MPESA" | "BANK";
    payoutDetails: string;
    status: "PENDING" | "APPROVED" | "SUSPENDED" | "REJECTED";
    commissionPct: number | null;
    plan: "FREE" | "BASIC" | "PREMIUM";
    fulfilmentScore: number;
    onTimeRate: number;
    rating: number;
    notes?: string;
  }[] = [
    {
      key: "sokoni",
      userId: supUserSokoni.id,
      businessName: "Sokoni Tech Distributors",
      contactPerson: "Brian Otieno",
      phone: "0711000001",
      email: "orders@sokonited.co.ke",
      location: "Kariokor, Nairobi",
      regNumber: "PVT-8KJ3L9",
      kraPin: "P051234567X",
      categories: ["Phones & Tablets", "Laptops & Computers", "TVs & Electronics"],
      payoutMethod: "MPESA",
      payoutDetails: "0711000001 (M-Pesa)",
      status: "APPROVED",
      commissionPct: 4,
      plan: "PREMIUM",
      fulfilmentScore: 91,
      onTimeRate: 94,
      rating: 4.6,
      notes: "Reliable electronics distributor. Priority restocks on HP and Samsung lines.",
    },
    {
      key: "mavuno",
      userId: supUserMavuno.id,
      businessName: "Mavuno Home & Living",
      contactPerson: "Grace Njeri",
      phone: "0711000002",
      email: "sales@mavunohome.co.ke",
      location: "Nakuru Town",
      regNumber: "PVT-3MN7Q2",
      kraPin: "P052345678Y",
      categories: ["Home Appliances", "Kitchen & Dining", "Smart Home & Security"],
      payoutMethod: "MPESA",
      payoutDetails: "0711000002 (M-Pesa)",
      status: "APPROVED",
      commissionPct: 6,
      plan: "BASIC",
      fulfilmentScore: 84,
      onTimeRate: 89,
      rating: 4.4,
    },
    {
      key: "kicks254",
      userId: supUserKicks.id,
      businessName: "Kicks254 Streetwear",
      contactPerson: "Yusuf Hassan",
      phone: "0711000003",
      email: "orders@kicks254.co.ke",
      location: "Nyali, Mombasa",
      regNumber: "PVT-6TR2B8",
      kraPin: "P053456789Z",
      categories: ["Sneakers & Footwear", "Fashion & Accessories"],
      payoutMethod: "BANK",
      payoutDetails: "Equity Bank · 0170 2918 4472 · Kicks254 Ltd",
      status: "APPROVED",
      commissionPct: 5,
      plan: "BASIC",
      fulfilmentScore: 88,
      onTimeRate: 90,
      rating: 4.5,
    },
    {
      key: "pixelpoint",
      userId: supUserPixel.id,
      businessName: "PixelPoint Gaming",
      contactPerson: "Kevin Mutua",
      phone: "0711000004",
      email: "hello@pixelpoint.co.ke",
      location: "Ngong Road, Nairobi",
      regNumber: "PVT-2WD5P1",
      kraPin: "P054567890W",
      categories: ["Gaming & Entertainment", "Office & Productivity"],
      payoutMethod: "MPESA",
      payoutDetails: "0711000004 (M-Pesa)",
      status: "APPROVED",
      commissionPct: 5,
      plan: "FREE",
      fulfilmentScore: 79,
      onTimeRate: 85,
      rating: 4.2,
    },
    {
      key: "zawadi",
      userId: supUserZawadi.id,
      businessName: "Zawadi Beauty Hub",
      contactPerson: "Lilian Auma",
      phone: "0711000005",
      email: "orders@zawadibeauty.co.ke",
      location: "Kisumu CBD",
      regNumber: "PVT-9PL4C6",
      kraPin: "P055678901V",
      categories: ["Beauty & Personal Care", "Sports & Outdoor"],
      payoutMethod: "MPESA",
      payoutDetails: "0711000005 (M-Pesa)",
      status: "PENDING",
      commissionPct: null,
      plan: "FREE",
      fulfilmentScore: 0,
      onTimeRate: 0,
      rating: 0,
    },
  ];

  for (const s of supplierDefs) {
    const created = await db.supplier.create({
      data: {
        userId: s.userId,
        businessName: s.businessName,
        contactPerson: s.contactPerson,
        phone: s.phone,
        email: s.email,
        location: s.location,
        regNumber: s.regNumber,
        kraPin: s.kraPin,
        categories: s.categories,
        fulfilmentCapacityPerDay: s.key === "sokoni" ? 60 : 25,
        returnPolicyDays: 7,
        payoutMethod: s.payoutMethod,
        payoutDetails: s.payoutDetails,
        status: s.status,
        verifiedAt: s.status === "APPROVED" ? daysAgo(60) : null,
        rating: s.rating,
        onTimeRate: s.onTimeRate,
        fulfilmentScore: s.fulfilmentScore,
        commissionPct: s.commissionPct,
        plan: s.plan,
        planExpiresAt: s.plan === "FREE" ? null : daysAgo(-60),
        notes: s.notes ?? null,
        createdAt: s.status === "PENDING" ? daysAgo(2) : daysAgo(75),
      },
    });
    supplierIds[s.key] = created.id;
    if (s.status === "PENDING") {
      await db.supplierDocument.createMany({
        data: [
          { supplierId: created.id, name: "Certificate of Incorporation", url: "/uploads/sample-certificate.pdf", status: "pending" },
          { supplierId: created.id, name: "KRA PIN Certificate", url: "/uploads/sample-kra.pdf", status: "pending" },
        ],
      });
    }
  }

  // ── Products ────────────────────────────────────────────────────────────────
  type ProdRef = {
    id: string;
    name: string;
    slug: string;
    sku: string;
    priceCents: number;
    costCents: number;
    imageUrl: string;
    supplierId: string | null;
    resellerPct: number | null;
    stock: number;
    variants: { id: string; name: string; sku: string; priceCents: number; costCents: number; stock: number }[];
  };
  const prod: Record<string, ProdRef> = {};
  let productIndex = 0;

  for (const p of PRODUCTS) {
    const topSlug = parentSlugFor[p.cat];
    const meta = topMeta[topSlug];
    writeProductArt(p, meta);

    const variants = p.variants ?? [];
    const priceCents = variants.length ? Math.min(...variants.map((v) => k(v.price ?? p.price))) : k(p.price);
    const costCents = variants.length ? Math.min(...variants.map((v) => k(v.cost ?? p.cost))) : k(p.cost);
    const stock = variants.length ? variants.reduce((s, v) => s + v.stock, 0) : (p.stock ?? 0);
    const compareCents = variants.length ? k(Math.max(...variants.map((v) => v.compare ?? v.price ?? p.compare ?? p.price))) : p.compare ? k(p.compare) : null;
    const source = p.source ?? "OWNED";
    const supplierId = source === "SUPPLIER" && p.supplier ? supplierIds[p.supplier] : null;
    const status: ProductStatus = p.status ?? "ACTIVE";
    const sku = `CHAP-${randomCode(6)}`;
    const imageUrl = imageFor("products", p.slug, `/products/${p.slug}.svg`);
    const warranty = p.warranty ?? 0;

    const created = await db.product.create({
      data: {
        name: p.name,
        slug: p.slug,
        sku,
        categoryId: catIds[p.cat],
        brandId: brandIds[p.brand] ?? null,
        description: `${p.name} — ${p.blurb} Shop genuine products at CHAP with M-Pesa checkout and fast delivery across all 47 Kenyan counties. ${warranty > 0 ? `Backed by a ${warranty}-month warranty.` : "Covered by CHAP's verified-product promise."}`,
        highlights: p.highlights,
        specs: [
          ...(p.specs ?? []).map(([label, value]) => ({ label, value })),
          { label: "Brand", value: p.brand },
          { label: "Condition", value: (p.condition ?? "NEW").toLowerCase() },
          { label: "Warranty", value: warranty > 0 ? `${warranty} months` : "No manufacturer warranty" },
        ],
        condition: p.condition ?? "NEW",
        warrantyMonths: warranty,
        warrantyInfo: warranty > 0 ? `${warranty}-month warranty against manufacturing defects.` : "Sold as described; no manufacturer warranty.",
        status,
        featured: p.featured ?? false,
        source,
        supplierId,
        shippingClass: p.shipping ?? "STANDARD",
        weightGrams: p.weight ?? 500,
        deliveryEstimateText: (p.shipping ?? "STANDARD") === "HEAVY" ? "2–5 business days" : "1–3 business days",
        priceCents: Number.isFinite(priceCents) ? priceCents : 0,
        compareAtCents: compareCents && compareCents > priceCents ? compareCents : null,
        costCents,
        resellerCommissionPct: p.resellerPct ?? null,
        stock,
        lowStockAt: 5,
        seoTitle: `${p.name} — Buy Online in Kenya | CHAP`,
        seoDescription: `${p.name} at CHAP Super Deals. ${p.blurb} M-Pesa payments and delivery across Kenya.`.slice(0, 160),
        keywords: `${p.brand.toLowerCase()}, ${p.name.toLowerCase()}, buy online kenya`,
        viewCount: p.views ?? 0,
        salesCount: p.sales ?? 0,
        wishlistCount: p.wishes ?? 0,
        approvedAt: status === "ACTIVE" ? daysAgo(40 - (productIndex % 25)) : null,
        createdAt: daysAgo(50 - (productIndex % 30)),
        images: { create: [{ url: imageUrl, alt: p.name, sortOrder: 0 }] },
      },
    });

    const variantRefs: ProdRef["variants"] = [];
    for (const [vi, v] of variants.entries()) {
      const pv = await db.productVariant.create({
        data: {
          productId: created.id,
          name: v.name,
          sku: `${sku}-V${vi + 1}`,
          options: v.options.map(([name, value]) => ({ name, value })),
          priceCents: k(v.price ?? p.price),
          compareAtCents: v.compare ? k(v.compare) : null,
          costCents: k(v.cost ?? p.cost),
          stock: v.stock,
          active: true,
          sortOrder: vi,
        },
      });
      variantRefs.push({ id: pv.id, name: pv.name, sku: pv.sku, priceCents: pv.priceCents ?? k(p.price), costCents: pv.costCents ?? k(p.cost), stock: pv.stock });
    }

    if (source === "SUPPLIER" && supplierId) {
      await db.supplierOffer.create({
        data: { productId: created.id, supplierId, wholesaleCents: costCents, stock, leadTimeDays: 2, isPrimary: true, status: "ACTIVE" },
      });
    }

    prod[p.slug] = { id: created.id, name: p.name, slug: p.slug, sku, priceCents: created.priceCents, costCents, imageUrl, supplierId, resellerPct: p.resellerPct ?? null, stock, variants: variantRefs };
    productIndex++;
  }
  console.log(`  ✓ ${PRODUCTS.length} products, ${Object.keys(catIds).length} categories`);

  // Apply the audited competitive price book (benchmarked against live Kenyan retail prices).
  const priceBookPath = join(process.cwd(), "prisma", "price-book.json");
  if (existsSync(priceBookPath)) {
    const priceBook = JSON.parse(readFileSync(priceBookPath, "utf8")) as {
      products: { slug: string; priceCents: number; compareAtCents: number; costCents: number; variants?: { name: string; priceCents: number; compareAtCents: number; costCents: number }[] }[];
    };
    let applied = 0;
    for (const entry of priceBook.products) {
      const ref = prod[entry.slug];
      if (!ref) continue;
      await db.product.update({
        where: { id: ref.id },
        data: { priceCents: entry.priceCents, compareAtCents: entry.compareAtCents, costCents: entry.costCents },
      });
      for (const v of entry.variants ?? []) {
        const match = ref.variants.find((x) => x.name === v.name);
        if (!match) continue;
        await db.productVariant.update({
          where: { id: match.id },
          data: { priceCents: v.priceCents, compareAtCents: v.compareAtCents, costCents: v.costCents },
        });
        match.priceCents = v.priceCents;
        match.costCents = v.costCents;
      }
      ref.priceCents = entry.priceCents;
      ref.costCents = entry.costCents;
      applied += 1;
    }
    console.log(`  ✓ competitive price book applied to ${applied} seeded products`);
  }

  // Warehouse inventory for in-house stock (sums match product.stock)
  for (const [slug, p] of Object.entries(prod)) {
    const def = PRODUCTS.find((x) => x.slug === slug);
    if (!def || def.source === "SUPPLIER" || def.status || p.stock <= 0) continue;
    const inNairobi = Math.ceil(p.stock * 0.6);
    const inMombasa = p.stock - inNairobi;
    await db.inventoryItem.create({ data: { productId: p.id, warehouseId: whNairobi.id, quantity: inNairobi, reorderLevel: 5 } });
    if (inMombasa > 0) await db.inventoryItem.create({ data: { productId: p.id, warehouseId: whMombasa.id, quantity: inMombasa, reorderLevel: 3 } });
  }

  // ── Campaigns & deals ───────────────────────────────────────────────────────
  const campaignDefs: {
    slug: string;
    name: string;
    type: "FLASH" | "DAILY" | "WEEKLY" | "WEEKEND" | "SEASONAL" | "CATEGORY" | "GENERAL";
    headline: string;
    subheading: string;
    startsAt: Date;
    endsAt: Date;
    active: boolean;
    priority: number;
    bannerUrl: string;
    items: [string, number][];
  }[] = [
    {
      slug: "super-deals-week",
      name: "Super Deals Week",
      type: "SEASONAL",
      headline: "Up to 25% off top electronics, home & fashion favourites",
      subheading: "Hand-picked Super Deals across phones, laptops, TVs, appliances and sneakers — only while stocks last.",
      startsAt: hoursAgo(48),
      endsAt: hoursFromNow(24 * 5),
      active: true,
      priority: 10,
      bannerUrl: "/banners/hero-super-deals.jpg",
      items: [
        ["hp-pavilion-15-i5-12th-gen", 66999],
        ["samsung-galaxy-a55-5g", 41999],
        ["bruhm-5-5l-air-fryer", 11499],
        ["nike-air-force-1-07-white", 12999],
        ["lg-190l-double-door-fridge", 59999],
        ["oraimo-freepods-4", 3799],
        ["sony-wh-ch720n-headphones", 12499],
        ["hisense-43a6k-4k-smart-tv", 36499],
        ["lenovo-ideapad-slim-3-ryzen-5", 55999],
        ["jbl-go-4-speaker", 5299],
      ],
    },
    {
      slug: "weekend-flash-sale",
      name: "Weekend Flash Sale",
      type: "WEEKEND",
      headline: "48 hours only: flash prices on laptops, TVs, audio & more",
      subheading: "The countdown is on. When it hits zero, these prices are gone.",
      startsAt: hoursAgo(12),
      endsAt: hoursFromNow(36),
      active: true,
      priority: 8,
      bannerUrl: "/banners/hero-weekend-flash.jpg",
      items: [
        ["lg-55ur7800-4k-smart-tv", 63999],
        ["puma-rs-x-efekt", 11499],
        ["anker-powercore-10000", 2999],
        ["ramtons-1-7l-electric-kettle", 1999],
        ["bruhm-5-5l-air-fryer", 11499],
        ["anker-soundcore-life-q30", 7999],
        ["hisense-43a6k-4k-smart-tv", 36499],
        ["nike-air-force-1-07-white", 12999],
      ],
    },
    {
      slug: "payday-deals",
      name: "Payday Deals",
      type: "GENERAL",
      headline: "It's payday — treat yourself to payday-only prices",
      subheading: "Payday offers on the brands you love, with M-Pesa checkout in seconds.",
      startsAt: hoursFromNow(24 * 18),
      endsAt: hoursFromNow(24 * 24),
      active: true,
      priority: 6,
      bannerUrl: "/banners/hero-payday.jpg",
      items: [
        ["samsung-galaxy-tab-a9-plus", 28499],
        ["adidas-ultraboost-light", 18799],
        ["apple-macbook-air-m2-13", 127999],
        ["xiaomi-redmi-note-14", 31499],
      ],
    },
    {
      slug: "back-to-school",
      name: "Back to School",
      type: "SEASONAL",
      headline: "Back-to-school essentials at unbeatable prices",
      subheading: "Laptops, backpacks, notebooks and printers for the new term.",
      startsAt: daysAgo(45),
      endsAt: daysAgo(25),
      active: false,
      priority: 0,
      bannerUrl: "/banners/hero-new-arrivals.jpg",
      items: [
        ["hp-15-6-laptop-backpack", 2499],
        ["oxford-a4-notebooks-3-pack", 999],
      ],
    },
  ];

  const campaignIds: Record<string, string> = {};
  for (const c of campaignDefs) {
    const created = await db.campaign.create({
      data: {
        name: c.name,
        slug: c.slug,
        type: c.type,
        headline: c.headline,
        subheading: c.subheading,
        bannerUrl: c.bannerUrl,
        ctaText: "Shop the deals",
        ctaUrl: `/deals/${c.slug}`,
        startsAt: c.startsAt,
        endsAt: c.endsAt,
        active: c.active,
        showCountdown: true,
        homepagePriority: c.priority,
        createdAt: c.startsAt,
      },
    });
    campaignIds[c.slug] = created.id;
    for (const [ci, [slug, deal]] of c.items.entries()) {
      const ref = prod[slug];
      const def = PRODUCTS.find((x) => x.slug === slug);
      const topSlug = def ? parentSlugFor[def.cat] : undefined;
      const floorPct = (topSlug ? topMeta[topSlug]?.minMarginPct : undefined) ?? 8;
      // Keep deals below the regular price and above the category margin floor (after ~1.5% fees).
      const floorRaw = ref.costCents > 0 ? ref.costCents / (1 - (floorPct + 1.5) / 100) : ref.priceCents * 0.9;
      const floorPrice = Math.ceil(floorRaw / 100) * 100;
      let dealCents = Math.max(Math.min(k(deal), Math.floor(ref.priceCents * 0.95)), floorPrice);
      const roundedDeal = Math.floor(dealCents / 50000) * 50000 - 100;
      if (roundedDeal >= floorPrice) dealCents = roundedDeal;
      dealCents = Math.max(floorPrice, Math.floor(dealCents / 100) * 100);
      if (dealCents >= ref.priceCents) continue;
      await db.campaignProduct.create({ data: { campaignId: created.id, productId: ref.id, dealPriceCents: dealCents, sortOrder: ci } });
    }
  }

  // ── Coupons ─────────────────────────────────────────────────────────────────
  const welcome = await db.coupon.create({
    data: {
      code: "WELCOME10",
      type: "PERCENT",
      value: 10,
      description: "10% off your first order",
      minSubtotalCents: k(2000),
      maxDiscountCents: k(1000),
      startsAt: daysAgo(30),
      endsAt: daysAgo(-60),
      usageLimit: 500,
      perCustomerLimit: 1,
      firstOrderOnly: true,
      active: true,
      createdAt: daysAgo(30),
    },
  });
  const freedel = await db.coupon.create({
    data: {
      code: "FREEDEL",
      type: "FREE_SHIPPING",
      value: 0,
      description: "Free delivery on orders over KES 3,000",
      minSubtotalCents: k(3000),
      startsAt: daysAgo(30),
      endsAt: daysAgo(-30),
      usageLimit: null,
      perCustomerLimit: null,
      active: true,
      createdAt: daysAgo(28),
    },
  });
  const payday500 = await db.coupon.create({
    data: {
      code: "PAYDAY500",
      type: "FIXED",
      value: k(500),
      description: "KES 500 off orders over KES 5,000",
      minSubtotalCents: k(5000),
      startsAt: daysAgo(2),
      endsAt: daysAgo(-5),
      usageLimit: 200,
      perCustomerLimit: 1,
      active: true,
      createdAt: daysAgo(2),
    },
  });
  await db.coupon.create({
    data: {
      code: "TECH15",
      type: "PERCENT",
      value: 15,
      description: "15% off TVs & electronics orders over KES 15,000",
      minSubtotalCents: k(15000),
      maxDiscountCents: k(5000),
      categoryId: catIds["electronics"],
      startsAt: daysAgo(5),
      endsAt: daysAgo(-10),
      usageLimit: 150,
      perCustomerLimit: 1,
      active: true,
      createdAt: daysAgo(5),
    },
  });
  await db.coupon.create({
    data: {
      code: "MPESAFEST",
      type: "PERCENT",
      value: 12,
      description: "Old M-Pesa festival promo (expired)",
      startsAt: daysAgo(60),
      endsAt: daysAgo(30),
      usageLimit: 300,
      active: false,
      createdAt: daysAgo(60),
    },
  });

  // ── Bundles ─────────────────────────────────────────────────────────────────
  const bundleDefs: { name: string; type: "MANUAL" | "AUTO"; discountPct: number; fixedPriceCents?: number; active: boolean; items: [string, number][] }[] = [
    { name: "Laptop Starter Kit", type: "MANUAL", discountPct: 8, active: true, items: [["hp-pavilion-15-i5-12th-gen", 1], ["hp-15-6-laptop-backpack", 1], ["logitech-mk270-wireless-combo", 1], ["anker-usb-c-hub-7-in-1", 1]] },
    { name: "Smartphone Essentials", type: "MANUAL", discountPct: 7, active: true, items: [["samsung-galaxy-a55-5g", 1], ["oraimo-20w-fast-charger", 1], ["anker-powercore-10000", 1]] },
    { name: "Sneaker Rotation Duo", type: "MANUAL", discountPct: 10, active: true, items: [["nike-air-force-1-07-white", 1], ["vans-old-skool-classic", 1]] },
    { name: "Home Kitchen Starter", type: "MANUAL", discountPct: 12, active: true, items: [["ramtons-1-7l-electric-kettle", 1], ["mika-2l-blender", 1], ["sunshine-7-piece-cookware-set", 1]] },
  ];
  for (const b of bundleDefs) {
    const created = await db.bundle.create({
      data: { name: b.name, slug: `${slugify(b.name)}-${randomCode(3).toLowerCase()}`, type: b.type, discountPct: b.discountPct, fixedPriceCents: b.fixedPriceCents ?? null, active: b.active },
    });
    for (const [bi, [slug, qty]] of b.items.entries()) {
      await db.bundleItem.create({ data: { bundleId: created.id, productId: prod[slug].id, quantity: qty, sortOrder: bi } });
    }
  }

  // Frequently bought together / related associations
  const assoc: [string, string, "FBT" | "RELATED" | "ADDON", number][] = [
    ["hp-pavilion-15-i5-12th-gen", "hp-15-6-laptop-backpack", "FBT", 0.95],
    ["hp-pavilion-15-i5-12th-gen", "logitech-mk270-wireless-combo", "FBT", 0.9],
    ["hp-pavilion-15-i5-12th-gen", "anker-usb-c-hub-7-in-1", "FBT", 0.8],
    ["samsung-galaxy-a55-5g", "oraimo-20w-fast-charger", "FBT", 0.9],
    ["samsung-galaxy-a55-5g", "anker-powercore-10000", "FBT", 0.85],
    ["nike-air-force-1-07-white", "vans-old-skool-classic", "RELATED", 0.7],
    ["lg-190l-double-door-fridge", "von-hot-and-cold-water-dispenser", "RELATED", 0.6],
    ["bruhm-5-5l-air-fryer", "sunshine-7-piece-cookware-set", "FBT", 0.75],
    ["ps5-slim-digital-1tb", "dualsense-wireless-controller", "FBT", 0.95],
  ];
  for (const [a, b, type, score] of assoc) {
    await db.productAssociation.create({ data: { productId: prod[a].id, associatedId: prod[b].id, type, score } });
  }

  // ── Delivery zones & pickup points ──────────────────────────────────────────
  const zoneIds: Record<string, string> = {};
  for (const [zi, z] of KENYA_ZONES.entries()) {
    const zone = await db.deliveryZone.create({
      data: {
        county: z[0],
        towns: z[6],
        baseFeeCents: k(z[1]),
        perKgFeeCents: k(z[2]),
        etaMinHours: z[3],
        etaMaxHours: z[4],
        codAllowed: z[5],
        codMaxCents: z[5] ? k(50000) : null,
        active: true,
        sortOrder: zi,
      },
    });
    zoneIds[z[0]] = zone.id;
  }
  for (const pp of PICKUP_POINTS) {
    const zoneId = zoneIds[pp.county];
    if (zoneId) await db.pickupPoint.create({ data: { zoneId, name: pp.name, town: pp.town, address: pp.address, active: true } });
  }
  console.log(`  ✓ ${KENYA_ZONES.length} delivery zones, ${PICKUP_POINTS.length} pickup points`);

  // ── FAQs, blog, content pages, banners ──────────────────────────────────────
  await db.fAQ.createMany({ data: FAQS.map((f) => ({ ...f, active: true })) });

  for (const b of BLOG_POSTS) {
    await db.blogPost.create({
      data: {
        title: b.title,
        slug: b.slug,
        excerpt: b.excerpt,
        body: b.body,
        coverUrl: b.coverUrl,
        status: b.status,
        publishedAt: b.status === "published" ? daysAgo(b.daysAgo) : null,
        seoTitle: b.title,
        seoDescription: b.excerpt,
        seoKeywords: b.seoKeywords,
        featured: b.featured,
        ctaTitle: b.ctaTitle,
        ctaText: b.ctaText,
        ctaButtonLabel: b.ctaButtonLabel,
        ctaUrl: b.ctaUrl,
        authorId: admin.id,
        createdAt: daysAgo(b.daysAgo + 1),
        updatedAt: daysAgo(b.daysAgo),
      },
    });
  }

  await db.contentPage.createMany({
    data: [
      {
        title: "Buy Laptops in Kenya",
        slug: "buy-laptops-in-kenya",
        body: `## Buy laptops in Kenya at CHAP Super Deals

Looking for a reliable laptop in Kenya? CHAP stocks genuine laptops for students, remote workers, designers and gamers — with clear specs, honest condition grading and warranty information on every listing.

## How to choose

- **For study & office work:** an Intel Core i5 or AMD Ryzen 5 laptop with 8GB RAM and a 512GB SSD is the sweet spot.
- **For creators:** pick 16GB RAM or more, a high-resolution display and a dedicated graphics card where possible.
- **For gaming:** look at gaming laptops with dedicated NVIDIA graphics and a 120Hz+ screen.

## Why buy from CHAP?

- Genuine products from verified suppliers and authorised distributors
- Pay with M-Pesa STK Push or cash on delivery in approved zones
- Delivery to all 47 counties, or pick up from a CHAP pickup point
- 7-day returns on eligible items

> Browse our laptop collection at /category/laptops-computers or check the current Super Deals at /deals.`,
        seoTitle: "Buy Laptops in Kenya — Genuine & Affordable | CHAP",
        seoDescription: "Buy laptops in Kenya at CHAP Super Deals. Core i5, Core i7, Ryzen and MacBook options with genuine specs, warranty and M-Pesa checkout.",
      },
      {
        title: "Affordable Smartphones in Kenya",
        slug: "affordable-smartphones-in-kenya",
        body: `## Affordable smartphones in Kenya

A great smartphone doesn't have to cost a fortune. CHAP brings you genuine smartphones from Samsung, Xiaomi, Infinix and Tecno at prices that make sense.

## What to look for

- **Battery:** 5,000mAh or more for a full day of use
- **Display:** AMOLED screens are brighter and more power-efficient
- **Storage:** 128GB minimum; 256GB is now affordable at this price point
- **Camera:** 50MP main cameras are now standard from KES 25,000

## Shop with confidence

Every smartphone on CHAP lists its exact RAM, storage and colour variants. Pay via M-Pesa, track your order in real time, and enjoy delivery to all 47 counties.

> Explore current offers at /category/phones-tablets or check /deals for limited-time price drops.`,
        seoTitle: "Affordable Smartphones in Kenya | CHAP Super Deals",
        seoDescription: "Shop affordable smartphones in Kenya — Samsung, Xiaomi, Infinix and Tecno at CHAP Super Deals prices with M-Pesa checkout and nationwide delivery.",
      },
    ],
  });

  await db.banner.createMany({
    data: [
      { title: "Super Deals Week", subtitle: "Up to 25% off top electronics, home & fashion", imageUrl: "/banners/hero-super-deals.jpg", linkUrl: "/deals/super-deals-week", ctaText: "Shop Super Deals", placement: "HERO", campaignId: campaignIds["super-deals-week"], sortOrder: 1, active: true },
      { title: "Weekend Flash Sale", subtitle: "48 hours only — flash prices on top brands", imageUrl: "/banners/hero-weekend-flash.jpg", linkUrl: "/deals/weekend-flash-sale", ctaText: "See the flash deals", placement: "HERO", campaignId: campaignIds["weekend-flash-sale"], sortOrder: 2, active: true },
      { title: "Payday Deals", subtitle: "Payday-only offers, coming soon", imageUrl: "/banners/hero-payday.jpg", linkUrl: "/deals/payday-deals", ctaText: "Preview Payday Deals", placement: "HERO", campaignId: campaignIds["payday-deals"], sortOrder: 3, active: true, startsAt: hoursFromNow(24 * 18) },
      { title: "Pay with M-Pesa", subtitle: "Verified STK Push checkout in seconds", imageUrl: "/banners/strip-mpesa.jpg", linkUrl: "/faq", ctaText: "How it works", placement: "STRIP", sortOrder: 1, active: true },
      { title: "Sell with CHAP", subtitle: "Verified suppliers reach customers in all 47 counties", imageUrl: "/banners/strip-suppliers.jpg", linkUrl: "/suppliers", ctaText: "Become a supplier", placement: "STRIP", sortOrder: 2, active: true },
      { title: "Laptop & Computer Deals", imageUrl: imageFor("categories", "laptops-computers", "/categories/laptops-computers.svg"), linkUrl: "/category/laptops-computers", placement: "CATEGORY", sortOrder: 1, active: true },
      { title: "Sneakers & Footwear Deals", imageUrl: imageFor("categories", "sneakers-footwear", "/categories/sneakers-footwear.svg"), linkUrl: "/category/sneakers-footwear", placement: "CATEGORY", sortOrder: 2, active: true },
    ],
  });

  // ── Resellers ───────────────────────────────────────────────────────────────
  const resellerIds: Record<string, string> = {};
  const resellerDefs: { key: string; userId: string; code: string; county: string; payoutPhone: string; referralSource: string; status: "PENDING" | "APPROVED"; level: number; totalClicks: number }[] = [
    { key: "grace", userId: resUserGrace.id, code: "CHAP-GRACE7K", county: "Nairobi", payoutPhone: "0733000001", referralSource: "Instagram", status: "APPROVED", level: 2, totalClicks: 412 },
    { key: "kelvin", userId: resUserKelvin.id, code: "CHAP-KELVO9M", county: "Kisumu", payoutPhone: "0733000002", referralSource: "WhatsApp status", status: "APPROVED", level: 1, totalClicks: 188 },
    { key: "amina", userId: resUserAmina.id, code: "CHAP-AMINA5R", county: "Mombasa", payoutPhone: "0733000003", referralSource: "TikTok", status: "APPROVED", level: 1, totalClicks: 96 },
    { key: "dennis", userId: resUserDennis.id, code: "CHAP-DENNI2X", county: "Uasin Gishu", payoutPhone: "0733000004", referralSource: "Friend referral", status: "PENDING", level: 1, totalClicks: 0 },
  ];
  for (const r of resellerDefs) {
    const created = await db.reseller.create({
      data: {
        userId: r.userId,
        code: r.code,
        county: r.county,
        payoutPhone: r.payoutPhone,
        referralSource: r.referralSource,
        status: r.status,
        level: r.level,
        totalClicks: r.totalClicks,
        createdAt: r.status === "PENDING" ? daysAgo(2) : daysAgo(40),
      },
    });
    resellerIds[r.key] = created.id;
  }

  // ── Orders ──────────────────────────────────────────────────────────────────
  type OrderLinePlan = { slug: string; qty: number; variant?: string };
  type OrderPlan = {
    customer: keyof typeof users | null;
    hoursAgo: number;
    status: OrderStatus;
    paymentStatus: PaymentStatus;
    method: "MPESA" | "COD";
    county: string;
    town: string;
    estate?: string;
    address: string;
    deliveryMethod?: "DOORSTEP" | "COURIER" | "PICKUP";
    deliveryFeeKes?: number;
    discountKes?: number;
    coupon?: "WELCOME10" | "PAYDAY500" | "FREEDEL";
    reseller?: "grace" | "kelvin" | "amina";
    lines: OrderLinePlan[];
    notes?: string;
    requiresConfirmation?: boolean;
    paymentFailed?: boolean;
    commissionPaid?: boolean;
    settlementPaid?: boolean;
  };

  const orderPlans: OrderPlan[] = [
    {
      customer: "john",
      hoursAgo: 28 * 24,
      status: "DELIVERED",
      paymentStatus: "PAID",
      method: "MPESA",
      county: "Nairobi",
      town: "Kilimani",
      estate: "Argwings Kodhek",
      address: "Wood Avenue Apartments, Block B, Unit 14",
      lines: [
        { slug: "hp-pavilion-15-i5-12th-gen", qty: 1, variant: "Core i5 · 8GB RAM / 512GB SSD" },
        { slug: "hp-15-6-laptop-backpack", qty: 1 },
      ],
      settlementPaid: true,
    },
    {
      customer: "grace",
      hoursAgo: 22 * 24,
      status: "DELIVERED",
      paymentStatus: "PAID",
      method: "MPESA",
      county: "Mombasa",
      town: "Nyali",
      estate: "Nyali",
      address: "Links Road, opposite Nyali Cinemax, Apartment 7",
      deliveryFeeKes: 349,
      reseller: "grace",
      lines: [
        { slug: "samsung-galaxy-a55-5g", qty: 1, variant: "8GB / 256GB — Awesome Iceblue" },
        { slug: "oraimo-20w-fast-charger", qty: 1 },
      ],
    },
    {
      customer: "david",
      hoursAgo: 18 * 24,
      status: "DELIVERED",
      paymentStatus: "PAID",
      method: "MPESA",
      county: "Nairobi",
      town: "Kasarani",
      estate: "Seasons",
      address: "Seasons Estate, Court 4, House 22",
      reseller: "kelvin",
      lines: [
        { slug: "nike-air-force-1-07-white", qty: 1, variant: "EU 42" },
        { slug: "vans-old-skool-classic", qty: 1 },
      ],
    },
    {
      customer: "fatuma",
      hoursAgo: 15 * 24,
      status: "DELIVERED",
      paymentStatus: "PAID",
      method: "MPESA",
      county: "Mombasa",
      town: "Bamburi",
      estate: "Bamburi",
      address: "Bamburi Mwisho, near Hall Road, Plot 218",
      reseller: "grace",
      commissionPaid: true,
      lines: [{ slug: "lg-190l-double-door-fridge", qty: 1 }],
    },
    {
      customer: "samuel",
      hoursAgo: 9 * 24,
      status: "DELIVERED",
      paymentStatus: "PAID",
      method: "COD",
      county: "Uasin Gishu",
      town: "Eldoret",
      estate: "Kapsoya",
      address: "Kapsoya Estate, off Kimumu Road, House 31",
      deliveryFeeKes: 399,
      lines: [{ slug: "bruhm-5-5l-air-fryer", qty: 1 }],
    },
    {
      customer: null,
      hoursAgo: 6 * 24,
      status: "SHIPPED",
      paymentStatus: "PAID",
      method: "MPESA",
      county: "Nakuru",
      town: "Nakuru",
      estate: "Milimani",
      address: "Milimani Estate, Oginga Odinga Avenue, Villa 9",
      deliveryFeeKes: 349,
      lines: [{ slug: "hisense-43a6k-4k-smart-tv", qty: 1 }],
    },
    {
      customer: "mercy",
      hoursAgo: 4 * 24,
      status: "OUT_FOR_DELIVERY",
      paymentStatus: "PAID",
      method: "MPESA",
      county: "Nakuru",
      town: "Naivasha",
      estate: "Kasarani",
      address: "Naivasha Town, Kasarani Road, near Buffalo Mall",
      lines: [
        { slug: "ramtons-6kg-twin-tub-washer", qty: 1 },
        { slug: "mika-2l-blender", qty: 1 },
      ],
    },
    {
      customer: "john",
      hoursAgo: 3 * 24 + 4,
      status: "DELIVERED",
      paymentStatus: "PAID",
      method: "MPESA",
      county: "Nairobi",
      town: "Westlands",
      estate: "Parklands",
      address: "Parklands Road, Inder Close, House 6",
      reseller: "grace",
      lines: [{ slug: "lg-55ur7800-4k-smart-tv", qty: 1 }],
      notes: "Please call on arrival — gate is manned.",
    },
    {
      customer: "grace",
      hoursAgo: 50,
      status: "PROCESSING",
      paymentStatus: "PAID",
      method: "MPESA",
      county: "Mombasa",
      town: "Nyali",
      estate: "Nyali",
      address: "Links Road, opposite Nyali Cinemax, Apartment 7",
      lines: [
        { slug: "xiaomi-redmi-note-14", qty: 1 },
        { slug: "jbl-go-4-speaker", qty: 1 },
      ],
    },
    {
      customer: "david",
      hoursAgo: 26,
      status: "SUPPLIER_NOTIFIED",
      paymentStatus: "PAID",
      method: "MPESA",
      county: "Nairobi",
      town: "Embakasi",
      estate: "Utawala",
      address: "Utawala, Githunguri Road, Rise Court A4",
      lines: [
        { slug: "ps5-slim-digital-1tb", qty: 1 },
        { slug: "dualsense-wireless-controller", qty: 1 },
      ],
    },
    {
      customer: null,
      hoursAgo: 3,
      status: "ORDER_RECEIVED",
      paymentStatus: "AWAITING_CONFIRMATION",
      method: "COD",
      county: "Nairobi",
      town: "Kasarani",
      estate: "Roysambu",
      address: "Roysambu, Lumumba Drive, Sunton Estate, B12",
      requiresConfirmation: true,
      lines: [
        { slug: "samsung-galaxy-a55-5g", qty: 1, variant: "8GB / 128GB — Awesome Navy" },
        { slug: "oraimo-freepods-4", qty: 1 },
      ],
    },
    {
      customer: "fatuma",
      hoursAgo: 5,
      status: "ORDER_RECEIVED",
      paymentStatus: "AWAITING_CONFIRMATION",
      method: "MPESA",
      county: "Mombasa",
      town: "Mtwapa",
      estate: "Mtwapa",
      address: "Mtwapa, near Bamburi Road junction, Palm Court",
      deliveryFeeKes: 349,
      lines: [{ slug: "puma-rs-x-efekt", qty: 1 }],
    },
    {
      customer: "samuel",
      hoursAgo: 36,
      status: "CANCELLED",
      paymentStatus: "CANCELLED",
      method: "MPESA",
      county: "Uasin Gishu",
      town: "Eldoret",
      estate: "Langas",
      address: "Langas Estate, Block 7, House 14",
      deliveryFeeKes: 399,
      paymentFailed: true,
      lines: [{ slug: "sony-wh-ch720n-headphones", qty: 1 }],
    },
    {
      customer: "mercy",
      hoursAgo: 10 * 24,
      status: "RETURNED",
      paymentStatus: "REFUNDED",
      method: "MPESA",
      county: "Nakuru",
      town: "Nakuru",
      estate: "Kiamunyi",
      address: "Kiamunyi, Baraka Estate, House 27",
      deliveryFeeKes: 349,
      lines: [
        { slug: "cerave-moisturising-lotion-473ml", qty: 1 },
        { slug: "nivea-men-deep-clean-face-wash", qty: 1 },
      ],
    },
    {
      customer: "grace",
      hoursAgo: 2 * 24 + 3,
      status: "DELIVERED",
      paymentStatus: "PAID",
      method: "MPESA",
      county: "Mombasa",
      town: "Nyali",
      estate: "Nyali",
      address: "Links Road, opposite Nyali Cinemax, Apartment 7",
      coupon: "PAYDAY500",
      discountKes: 500,
      lines: [
        { slug: "anker-soundcore-life-q30", qty: 1 },
        { slug: "casio-vintage-digital-watch", qty: 1 },
      ],
    },
    {
      customer: null,
      hoursAgo: 8 * 24,
      status: "DELIVERED",
      paymentStatus: "PAID",
      method: "MPESA",
      county: "Kisumu",
      town: "Kisumu",
      estate: "Milimani",
      address: "Milimani Estate, off Kisumu-Kakamega Road, House 5",
      reseller: "amina",
      coupon: "FREEDEL",
      deliveryFeeKes: 0,
      lines: [
        { slug: "new-balance-574-grey", qty: 1 },
        { slug: "converse-chuck-70-low", qty: 1, variant: "EU 40" },
      ],
    },
    {
      customer: "samuel",
      hoursAgo: 12 * 24,
      status: "DELIVERED",
      paymentStatus: "PAID",
      method: "MPESA",
      county: "Uasin Gishu",
      town: "Eldoret",
      estate: "Kapsoya",
      address: "Kapsoya Estate, off Kimumu Road, House 31",
      lines: [
        { slug: "von-hot-and-cold-water-dispenser", qty: 1 },
        { slug: "tuya-16a-smart-plug", qty: 2 },
      ],
    },
    {
      customer: "david",
      hoursAgo: 21 * 24,
      status: "DELIVERED",
      paymentStatus: "PAID",
      method: "MPESA",
      county: "Nairobi",
      town: "Kasarani",
      estate: "Seasons",
      address: "Seasons Estate, Court 4, House 22",
      settlementPaid: false,
      lines: [
        { slug: "canon-pixma-g3430-printer", qty: 1 },
        { slug: "oxford-a4-notebooks-3-pack", qty: 1 },
      ],
    },
  ];

  const couriers = ["Fargo Courier", "Speedaf Express", "Wells Fargo", "CHAP Rider"];
  const mpaisaRefs = ["QK7H2M9X1A", "QK4T8B2L6C", "QK9R3N5V7D", "QK2W6F8Y4E", "QK5J1P9Z3G", "QK8C4D7K2H", "QK3M9S5X8J", "QK6B2V4N7L"];

  type OrderRef = { id: string; orderNumber: string; customer: string | null; totalCents: number; deliveryFeeCents: number; pointsRedeemed: number; pointsRedeemedCents: number; paymentStatus: PaymentStatus; status: OrderStatus; placedAt: Date; deliveredAt: Date | null };
  const ordersByKey: Record<number, OrderRef> = {};
  let paymentRefIdx = 0;

  for (const [oi, plan] of orderPlans.entries()) {
    const placedAt = hoursAgo(plan.hoursAgo);
    const customer = plan.customer ? users[plan.customer] : null;
    const yy = String(placedAt.getFullYear()).slice(-2);
    const mm = String(placedAt.getMonth() + 1).padStart(2, "0");
    const dd = String(placedAt.getDate()).padStart(2, "0");
    const orderNumber = `CHP-${yy}${mm}${dd}-${randomCode(6)}`;
    const email = customer?.email ?? `guest${randomCode(3).toLowerCase()}@chap-checkout.co.ke`;
    const phone = customer?.phone ?? `07${randomInt(10, 99)}${randomInt(100000, 999999)}`;

    const lines = plan.lines.map((l) => {
      const p = prod[l.slug];
      if (!p) throw new Error(`Unknown product slug in order plan: ${l.slug}`);
      let variantId: string | null = null;
      let variantName: string | null = null;
      let unitPriceCents = p.priceCents;
      let unitCostCents = p.costCents;
      let sku = p.sku;
      if (l.variant) {
        const v = p.variants.find((x) => x.name.startsWith(l.variant!));
        if (!v) throw new Error(`Unknown variant "${l.variant}" for ${l.slug}`);
        variantId = v.id;
        variantName = v.name;
        unitPriceCents = v.priceCents;
        unitCostCents = v.costCents;
        sku = v.sku;
      }
      return { product: p, variantId, variantName, quantity: l.qty, unitPriceCents, unitCostCents, totalCents: unitPriceCents * l.qty, sku };
    });

    const subtotalCents = lines.reduce((s, l) => s + l.totalCents, 0);
    const discountCents = k(plan.discountKes ?? 0);
    const deliveryFeeCents = k(plan.deliveryFeeKes ?? 0);
    const totalCents = subtotalCents - discountCents + deliveryFeeCents;
    const costCents = lines.reduce((s, l) => s + l.unitCostCents * l.quantity, 0);
    const deliveredAt = ["DELIVERED", "RETURNED"].includes(plan.status) ? new Date(placedAt.getTime() + 2 * DAY) : null;
    const confirmedPaymentAt = plan.paymentStatus === "PAID" ? new Date(placedAt.getTime() + 6 * 60_000) : null;
    const reseller = plan.reseller ? resellerDefs.find((r) => r.key === plan.reseller)! : null;

    const order = await db.order.create({
      data: {
        orderNumber,
        userId: customer?.id ?? null,
        email,
        phone,
        status: plan.status,
        paymentStatus: plan.paymentStatus,
        subtotalCents,
        discountCents,
        pointsRedeemedCents: 0,
        deliveryFeeCents,
        totalCents,
        costCents,
        county: plan.county,
        town: plan.town,
        estate: plan.estate ?? null,
        addressText: plan.address,
        deliveryMethod: plan.deliveryMethod ?? "DOORSTEP",
        notes: plan.notes ?? null,
        requiresConfirmation: plan.requiresConfirmation ?? false,
        resellerCode: reseller?.code ?? null,
        couponCode: plan.coupon ?? null,
        pointsRedeemed: 0,
        loyaltyPointsEarned: 0,
        source: reseller ? "reseller" : "web",
        ip: "102.68.79.10",
        placedAt,
        createdAt: placedAt,
        confirmedPaymentAt,
        deliveredAt,
        cancelledAt: plan.status === "CANCELLED" ? new Date(placedAt.getTime() + 20 * 60_000) : null,
      },
    });

    // Sub-orders per supplier
    const supplierGroups = new Map<string, typeof lines>();
    for (const l of lines) {
      if (l.product.supplierId) {
        const arr = supplierGroups.get(l.product.supplierId) ?? [];
        arr.push(l);
        supplierGroups.set(l.product.supplierId, arr);
      }
    }
    const subOrderBySupplier = new Map<string, string>();
    for (const [supplierId, groupLines] of supplierGroups) {
      const payoutCents = groupLines.reduce((s, l) => s + l.unitCostCents * l.quantity, 0);
      let subStatus: SubOrderStatus = "NOTIFIED";
      let deadlineAt: Date | null = new Date(placedAt.getTime() + 48 * HOUR);
      let subConfirmedAt: Date | null = null;
      let subDispatchedAt: Date | null = null;
      let subDeliveredAt: Date | null = null;
      let courierName: string | null = null;
      let trackingNumber: string | null = null;

      if (plan.status === "DELIVERED" || plan.status === "RETURNED") {
        subStatus = "DELIVERED";
        subConfirmedAt = new Date(placedAt.getTime() + 2 * HOUR);
        subDispatchedAt = new Date(placedAt.getTime() + 18 * HOUR);
        subDeliveredAt = deliveredAt;
        courierName = couriers[oi % couriers.length];
        trackingNumber = `TRK${randomCode(8)}`;
      } else if (plan.status === "SHIPPED" || plan.status === "OUT_FOR_DELIVERY") {
        subStatus = "DISPATCHED";
        subConfirmedAt = new Date(placedAt.getTime() + 2 * HOUR);
        subDispatchedAt = new Date(placedAt.getTime() + 16 * HOUR);
        courierName = couriers[oi % couriers.length];
        trackingNumber = `TRK${randomCode(8)}`;
      } else if (plan.status === "PROCESSING") {
        subStatus = "PROCESSING";
        subConfirmedAt = new Date(placedAt.getTime() + 2 * HOUR);
      } else if (plan.status === "ORDER_RECEIVED" || plan.status === "CANCELLED") {
        deadlineAt = plan.status === "CANCELLED" ? deadlineAt : null;
        subStatus = plan.status === "CANCELLED" ? "CANCELLED" : "NOTIFIED";
      }

      const sub = await db.subOrder.create({
        data: { orderId: order.id, supplierId, status: subStatus, deadlineAt, confirmedAt: subConfirmedAt, dispatchedAt: subDispatchedAt, deliveredAt: subDeliveredAt, courierName, trackingNumber, payoutCents },
      });
      subOrderBySupplier.set(supplierId, sub.id);

      if (courierName) {
        await db.shipment.create({
          data: { orderId: order.id, subOrderId: sub.id, courierName, trackingNumber, status: subStatus === "DELIVERED" ? "delivered" : "shipped", shippedAt: subDispatchedAt ?? placedAt, deliveredAt: subDeliveredAt },
        });
      }
    }

    // Order items
    const createdItems: { id: string; product: ProdRef; totalCents: number; variantName: string | null; quantity: number }[] = [];
    for (const l of lines) {
      const item = await db.orderItem.create({
        data: {
          orderId: order.id,
          productId: l.product.id,
          variantId: l.variantId,
          name: l.product.name + (l.variantName ? ` — ${l.variantName}` : ""),
          sku: l.sku,
          imageUrl: l.product.imageUrl,
          quantity: l.quantity,
          unitPriceCents: l.unitPriceCents,
          totalCents: l.totalCents,
          unitCostCents: l.unitCostCents,
          supplierId: l.product.supplierId,
          fulfilmentType: l.product.supplierId ? "SUPPLIER" : "OWNED",
          subOrderId: l.product.supplierId ? subOrderBySupplier.get(l.product.supplierId) ?? null : null,
        },
      });
      createdItems.push({ id: item.id, product: l.product, totalCents: l.totalCents, variantName: l.variantName, quantity: l.quantity });
    }

    // Shipments for in-house orders (no supplier sub-order)
    if (supplierGroups.size === 0 && ["SHIPPED", "OUT_FOR_DELIVERY", "DELIVERED", "RETURNED"].includes(plan.status)) {
      const courierName = couriers[oi % couriers.length];
      await db.shipment.create({
        data: {
          orderId: order.id,
          courierName,
          trackingNumber: `TRK${randomCode(8)}`,
          status: plan.status === "DELIVERED" || plan.status === "RETURNED" ? "delivered" : plan.status === "OUT_FOR_DELIVERY" ? "out_for_delivery" : "shipped",
          shippedAt: new Date(placedAt.getTime() + 16 * HOUR),
          deliveredAt,
        },
      });
    }

    // Payments
    if (plan.method === "COD") {
      const codPaid = plan.paymentStatus === "PAID";
      await db.payment.create({
        data: { orderId: order.id, provider: "COD", status: codPaid ? "PAID" : "AWAITING_CONFIRMATION", amountCents: totalCents, phone, reference: codPaid ? `COD-${randomCode(6)}` : null, initiatedAt: placedAt, confirmedAt: codPaid ? deliveredAt : null },
      });
    } else if (plan.paymentFailed) {
      await db.payment.create({
        data: { orderId: order.id, provider: "MPESA", status: "FAILED", amountCents: totalCents, phone, merchantRequestId: `MR-${randomCode(10)}`, checkoutRequestId: `ws_CO_${randomCode(12)}`, resultCode: 1032, resultDesc: "Request cancelled by user", initiatedAt: placedAt, confirmedAt: null },
      });
    } else if (plan.paymentStatus === "PAID") {
      const ref = mpaisaRefs[paymentRefIdx++ % mpaisaRefs.length];
      await db.payment.create({
        data: { orderId: order.id, provider: "MPESA", status: "PAID", amountCents: totalCents, phone, reference: ref, merchantRequestId: `MR-${randomCode(10)}`, checkoutRequestId: `ws_CO_${randomCode(12)}`, resultCode: 0, resultDesc: "The request has been processed successfully", initiatedAt: placedAt, confirmedAt: confirmedPaymentAt, rawPayload: { seed: true, receipt: ref } },
      });
    } else {
      await db.payment.create({
        data: { orderId: order.id, provider: "MPESA", status: "INITIATED", amountCents: totalCents, phone, merchantRequestId: `MR-${randomCode(10)}`, checkoutRequestId: `ws_CO_${randomCode(12)}`, initiatedAt: placedAt, confirmedAt: null },
      });
    }

    // Coupon redemption
    if (plan.coupon) {
      const couponId = plan.coupon === "WELCOME10" ? welcome.id : plan.coupon === "PAYDAY500" ? payday500.id : freedel.id;
      await db.couponRedemption.create({ data: { couponId, orderId: order.id, userId: customer?.id ?? null, email, discountCents, createdAt: placedAt } });
      await db.coupon.update({ where: { id: couponId }, data: { usedCount: { increment: 1 } } });
    }

    // Reseller commissions (accrued per item line)
    if (reseller) {
      for (const item of createdItems) {
        const rate = item.product.resellerPct ?? SETTINGS.defaultResellerCommissionPct;
        const amountCents = Math.round((item.totalCents * rate) / 100);
        let cStatus: CommissionStatus = "PENDING";
        let clearedAt: Date | null = null;
        if (plan.status === "CANCELLED") cStatus = "CANCELLED";
        else if (plan.status === "RETURNED" || plan.paymentStatus === "REFUNDED") cStatus = "REVERSED";
        else if (plan.status === "DELIVERED" && deliveredAt) {
          const clearsAt = new Date(deliveredAt.getTime() + SETTINGS.returnWindowDays * DAY);
          if (plan.commissionPaid) {
            cStatus = "PAID";
            clearedAt = clearsAt;
          } else if (clearsAt.getTime() <= NOW.getTime()) {
            cStatus = "APPROVED";
            clearedAt = clearsAt;
          } else {
            cStatus = "CLEARING";
          }
        }
        await db.resellerCommission.create({
          data: {
            resellerId: resellerIds[reseller.key],
            orderId: order.id,
            orderItemId: item.id,
            productId: item.product.id,
            amountCents,
            rate,
            status: cStatus,
            source: "link",
            clearedAt,
            createdAt: placedAt,
          },
        });
        await db.orderItem.update({ where: { id: item.id }, data: { commissionCents: amountCents } });
      }
    }

    // Supplier settlements for delivered sub-orders
    if (plan.status === "DELIVERED" && deliveredAt) {
      const supplierCommissionByKey: Record<string, number | null> = { sokoni: 4, mavuno: 6, kicks254: 5, pixelpoint: 5 };
      for (const [supplierId, groupLines] of supplierGroups) {
        const grossCents = groupLines.reduce((s, l) => s + l.unitCostCents * l.quantity, 0);
        const supplierKey = Object.keys(supplierIds).find((key) => supplierIds[key] === supplierId)!;
        const feePct = supplierCommissionByKey[supplierKey] ?? 0;
        const commissionCents = Math.round((grossCents * feePct) / 100);
        const netCents = grossCents - commissionCents;
        const clearsAt = new Date(deliveredAt.getTime() + SETTINGS.returnWindowDays * DAY);
        let sStatus: SettlementStatus = "PENDING";
        let paidAt: Date | null = null;
        if (clearsAt.getTime() <= NOW.getTime()) {
          if (plan.settlementPaid) {
            sStatus = "PAID";
            paidAt = new Date(clearsAt.getTime() + DAY);
          } else {
            sStatus = "APPROVED";
          }
        }
        await db.supplierSettlement.create({
          data: {
            supplierId,
            subOrderId: subOrderBySupplier.get(supplierId) ?? null,
            orderId: order.id,
            grossCents,
            commissionCents,
            netCents,
            status: sStatus,
            createdAt: clearsAt,
            paidAt,
            paidById: paidAt ? finance.id : null,
          },
        });
      }
    }

    // Refund for the returned order
    if (plan.status === "RETURNED") {
      await db.refund.create({
        data: {
          orderId: order.id,
          amountCents: totalCents,
          reason: "One of the items arrived with a cracked cap and leaked. Customer returned the parcel.",
          status: "PROCESSED",
          processedById: support.id,
          createdAt: new Date(placedAt.getTime() + 7 * DAY),
          processedAt: new Date(placedAt.getTime() + 8 * DAY),
        },
      });
    }

    ordersByKey[oi] = { id: order.id, orderNumber, customer: plan.customer, totalCents, deliveryFeeCents, pointsRedeemed: 0, pointsRedeemedCents: 0, paymentStatus: plan.paymentStatus, status: plan.status, placedAt, deliveredAt };
  }
  console.log(`  ✓ ${orderPlans.length} orders with payments, sub-orders, commissions & settlements`);

  // Correct reseller totalSales = distinct orders that are cleared (APPROVED / PAID / CLEARING? cleared = APPROVED or PAID)
  for (const r of resellerDefs) {
    const clearedOrders = await db.resellerCommission.findMany({
      where: { resellerId: resellerIds[r.key], status: { in: ["APPROVED", "PAID"] } },
      distinct: ["orderId"],
      select: { orderId: true },
    });
    await db.reseller.update({ where: { id: resellerIds[r.key] }, data: { totalSales: clearedOrders.length } });
  }

  // Reseller clicks (realistic tracking history)
  const clickRows: Prisma.ResellerClickCreateManyInput[] = [];
  for (const r of resellerDefs) {
    if (r.status !== "APPROVED") continue;
    for (let i = 0; i < 24; i++) {
      const converted = i % 6 === 0 && r.key !== "amina";
      clickRows.push({
        resellerId: resellerIds[r.key],
        productId: prod[pick(Object.keys(prod))].id,
        path: "/product",
        ip: `102.68.${randomInt(1, 250)}.${randomInt(1, 250)}`,
        userAgent: "Mozilla/5.0 (Linux; Android 14) Chrome/131 Mobile",
        converted,
        orderId: converted ? ordersByKey[r.key === "grace" ? 7 : 2]?.id ?? null : null,
        createdAt: hoursAgo(randomInt(2, 24 * 20)),
      });
    }
  }
  await db.resellerClick.createMany({ data: clickRows });

  // Payouts
  await db.payout.create({
    data: { payeeType: "reseller", resellerId: resellerIds["grace"], amountCents: k(3000), method: "MPESA", status: "PAID", reference: "QK9GR4CE21", notes: "Monthly withdrawal to 0733000001", requestedAt: daysAgo(5), processedAt: daysAgo(4), processedById: finance.id },
  });
  await db.payout.create({
    data: { payeeType: "reseller", resellerId: resellerIds["kelvin"], amountCents: k(800), method: "MPESA", status: "REQUESTED", notes: "Withdraw to M-Pesa 0733000002", requestedAt: hoursAgo(20) },
  });
  await db.payout.create({
    data: { payeeType: "supplier", supplierId: supplierIds["mavuno"], amountCents: k(15000), method: "MPESA", status: "REQUESTED", notes: "Withdraw to M-Pesa 0711000002", requestedAt: hoursAgo(30) },
  });
  await db.payout.create({
    data: { payeeType: "supplier", supplierId: supplierIds["sokoni"], amountCents: k(40000), method: "MPESA", status: "PROCESSING", reference: null, notes: "Withdraw to M-Pesa 0711000001", requestedAt: daysAgo(2), processedAt: daysAgo(1), processedById: finance.id },
  });
  await db.payout.create({
    data: { payeeType: "supplier", supplierId: supplierIds["kicks254"], amountCents: k(20000), method: "BANK", status: "PAID", reference: "EQ-77120455", notes: "Bank transfer to Equity 017029184472", requestedAt: daysAgo(9), processedAt: daysAgo(8), processedById: finance.id },
  });

  // ── Loyalty, wishlist, reviews, tickets, quotes, etc. ───────────────────────
  // Loyalty accounts from paid orders
  for (const key of ["john", "grace", "david", "fatuma", "samuel", "mercy"] as const) {
    const u = users[key];
    const paidOrders = Object.values(ordersByKey).filter((o) => o.customer === key && o.paymentStatus === "PAID" && o.status !== "CANCELLED");
    let earned = 0;
    let spent = 0;
    for (const o of paidOrders) {
      const net = o.totalCents - o.deliveryFeeCents;
      earned += Math.max(1, Math.floor(net / 10000) * SETTINGS.pointsPerKes100);
      spent += net;
    }
    if (paidOrders.length === 0) continue;
    const tier = spent >= SETTINGS.tierVipCents ? "VIP" : spent >= SETTINGS.tierPlusCents ? "PLUS" : "STARTER";
    const account = await db.loyaltyAccount.create({ data: { userId: u.id, points: earned, lifetimeSpentCents: spent, tier } });
    for (const o of paidOrders) {
      const net = o.totalCents - o.deliveryFeeCents;
      const pts = Math.max(1, Math.floor(net / 10000) * SETTINGS.pointsPerKes100);
      await db.loyaltyTransaction.create({ data: { accountId: account.id, type: "EARN", points: pts, orderId: o.id, note: `Earned on order ${o.orderNumber}`, createdAt: o.deliveredAt ?? o.placedAt } });
    }
  }
  // Give John (VIP) a redeemed points history line so the loyalty page has both directions
  const johnAccount = await db.loyaltyAccount.findUnique({ where: { userId: custJohn.id } });
  if (johnAccount) {
    await db.loyaltyTransaction.create({ data: { accountId: johnAccount.id, type: "ADJUST", points: 250, note: "VIP welcome bonus", createdAt: daysAgo(35) } });
    await db.loyaltyAccount.update({ where: { id: johnAccount.id }, data: { points: { increment: 250 } } });
  }

  // Wishlists
  const wishlistPairs: [string, string][] = [
    ["john", "apple-macbook-air-m2-13"],
    ["john", "ps5-slim-digital-1tb"],
    ["john", "sony-wh-ch720n-headphones"],
    ["grace", "lg-55ur7800-4k-smart-tv"],
    ["grace", "nike-air-force-1-07-white"],
    ["david", "dell-inspiron-15-i7-13th-gen"],
    ["david", "dualsense-wireless-controller"],
    ["fatuma", "samsung-galaxy-a55-5g"],
    ["fatuma", "bruhm-5-5l-air-fryer"],
    ["samuel", "adidas-ultraboost-light"],
    ["mercy", "lg-190l-double-door-fridge"],
    ["mercy", "mika-2l-blender"],
  ];
  for (const [ck, slug] of wishlistPairs) {
    await db.wishlistItem.create({ data: { userId: users[ck].id, productId: prod[slug].id } });
  }

  // Reviews (approved ones drive the product rating aggregates below)
  type ReviewSeed = { slug: string; name: string; rating: number; title: string; body: string; status: "APPROVED" | "PENDING" | "REJECTED"; daysAgo: number; verified?: boolean; response?: string; userId?: string };
  const reviewSeeds: ReviewSeed[] = [
    { slug: "samsung-galaxy-a55-5g", name: "Brian M.", rating: 5, title: "Great phone for the price", body: "Battery lasts me a full day of calls and WhatsApp. The camera is a big upgrade from my old phone and the screen is very bright outdoors.", status: "APPROVED", daysAgo: 9, verified: true, userId: undefined },
    { slug: "samsung-galaxy-a55-5g", name: "Wanjiru K.", rating: 4, title: "Premium feel, solid battery", body: "Delivered next day in Nairobi, sealed box. Docked one star because the charger is not included, but the phone itself is excellent.", status: "APPROVED", daysAgo: 6, verified: true },
    { slug: "samsung-galaxy-a55-5g", name: "Dennis O.", rating: 5, title: "M-Pesa checkout was smooth", body: "Paid via M-Pesa and got my order the same afternoon. Phone is genuine, IMEI checked out.", status: "APPROVED", daysAgo: 3, verified: true },
    { slug: "hp-pavilion-15-i5-12th-gen", name: "Kevin M.", rating: 5, title: "Fast and clean", body: "Handles my coding work and dozens of browser tabs without breaking a sweat. The SSD makes booting almost instant.", status: "APPROVED", daysAgo: 15, verified: true },
    { slug: "hp-pavilion-15-i5-12th-gen", name: "Achieng O.", rating: 4, title: "Good for campus", body: "Light enough to carry to lectures and the battery lasts about 6 hours of note-taking and browsing. Great value.", status: "APPROVED", daysAgo: 11, verified: true },
    { slug: "hp-pavilion-15-i5-12th-gen", name: "Peter K.", rating: 3, title: "Fan gets loud under load", body: "Fine for office work, but the fan spins up when I open several heavy apps at once. Still good for the price.", status: "PENDING", daysAgo: 1, verified: true },
    { slug: "nike-air-force-1-07-white", name: "Sharon W.", rating: 5, title: "Original and clean", body: "Came with the box and tags, stitching is neat. True to size — I ordered my usual EU 38 and it fits perfectly.", status: "APPROVED", daysAgo: 8, verified: true },
    { slug: "nike-air-force-1-07-white", name: "Collins O.", rating: 5, title: "Fits perfectly", body: "Delivered in Mombasa within two days. The white leather is easy to wipe clean. Very happy with my pair.", status: "APPROVED", daysAgo: 5, verified: true },
    { slug: "bruhm-5-5l-air-fryer", name: "Mercy W.", rating: 5, title: "Game changer in the kitchen", body: "Fries and chicken wings come out crispy with very little oil. 5.5 litres is big enough for the whole family.", status: "APPROVED", daysAgo: 6, verified: true, userId: custMercy.id },
    { slug: "bruhm-5-5l-air-fryer", name: "Sam K.", rating: 4, title: "Works well, a bit bulky", body: "Does exactly what it says. Takes up some counter space but I am happy with how fast it cooks.", status: "APPROVED", daysAgo: 4, verified: true },
    { slug: "lg-190l-double-door-fridge", name: "Fatuma A.", rating: 4, title: "Cold drinks all day", body: "Quiet and cools fast. Delivery team brought it up three floors without complaining. The freezer could be a little bigger.", status: "APPROVED", daysAgo: 4, verified: true, userId: custFatuma.id, response: "Thank you Fatuma! Enjoy your new fridge. — CHAP Support" },
    { slug: "lg-190l-double-door-fridge", name: "Sam K.", rating: 5, title: "Great fridge for a small family", body: "Perfect size for our kitchen and the electricity bill has not changed noticeably. Recommended.", status: "APPROVED", daysAgo: 2, verified: true },
    { slug: "anker-powercore-10000", name: "Faith N.", rating: 5, title: "Lifesaver during power cuts", body: "Charges my phone three times before I need to plug it in. Compact enough for my handbag.", status: "APPROVED", daysAgo: 14, verified: true },
    { slug: "anker-powercore-10000", name: "Moses K.", rating: 4, title: "Solid power bank", body: "Genuine Anker product, comes with a USB-C cable. Gets slightly warm when charging fast but that's normal.", status: "APPROVED", daysAgo: 10, verified: true },
    { slug: "hisense-43a6k-4k-smart-tv", name: "Joseph M.", rating: 4, title: "Crisp picture, easy setup", body: "Netflix and YouTube work out of the box. The speakers are decent for a bedroom but I'd add a soundbar for the living room.", status: "APPROVED", daysAgo: 7, verified: true },
    { slug: "hisense-43a6k-4k-smart-tv", name: "Lilian A.", rating: 4, title: "Good value 4K TV", body: "Colours look natural and 4K videos on YouTube are sharp. Delivery to Nakuru took two days.", status: "APPROVED", daysAgo: 5, verified: true },
    { slug: "hisense-43a6k-4k-smart-tv", name: "Anonymous", rating: 2, title: "Screen cracked on arrival", body: "The TV arrived with a cracked screen. Support arranged a replacement but it took a week.", status: "REJECTED", daysAgo: 9, response: "We're sorry this happened — the courier mishap was resolved with a free replacement. Please contact support if anything else is needed." },
    { slug: "oraimo-freepods-4", name: "Naomi W.", rating: 5, title: "ANC is surprisingly good", body: "Blocks out matatu noise and the battery lasts my whole commute plus a workout. Great earbuds for the price.", status: "APPROVED", daysAgo: 6, verified: true },
    { slug: "oraimo-freepods-4", name: "Elvis O.", rating: 4, title: "Good sound, decent case", body: "Bass is strong. The case is a bit bulky in the pocket but charging is fast.", status: "APPROVED", daysAgo: 4, verified: true },
    { slug: "oraimo-freepods-4", name: "Cynthia M.", rating: 5, title: "Bought a second pair", body: "Gifted my first pair to my sister and ordered another. Calls are clear even outdoors.", status: "PENDING", daysAgo: 1, verified: true },
    { slug: "jbl-go-4-speaker", name: "Dennis K.", rating: 5, title: "Big sound in a small body", body: "Surprisingly loud and clear for its size. Took it to the beach, survived a splash with no problem.", status: "APPROVED", daysAgo: 8, verified: true },
    { slug: "jbl-go-4-speaker", name: "Ann W.", rating: 4, title: "Nice little speaker", body: "Great for podcasts and music in a small room. Battery is about 6–7 hours in real use.", status: "APPROVED", daysAgo: 3, verified: true },
    { slug: "cerave-moisturising-lotion-473ml", name: "Wanjiku N.", rating: 5, title: "Dermatologist approved", body: "My skin has never been softer. Fragrance-free and doesn't irritate my sensitive skin.", status: "APPROVED", daysAgo: 9, verified: true },
    { slug: "cerave-moisturising-lotion-473ml", name: "Brian O.", rating: 5, title: "Big bottle, great price", body: "473ml lasts ages. Original product, arrived sealed.", status: "APPROVED", daysAgo: 5, verified: true },
    { slug: "sony-wh-ch720n-headphones", name: "Martin K.", rating: 4, title: "Light and comfortable", body: "Wore them for a 5-hour flight and forgot I had them on. Noise cancelling is good, not quite top-tier but excellent at this price.", status: "APPROVED", daysAgo: 7, verified: true },
    { slug: "sony-wh-ch720n-headphones", name: "Shirlene A.", rating: 5, title: "Battery lasts forever", body: "I charge them once a week. Pairing with both my laptop and phone at the same time is super convenient.", status: "PENDING", daysAgo: 0, verified: true },
    { slug: "vans-old-skool-classic", name: "Timothy W.", rating: 5, title: "Classic and durable", body: "Second pair of Old Skools. Quality is exactly what you expect from Vans.", status: "APPROVED", daysAgo: 6, verified: true },
  ];

  for (const rv of reviewSeeds) {
    const p = prod[rv.slug];
    if (!p) continue;
    await db.review.create({
      data: {
        productId: p.id,
        userId: rv.userId ?? null,
        name: rv.name,
        rating: rv.rating,
        title: rv.title,
        body: rv.body,
        verifiedPurchase: rv.verified ?? false,
        status: rv.status,
        adminResponse: rv.response ?? null,
        createdAt: hoursAgo(rv.daysAgo * 24 + randomInt(1, 12)),
      },
    });
  }
  // Recalculate product rating aggregates from APPROVED reviews; give un-reviewed active products a modest default.
  for (const [slug, p] of Object.entries(prod)) {
    const agg = await db.review.aggregate({ where: { productId: p.id, status: "APPROVED" }, _avg: { rating: true }, _count: { _all: true } });
    const avg = agg._avg.rating ? Math.round(agg._avg.rating * 10) / 10 : 0;
    await db.product.update({ where: { id: p.id }, data: { ratingAvg: avg, ratingCount: agg._count._all } });
    void slug;
  }

  // Newsletter subscribers
  await db.newsletterSubscriber.createMany({
    data: [
      { email: "john.kamau@gmail.com", phone: "0722000001", source: "homepage", consentedAt: daysAgo(40) },
      { email: "grace.achieng@gmail.com", phone: "0722000002", source: "checkout", consentedAt: daysAgo(25) },
      { email: "fatuma.ali@gmail.com", phone: "0722000004", source: "homepage", consentedAt: daysAgo(15) },
      { email: "mercy.wanjiru@gmail.com", phone: "0722000006", source: "footer", consentedAt: daysAgo(9) },
      { email: "kevin.omondi@gmail.com", phone: null, source: "homepage", consentedAt: daysAgo(4) },
      { email: "shopwithfaith@gmail.com", phone: "0745123456", source: "blog", consentedAt: daysAgo(2) },
    ],
  });

  // Support tickets
  const t1 = await db.supportTicket.create({
    data: {
      number: `TKT-${randomCode(6)}`,
      userId: custFatuma.id,
      name: custFatuma.name,
      email: custFatuma.email,
      phone: custFatuma.phone,
      subject: "M-Pesa payment not reflecting on my order",
      category: "Payments",
      orderId: ordersByKey[11].id,
      status: "OPEN",
      priority: "URGENT",
      createdAt: hoursAgo(4),
      messages: {
        create: [
          { authorId: custFatuma.id, authorRole: "customer", body: "Hi, I placed an order about 4 hours ago and paid via M-Pesa but the order still shows awaiting payment. The money left my account. Order " + ordersByKey[11].orderNumber + ". Please help.", createdAt: hoursAgo(4) },
        ],
      },
    },
  });
  void t1;

  await db.supportTicket.create({
    data: {
      number: `TKT-${randomCode(6)}`,
      userId: custMercy.id,
      name: custMercy.name,
      email: custMercy.email,
      phone: custMercy.phone,
      subject: "Return request for damaged CeraVe bottle",
      category: "Returns",
      orderId: ordersByKey[13].id,
      status: "IN_PROGRESS",
      priority: "NORMAL",
      assignedToId: support.id,
      createdAt: daysAgo(3, 11),
      messages: {
        create: [
          { authorId: custMercy.id, authorRole: "customer", body: "The CeraVe lotion bottle arrived cracked and leaking. I have photos. I would like a refund for the damaged item.", createdAt: daysAgo(3, 11) },
          { authorId: support.id, authorRole: "staff", body: "Hello Mercy, we're sorry about that. We've submitted the return request to the order and our courier will collect the parcel. Once received, the refund will be processed to your M-Pesa.", createdAt: daysAgo(3, 14) },
          { authorId: support.id, authorRole: "staff", body: "Internal: courier pickup booked for tomorrow morning. Refund request created on the order.", internal: true, createdAt: daysAgo(3, 14) },
        ],
      },
    },
  });

  await db.supportTicket.create({
    data: {
      number: `TKT-${randomCode(6)}`,
      name: "Eunice Wairimu",
      email: "procurement@riversideacademy.ac.ke",
      phone: "0728111222",
      subject: "Bulk quote for 20 staff laptops",
      category: "B2B & Bulk Orders",
      status: "RESOLVED",
      priority: "HIGH",
      assignedToId: ops.id,
      resolvedAt: daysAgo(1, 16),
      createdAt: daysAgo(2, 9),
      messages: {
        create: [
          { authorId: ops.id, authorRole: "staff", body: "Hello Eunice, thank you for reaching out. I've created a B2B quote request for you — our sales team will email a formal quotation within 24 hours. Deliveries to Kileleshwa are free for orders over KES 10,000.", createdAt: daysAgo(2, 11) },
          { authorId: ops.id, authorRole: "staff", body: "Internal: quote sent and accepted. Handled via the B2B quotes pipeline.", internal: true, createdAt: daysAgo(1, 16) },
        ],
      },
    },
  });

  await db.supportTicket.create({
    data: {
      number: `TKT-${randomCode(6)}`,
      name: "Mercy Wanjiru",
      email: "mercy.wanjiru@gmail.com",
      phone: "0722000006",
      subject: "Can I change my delivery address?",
      category: "Orders & Tracking",
      userId: custMercy.id,
      status: "OPEN",
      priority: "LOW",
      createdAt: hoursAgo(2),
      messages: {
        create: [{ authorId: custMercy.id, authorRole: "customer", body: "I ordered a washing machine and blender a few days ago. I now need the delivery sent to Naivasha instead of Nakuru town. Is that possible?", createdAt: hoursAgo(2) }],
      },
    },
  });

  // B2B quote requests
  const quoteItemsNew = [
    { productId: prod["hp-pavilion-15-i5-12th-gen"].id, name: "HP Pavilion 15 Core i5 12th Gen (16GB RAM)", quantity: 20, notes: "16GB RAM preferred, 512GB SSD" },
    { productId: prod["hp-laserjet-m141w-printer"].id, name: "HP LaserJet M141w Wireless Printer", quantity: 5, notes: "Wireless required" },
  ];
  await db.quoteRequest.create({
    data: {
      number: `QT-${NOW.getFullYear()}-${randomCode(5)}`,
      businessName: "Riverside Academy",
      contactName: "Eunice Wairimu",
      email: "procurement@riversideacademy.ac.ke",
      phone: "0728111222",
      county: "Nairobi",
      deliveryTown: "Kileleshwa",
      items: quoteItemsNew,
      notes: "Need delivery to our Kileleshwa campus office before the new school term. Please include VAT and 3-year warranty costs.",
      status: "NEW",
      createdAt: hoursAgo(20),
    },
  });
  await db.quoteRequest.create({
    data: {
      number: `QT-${NOW.getFullYear()}-${randomCode(5)}`,
      businessName: "Savannah Hotels Ltd",
      contactName: "James Mwangi",
      email: "james.mwangi@savannahhotels.co.ke",
      phone: "0733444555",
      county: "Nairobi",
      deliveryTown: "Westlands",
      items: [
        { productId: prod["samsung-galaxy-a55-5g"].id, name: "Samsung Galaxy A55 5G — 8GB/128GB", quantity: 8, notes: "For front-office and housekeeping teams" },
        { productId: prod["lg-55ur7800-4k-smart-tv"].id, name: "LG 55\" UR7800 4K Smart TV", quantity: 4, notes: "For guest rooms" },
      ],
      notes: "Looking for a corporate discount and delivery to two hotel properties next week.",
      status: "QUOTED",
      quoteTotalCents: k(8 * 44499 + 4 * 62499),
      quoteNotes: "Quotation valid for 14 days. Includes delivery to Westlands and Parklands properties. Payment by bank transfer within 7 days of invoice.",
      handledById: ops.id,
      createdAt: daysAgo(4, 9),
      updatedAt: daysAgo(3, 12),
    },
  });
  await db.quoteRequest.create({
    data: {
      number: `QT-${NOW.getFullYear()}-${randomCode(5)}`,
      businessName: "Nairobi Digital Agency",
      contactName: "Pauline Nyambura",
      email: "accounts@nairobidigital.agency",
      phone: "0711222333",
      county: "Nairobi",
      deliveryTown: "Kilimani",
      items: [
        { productId: prod["dell-inspiron-15-i7-13th-gen"].id, name: "Dell Inspiron 15 Core i7-1355U 16GB/512GB", quantity: 6, notes: "Developer laptops" },
        { productId: prod["hp-24f-238-inch-monitor"].id, name: "HP 24F 23.8\" Full HD IPS Monitor", quantity: 6, notes: "One per developer" },
      ],
      notes: "Repeat customer. Please apply our corporate pricing.",
      status: "WON",
      quoteTotalCents: k(6 * 105999 + 6 * 19499 - 30000),
      quoteNotes: "Special project price including delivery to Kilimani. Paid via bank transfer. Order delivered.",
      handledById: finance.id,
      createdAt: daysAgo(14, 10),
      updatedAt: daysAgo(6, 15),
    },
  });

  // Sample outbound notifications
  await db.notification.createMany({
    data: [
      { userId: custJohn.id, channel: "EMAIL", template: "order_confirmed", to: custJohn.email, subject: `Order ${ordersByKey[0].orderNumber} confirmed — CHAP`, body: "Thank you for shopping with CHAP. Your payment has been confirmed and your order is being processed.", status: "SENT", provider: "smtp", orderId: ordersByKey[0].id, sentAt: daysAgo(28, 10) },
      { userId: custGrace.id, channel: "SMS", template: "order_shipped", to: custGrace.phone, body: `Your CHAP order ${ordersByKey[1].orderNumber} has been shipped. Track it at chap.co.ke/track`, status: "SENT", provider: "africastalking", orderId: ordersByKey[1].id, sentAt: daysAgo(22, 12) },
      { userId: custJohn.id, channel: "WHATSAPP", template: "order_delivered", to: custJohn.phone, body: `Your CHAP order ${ordersByKey[0].orderNumber} has been delivered. Thank you for shopping with CHAP!`, status: "SENT", provider: "meta", orderId: ordersByKey[0].id, sentAt: daysAgo(26, 15) },
      { userId: custFatuma.id, channel: "EMAIL", template: "order_cancelled", to: custFatuma.email, subject: "Your order was cancelled", body: "Your order was cancelled as requested. No payment was taken.", status: "SENT", provider: "smtp", orderId: ordersByKey[11].id, sentAt: hoursAgo(4) },
      { userId: custMercy.id, channel: "EMAIL", template: "refund_processed", to: custMercy.email, subject: "Your refund has been processed — CHAP", body: `A refund of KES 4,947 has been processed to your M-Pesa for order ${ordersByKey[13].orderNumber}.`, status: "SENT", provider: "smtp", orderId: ordersByKey[13].id, sentAt: daysAgo(2, 11) },
      { userId: custMercy.id, channel: "SMS", template: "order_out_for_delivery", to: custMercy.phone, body: `Your CHAP order ${ordersByKey[6].orderNumber} is out for delivery today.`, status: "PENDING", provider: null, orderId: ordersByKey[6].id },
    ],
  });

  // Analytics events
  const events: Prisma.AnalyticsEventCreateManyInput[] = [];
  const topForEvents = ["samsung-galaxy-a55-5g", "hp-pavilion-15-i5-12th-gen", "nike-air-force-1-07-white", "bruhm-5-5l-air-fryer", "lg-190l-double-door-fridge", "oraimo-freepods-4", "hisense-43a6k-4k-smart-tv", "infinix-hot-50-pro", "jbl-go-4-speaker", "ps5-slim-digital-1tb", "hisense-43a6k-4k-smart-tv", "xiaomi-redmi-note-14"];
  for (const [ti, slug] of topForEvents.entries()) {
    const p = prod[slug];
    const count = 70 - ti * 4;
    for (let i = 0; i < count; i++) {
      events.push({ type: "product_view", productId: p.id, userId: i % 5 === 0 ? custJohn.id : null, sessionKey: `seed-${randomCode(8)}`, meta: { source: ["homepage", "search", "category", "direct"][i % 4] }, createdAt: hoursAgo(randomInt(1, 24 * 30)) });
    }
  }
  for (let i = 0; i < 64; i++) events.push({ type: "add_to_cart", productId: prod[pick(["samsung-galaxy-a55-5g", "hp-pavilion-15-i5-12th-gen", "bruhm-5-5l-air-fryer", "nike-air-force-1-07-white", "oraimo-freepods-4"])].id, sessionKey: `seed-${randomCode(8)}`, createdAt: hoursAgo(randomInt(1, 24 * 30)) });
  for (let i = 0; i < 26; i++) events.push({ type: "checkout_started", sessionKey: `seed-${randomCode(8)}`, createdAt: hoursAgo(randomInt(1, 24 * 30)) });
  for (const o of Object.values(ordersByKey)) {
    if (o.paymentStatus === "PAID") events.push({ type: "purchase", userId: o.customer ? users[o.customer].id : null, meta: { orderNumber: o.orderNumber, totalCents: o.totalCents }, createdAt: o.placedAt });
  }
  for (let i = 0; i < 90; i++) events.push({ type: "search", meta: { source: "seed" }, createdAt: hoursAgo(randomInt(1, 24 * 25)) });
  await db.analyticsEvent.createMany({ data: events });

  // Search logs (with demand + zero-result sourcing opportunities)
  const positiveTerms: [string, number, number][] = [["laptop", 12, 9], ["samsung", 9, 7], ["air fryer", 5, 6], ["nike", 6, 5], ["fridge", 4, 4], ["headphones", 8, 5], ["blender", 3, 3], ["ps5", 4, 3], ["smart tv", 5, 4]];
  const zeroTerms: [string, number][] = [["airpods", 5], ["solar panel", 4], ["iphone 15", 4], ["gaming chair", 3], ["solar inverter", 3], ["playstation 5 disc", 2]];
  const searchRows: Prisma.SearchLogCreateManyInput[] = [];
  for (const [term, results, count] of positiveTerms) {
    for (let i = 0; i < count; i++) searchRows.push({ term, resultCount: results, userId: i % 3 === 0 ? custJohn.id : null, createdAt: hoursAgo(randomInt(2, 24 * 25)) });
  }
  for (const [term, count] of zeroTerms) {
    for (let i = 0; i < count; i++) searchRows.push({ term, resultCount: 0, userId: null, createdAt: hoursAgo(randomInt(2, 24 * 20)) });
  }
  await db.searchLog.createMany({ data: searchRows });

  // Audit trail samples
  await db.auditLog.createMany({
    data: [
      { actorId: admin.id, actorRole: "SUPER_ADMIN", actorName: admin.name, action: "settings.updated", entity: "Setting", entityId: "store", meta: { freeDeliveryThresholdCents: SETTINGS.freeDeliveryThresholdCents }, createdAt: daysAgo(30) },
      { actorId: ops.id, actorRole: "OPS_MANAGER", actorName: ops.name, action: "supplier.status", entity: "Supplier", entityId: supplierIds["mavuno"], meta: { from: "PENDING", to: "APPROVED" }, createdAt: daysAgo(60) },
      { actorId: ops.id, actorRole: "OPS_MANAGER", actorName: ops.name, action: "reseller.status", entity: "Reseller", entityId: resellerIds["grace"], meta: { from: "PENDING", to: "APPROVED", code: "CHAP-GRACE7K" }, createdAt: daysAgo(40) },
      { actorId: pm.id, actorRole: "PRODUCT_MANAGER", actorName: pm.name, action: "product.approved", entity: "Product", entityId: prod["nunix-2l-digital-air-fryer"].id, meta: { note: "pending supplier submission from Mavuno Home & Living" }, createdAt: daysAgo(0, 8) },
      { actorId: admin.id, actorRole: "SUPER_ADMIN", actorName: admin.name, action: "campaign.created", entity: "Campaign", entityId: campaignIds["super-deals-week"], meta: { name: "Super Deals Week", slug: "super-deals-week" }, createdAt: hoursAgo(48) },
      { actorId: finance.id, actorRole: "FINANCE_MANAGER", actorName: finance.name, action: "payout.paid", entity: "Payout", entityId: "seed-payout-grace", meta: { amountCents: k(3000), reference: "QK9GR4CE21" }, createdAt: daysAgo(4) },
      { actorId: finance.id, actorRole: "FINANCE_MANAGER", actorName: finance.name, action: "payment.manual_confirmed", entity: "Order", entityId: ordersByKey[0].id, meta: { reference: "QK7H2M9X1A" }, createdAt: daysAgo(28, 10) },
      { actorId: support.id, actorRole: "SUPPORT", actorName: support.name, action: "ticket.reply", entity: "SupportTicket", entityId: "seed-ticket-return", meta: { internal: false }, createdAt: daysAgo(3, 14) },
      { actorId: ops.id, actorRole: "OPS_MANAGER", actorName: ops.name, action: "order.shipped", entity: "Order", entityId: ordersByKey[5].id, meta: { courier: "Speedaf Express" }, createdAt: hoursAgo(24 * 5) },
      { actorId: pm.id, actorRole: "PRODUCT_MANAGER", actorName: pm.name, action: "bundle.created", entity: "Bundle", entityId: "seed-bundle", meta: { name: "Laptop Starter Kit", items: 4 }, createdAt: daysAgo(20) },
    ],
  });

  // ── Summary & credentials ───────────────────────────────────────────────────
  const counts = {
    users: await db.user.count(),
    products: await db.product.count(),
    activeProducts: await db.product.count({ where: { status: "ACTIVE" } }),
    orders: await db.order.count(),
    reviews: await db.review.count(),
    coupons: await db.coupon.count(),
  };
  console.log("\n✅ Seed complete:", counts);
  console.log("\nDemo logins (change these in production!):");
  console.log(`  Super Admin     admin@chap.co.ke        / ${PASSWORDS.admin}`);
  console.log(`  Ops Manager     ops@chap.co.ke          / ${PASSWORDS.staff}`);
  console.log(`  Product Manager products@chap.co.ke     / ${PASSWORDS.staff}`);
  console.log(`  Finance Manager finance@chap.co.ke      / ${PASSWORDS.staff}`);
  console.log(`  Support         support@chap.co.ke      / ${PASSWORDS.staff}`);
  console.log(`  Customer        john.kamau@gmail.com    / ${PASSWORDS.customer}`);
  console.log(`  Supplier        orders@sokonited.co.ke  / ${PASSWORDS.supplier}`);
  console.log(`  Reseller        grace.wanjiku.reseller@gmail.com / ${PASSWORDS.reseller}`);
  console.log("  Reseller code: CHAP-GRACE7K · Try /?ref=CHAP-GRACE7K to simulate a referral click");
}

main()
  .catch((err) => {
    console.error("❌ Seed failed:", err);
    process.exitCode = 1;
  })
  .finally(async () => {
    await db.$disconnect();
  });

# CHAP.CO.KE — Kenyan hybrid ecommerce, supplier marketplace, dropshipping & reseller platform

**CHAP Super Deals. Smart Shopping.**

A complete, production-oriented ecommerce platform built for the Kenyan market: a consumer storefront, a supplier marketplace with dropshipping fulfilment, a reseller/affiliate programme with commissions paid out via M-Pesa, B2B quotations, a profitability engine that guards every price and discount, and a full operations admin portal.

Built with **Next.js 15 (App Router) · TypeScript · Tailwind CSS · Prisma · PostgreSQL**, with genuine **Safaricom Daraja M-Pesa STK Push** integration, email/SMS/WhatsApp notification adapters, S3-compatible storage and PWA support.

---

## 1. What is included

### Storefront (`/`)
- **Homepage**: rotating announcement bar, search with autocomplete, campaign-driven hero carousel, promo strips, category tiles, CHAP Super Deals with live countdowns, trending, best sellers, electronics, home & kitchen, sneakers & fashion, personalised recommendations, new arrivals, recently viewed, newsletter and blog teasers.
- **Catalogue & search**: `/products`, `/category/[slug]`, filters (price, brand, category, rating, availability, discount, condition, size/colour options), 7 sort orders, typo tolerance ("did you mean"), search suggestions API, search logging (including zero-result demand signals).
- **Product pages**: multi-image gallery with thumbnails, swipe, click-zoom and full-screen viewer; price/discount, variants (RAM/storage/size etc.), stock, delivery estimate, warranty, quantity selector, add-to-cart + buy-now, wishlist, verified reviews, frequently bought together, bundles, related products, WhatsApp share, product JSON-LD & breadcrumbs. A fixed mobile bottom navigation bar (Home, Shop, Deals, Cart, Account) keeps browsing one tap away on phones.
- **Registration, verification & rewards**: new sign-ups receive a branded verification email (24-hour signed link), a personal one-time welcome discount coupon, and a customer referral link. Unverified accounts see a resend banner in the account portal; `/verify-email` confirms the address. Referred friends get a boosted welcome discount and referrers earn a reward coupon when the friend's first order is delivered.
- **Cart & checkout**: guest or logged-in checkout, saved addresses, county/town delivery quote, pickup points, coupons, loyalty point redemption, order notes, **M-Pesa STK Push** (Paybill or Buy Goods/Till), **Lipa Mdogo Mdogo** weekly installments on eligible electronics (phones, tablets, laptops, computers, TVs, audio, gaming and home appliances — not fashion or beauty; 30% deposit, 4/8/12/24 weeks, 10% flat interest on the financed balance, stock reserved until fully paid), **pay on delivery** (cash on delivery) with risk controls, and manual payment (invoice/bank transfer confirmed by finance).
- **Order tracking** (`/track`) by order number + email/phone, installment plan schedule + "pay next installment" link, customer account dashboard (/account: profile, addresses, orders, Lipa Mdogo Mdogo plan progress, returns/refunds, wishlist, loyalty tier & points, support tickets).
- **Branded PDF invoices & receipts**: every order gets a downloadable or emailable A4 invoice/receipt generated on demand with the CHAP logo letterhead, itemised table, totals, Lipa Mdogo Mdogo interest breakdown and a clear **PAID** / **NOT PAID** badge, watermark and balance-due summary. Available from checkout success, order tracking (signed guest token), account order pages and the admin order view; invoices are auto-attached to order-placed emails and paid receipts to payment-confirmation emails when SMTP is configured. Invoices use `INV-…` and receipts `RCP-…` document numbers; downloads live at `/api/orders/[orderNumber]/document?type=invoice|receipt`.
- **SEO, AI/LLM discovery & marketing**: dynamic metadata (titles, descriptions, keywords, canonical, Open Graph/Twitter cards), JSON-LD (OnlineStore, WebSite, Product with offers/returns/shipping, BreadcrumbList, ItemList, FAQPage, Article), `robots.txt` welcoming AI answer engines, `/llms.txt` + `/llms-full.txt` machine-readable store/catalogue files, and high-intent landing pages for `/lipa-mdogo-mdogo` and `/pay-on-delivery`.
- **Content**: blog with Markdown-style renderer, FAQ (with FAQ JSON-LD), policy pages (shipping, returns, privacy, terms, about) with admin overrides, SEO landing pages at `/l/[slug]`, dynamic sitemap, robots.txt, PWA manifest, service worker with offline page.

### Admin portal (`/admin`) — staff-only
Role-based access across five staff roles: `SUPER_ADMIN`, `OPS_MANAGER`, `PRODUCT_MANAGER`, `FINANCE_MANAGER`, `SUPPORT`. Every server action enforces its own role checks.

- **Dashboard**: live revenue, net revenue, COGS, gross profit, contribution profit, AOV, conversion rate, refund rate, work queues and automated business-intelligence alerts.
- **Orders**: search/filter, order detail with items + private cost/profit breakdown, supplier sub-orders and deadlines, payments (query M-Pesa status, confirm manual payment, confirm COD), shipments, status transitions, cancellations, returns/refunds, reseller commissions.
- **Products & submissions**: full create/edit form (including editable URL slug and SKU), private cost & margin panel, profitability floor warnings with Super Admin override, quick price/stock updates, full variant/option CRUD (price, compare-at, cost, stock, attributes, availability with automatic parent stock sync), supplier offers, activation/disable/delete; supplier submission review with final retail price, featured flag, approve/reject + reason.
- **Catalogue structure**: categories (two-level tree, slugs, imagery, SEO fields, visibility, sort order and category-level minimum-margin floors) and brands (rename safely across linked products, optional primary category, logo and description). Deletion is guarded while products or subcategories still reference a record.
- **Inventory**: low-stock alerts with inline quick restock, warehouses, warehouse-level stock rows, stock adjustments (audit-logged).
- **Delivery & zones**: edit or create county delivery zones (base fee, per-kg fee, ETA window, COD rules, towns, active flag), delete unused zones with pickup-point protection, and manage pickup points per zone.
- **Pricing engine**: every product's contribution profit, margin, break-even, minimum viable price, suggested retail price, max safe discount; filter by loss-making / below-floor / low-margin / healthy; apply new prices inline.
- **Suppliers & resellers**: verification (approve/reject/suspend), platform fee on supplier settlements, reseller approval/suspension, commission balances, clicks, conversion, low-conversion flags.
- **Payouts & finance**: supplier/reseller payout queue (approve, processing, reject, mark paid with reference – which settles commissions/settlements), supplier settlements, payment ledger and refund queue.
- **Marketing**: campaigns (flash/daily/weekend/seasonal…) with editable slugs, schedules and deal pricing guarded by the profit floor; coupons; bundles (bundle builder with live pricing preview, fixed-price validation & margin flags); banners (create, edit, schedule, toggle, delete); newsletter audience (subscriber list, manual opt-in, unsubscribe/resubscribe, delete and CSV export).
- **Support & B2B**: shared ticket inbox with replies/internal notes/status changes; quote pipeline with printable quotation for the customer.
- **Content & people**: blog editor, FAQs, policy/landing pages, reviews moderation + public responses, users & staff accounts (create staff, change roles, suspend/reactivate; Super Admin only where required).
- **Welcome discounts & referrals (Settings)**: configure the new-account welcome discount (%, minimum spend, cap, validity), enable/disable customer referrals, set the referred-friend discount and the referrer reward amount, minimum spend and expiry. Accounts can share their link and track pending/rewarded referrals under `/account/referrals`.
- **Users, roles & staff**: searchable account directory with dedicated user profile pages (contact details, saved addresses, recent orders, support tickets, loyalty activity, supplier/reseller links), role changes (Super Admin only) and immediate suspend/reactivate controls that revoke active sessions.
- **Responsive portal shell**: grouped sidebar navigation with live work-queue badges on desktop, plus a full-height slide-over mobile navigation drawer (rendered in a body portal, focus-trapped, scroll-locked) and compact header for phones and tablets. Admin pages use responsive, overflow-safe grids and scrollable tables.
- **Campaign management**: dedicated `/admin/campaigns/new` creation page and `/admin/campaigns/[id]/edit` page, campaign manager for deal products and deal-price checks, plus dedicated new/edit product pages with drag-and-drop image uploads (up to 8 gallery images, automatic browser resizing, reorder / choose main image, or paste URLs). Uploaded images persist in the database-backed media library when no S3 bucket is configured.
- **Analytics & BI**: site traffic (page views and unique visitors with automatic storefront page-view tracking), conversion funnel from page views → product views → add to cart → checkout started → purchases, 14-day traffic trend, top pages, top searches & zero-result searches, event mix, product views vs sales with links to full **per-product analytics reports** (`/admin/products/[id]/analytics`) covering views, unique viewers, add-to-cart rate, paid orders, revenue, profit, conversion, returns, 14-day trend and recent paid orders; plus reseller leaderboard, coupon performance and automated alerts.
- **Audit log**: every significant mutation with actor, role, entity, metadata.
- **Settings**: support contacts, COD limits & high-risk threshold, free-delivery threshold, return window, supplier deadline, loyalty rates/tiers/multipliers, reseller commission & minimum withdrawal, payment fee assumption, delivery subsidy, low-margin threshold, review auto-approval, hero autoplay. Integration status is read from environment variables.

### Supplier portal (`/supplier`) — `SUPPLIER` role
Dashboard (live products, open orders, available balance), product submission & editing (resubmits disabled products for review), my products, orders (confirm, dispatch with courier/tracking, mark delivered with proof, report unable-to-fulfil), settlements & payout requests.

### Reseller portal (`/reseller`) — `RESELLER` role
Dashboard (referral link + share tools, balances, clicks/conversion, recent commissions, leaderboard, badges), product catalogue with commission amounts and per-product share links (copy, WhatsApp, Facebook, X, native share), commission history with filters, withdrawal requests to M-Pesa, full leaderboard.

### B2B & bulk (`/b2b`)
Quote request form (business details, multiple line items with quantities/notes), quote lookup/printable quote page via secure access cookie, admin quote management.

---

## 2. Tech stack

| Layer | Choice |
| --- | --- |
| Framework | Next.js 15 (App Router, Server Components, Server Actions) |
| Language | TypeScript (strict) |
| Styling | Tailwind CSS 3 with a custom CHAP design system |
| Database | PostgreSQL + Prisma ORM 6 |
| Auth | First-party sessions: scrypt password hashing, hashed session tokens in DB, HTTP-only cookie, role helpers in `src/lib/auth.ts` |
| Payments | Safaricom Daraja STK Push (STK initiate, callback verification, status query) |
| Notifications | Nodemailer (SMTP), Africa's Talking SMS, Meta WhatsApp Cloud API — all with console fallback |
| Storage | Database-backed media library by default (`/api/media/[id]`); any S3-compatible bucket when configured |
| Tests | Vitest (pure business logic) |
| PWA | `src/app/manifest.ts`, `public/sw.js`, official `public/logo/fav.png` icon |

---

## 3. Quick start

### Prerequisites
- Node.js **20+** (tested on Node 24)
- PostgreSQL **14+** (tested on PostgreSQL 18)
- npm

### 3.1 Install dependencies
```bash
npm install
```
`postinstall` runs `prisma generate`.

### 3.2 Start PostgreSQL

**Option A — Docker (matches `.env.example`):**
```bash
docker compose up -d
```
This starts PostgreSQL 16 with user `chap`, password `chap_dev_password`, database `chap` on port 5432.

**Option B — your own PostgreSQL server:**
Create a database and set `DATABASE_URL` in `.env`, e.g.
`postgresql://postgres:YOUR_PASSWORD@localhost:5432/chap?schema=public`.

**Option C — private dev database, no Docker/admin rights (Windows, macOS, Linux):**
If PostgreSQL binaries are installed (e.g. the standard PostgreSQL 18 install), this creates a self-contained
cluster inside your user profile on port `55432` and starts it:
```bash
npm run db:local:start   # first run initialises + starts it; prints DATABASE_URL
# → DATABASE_URL="postgresql://chap@127.0.0.1:55432/chap?schema=public"
npm run db:local:status
npm run db:local:stop    # stop it when you're done for the day
```
The data lives in `%LOCALAPPDATA%\chap\pgdata` on Windows (`~/.local/share/chap/pgdata` elsewhere). Set
`PG_BIN` if the PostgreSQL binaries are in a non-standard folder, or `CHAP_PG_PORT` to change the port.

### 3.3 Configure environment
Copy `.env.example` to `.env` (a ready `.env` is created for local development) and set at minimum:
```env
DATABASE_URL="postgresql://chap:chap_dev_password@localhost:5432/chap?schema=public"
APP_URL="http://localhost:3000"
NEXT_PUBLIC_APP_URL="http://localhost:3000"
# In production use the canonical domain: https://chap.co.ke
SESSION_SECRET="<long random string>"
CRON_SECRET="<long random string>"
```
See section 5 for M-Pesa, SMTP, SMS, WhatsApp and storage variables.

### 3.4 Create the schema and seed demo data
```bash
npm run db:deploy    # applies prisma/migrations (production-safe)
npm run db:seed      # clears + seeds realistic Kenyan demo data and SVG artwork
```
> In active development you can use `npm run db:migrate` (`prisma migrate dev`) instead of `db:deploy` when changing the schema.

### 3.5 Run
```bash
npm run dev          # http://localhost:3000
# or
npm run build && npm start
```

### 3.6 Optional: import the Lipa Mdogo Mdogo catalogue
```bash
npm run import:lmm   # 104 products, 689 product images + 12 brand logos → PostgreSQL + public/
```
`scripts/import-lipamdogomdogo.mjs` reads the public WooCommerce Store API of
[lipamdogomdogo.com](https://lipamdogomdogo.com/) and imports its phones, tablets, smart TVs and
home appliances on top of the seeded CHAP data (run `npm run db:seed` first). Cars, motorbikes and
land/property listings from the source are deliberately excluded. It is **idempotent**: every
imported product uses SKU `LMM-<sourceId>` and variants `LMM-V-<variationId>`, so re-running updates
them without touching CHAP's own products. What it does:

- **Products** — names, prices, attributes, specs, variation prices/options and stock are mapped into
  existing CHAP categories: phones/tablets → Phones & Tablets, smart TVs → TVs, washing machines →
  Home Appliances. Descriptions, highlights and SEO copy are written fresh from the factual specs.
- **Images** — product galleries are downloaded as optimised WebP (≤600px) into
  `public/products/lmm/<slug>/`, tracked in `public/products/lmm/manifest.json` + `CREDITS.md`.
- **Brand logos** — manufacturer logos (Apple, Samsung, Tecno, Infinix, …) are saved to
  `public/brands/` and attached to each brand's `logoUrl`.
- **Snapshot sync** — the DB-ready catalogue snapshot is written to `prisma/lmm-catalog.json` and
  committed. `npm run lmm:sync` applies it to any database in `DATABASE_URL` without network access;
  `npm run vercel-build` runs it automatically after `prisma migrate deploy`, so production and preview
  databases receive the catalogue during deployment.
- **Not copied** — the source store's own logo/brand identity and its marketing copy. Product photos and
  manufacturer logos belong to their respective owners: confirm you have the right to use them (or swap
  in your own licensed photography) before a commercial launch.

Flags: `--refresh` (re-fetch catalogue + variation data), `--force-assets` (re-download every image),
`--optimize-images` (recompress cached images in place), `--assets-only`, `--skip-assets`, `--skip-db`,
`--prune` (remove `LMM-*` products, car/land categories and unused car brands that are no longer
imported), `--limit N` (test with the first N products). Raw API responses are cached in
`scripts/.cache/lmm/` (git-ignored).

---

## 4. Demo accounts (created by the seed)

| Role | Email | Password | Lands on |
| --- | --- | --- | --- |
| Super Admin | `admin@chap.co.ke` | `Admin@2026` | `/admin` |
| Operations Manager | `ops@chap.co.ke` | `Staff@2026` | `/admin` |
| Product Manager | `products@chap.co.ke` | `Staff@2026` | `/admin` |
| Finance Manager | `finance@chap.co.ke` | `Staff@2026` | `/admin` |
| Support | `support@chap.co.ke` | `Staff@2026` | `/admin` |
| Customer | `john.kamau@gmail.com` | `Customer@2026` | `/account` |
| Supplier (Sokoni Tech Distributors) | `orders@sokonited.co.ke` | `Supplier@2026` | `/supplier` |
| Reseller | `grace.wanjiku.reseller@gmail.com` | `Reseller@2026` | `/reseller` |

Other seeded customers: `grace.achieng@gmail.com`, `david.mutua@yahoo.com`, `fatuma.ali@gmail.com`, `samuel.kiprop@gmail.com`, `mercy.wanjiru@gmail.com` (all `Customer@2026`).

> ⚠️ **Change or remove these demo accounts before going live.** Passwords are hashed with scrypt; change them from the account UI or by creating fresh staff users in Admin → Users & staff.

The seed creates:
- 12 top-level categories (42 total incl. subcategories), 42 brands
- 60 products (56 active, 1 draft, 2 pending supplier submissions, 1 disabled) with generated SVG artwork, variants (laptop RAM/storage, phone storage, sneaker sizes) and specs
- 5 suppliers (4 approved, 1 pending), 4 resellers (3 approved, 1 pending)
- 4 campaigns (Super Deals Week & Weekend Flash Sale **live**, Payday Deals scheduled, legacy disabled), 5 coupons, 4 bundles, cross-sell associations
- 47 county delivery zones + 6 pickup points
- 18 orders across the lifecycle (delivered, shipped, out for delivery, processing, supplier notified, awaiting COD confirmation, pending M-Pesa STK push, cancelled, returned/refunded) with payments, shipments, sub-orders, commissions, settlements, payouts and refunds
- 27 reviews, loyalty accounts/transactions, wishlists, support tickets, B2B quotes, newsletter subscribers, notifications, analytics events, search logs and audit trail
- Product/category artwork: real photos in `public/products/real` and `public/categories/real` are used when present (download with `npm run images:real && npm run images:categories`); otherwise the seed falls back to the generated SVGs in `public/products` and `public/categories`

Try the reseller flow end to end: visit `/?ref=CHAP-GRACE7K` (sets the 30-day attribution cookie and records a click), add a product to cart and check out — the order is attributed to Grace.

---

## 5. Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `DATABASE_URL` | ✅ | PostgreSQL connection string |
| `APP_URL` / `NEXT_PUBLIC_APP_URL` | ✅ | Canonical public base URL used in emails, PDFs, M-Pesa callbacks, sitemap, robots, llms.txt and metadata — production: `https://chap.co.ke` |
| `SESSION_SECRET` | ✅ | Extra secret hashed into session tokens. Changing it signs everyone out |
| `CRON_SECRET` | recommended | Protects `/api/cron/*` (Bearer token or `?secret=`) |
| `MPESA_ENV` | for M-Pesa | `sandbox` or `production` |
| `MPESA_CONSUMER_KEY`, `MPESA_CONSUMER_SECRET` | for M-Pesa | Daraja app credentials |
| `MPESA_SHORTCODE`, `MPESA_PASSKEY` | for M-Pesa | Business shortcode and Lipa na M-Pesa Online passkey (password = Base64(shortcode + passkey + timestamp)) |
| `MPESA_TILL_NUMBER` | Buy Goods | Till number used as `PartyB` with `TransactionType=CustomerBuyGoodsOnline`. Leave unset for Paybill (`CustomerPayBillOnline`, `PartyB=MPESA_SHORTCODE`) |
| `MPESA_CALLBACK_BASE` | for M-Pesa | Public HTTPS base; callback URL = `{MPESA_CALLBACK_BASE}/api/mpesa/callback` |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD`, `SMTP_FROM` | optional | Real email delivery (otherwise logged to the server console) |
| `AT_USERNAME`, `AT_API_KEY`, `AT_SENDER_ID` | optional | Africa's Talking SMS |
| `WHATSAPP_PHONE_NUMBER_ID`, `WHATSAPP_ACCESS_TOKEN` | optional | Meta WhatsApp Cloud API |
| `S3_ENDPOINT`, `S3_REGION`, `S3_BUCKET`, `S3_ACCESS_KEY_ID`, `S3_SECRET_ACCESS_KEY`, `S3_PUBLIC_BASE_URL` | optional | S3-compatible object storage for uploads (otherwise uploads are stored in the database media library and served from `/api/media/[id]`) |

Integration status is visible to Super Admins in **Admin → Settings** and at `GET /api/health`.

### 5.1 M-Pesa Daraja setup
1. Create an app on the [Safaricom Daraja portal](https://developer.safaricom.co.ke) (sandbox first).
2. Copy the consumer key/secret, your shortcode, passkey and — for Buy Goods — the till number into the `MPESA_*` variables. For a Paybill, omit `MPESA_TILL_NUMBER`; for a Till, `MPESA_SHORTCODE` is the business shortcode that owns the passkey and `MPESA_TILL_NUMBER` is the till number customers pay to (`BusinessShortCode` stays the shortcode, `PartyB` is the till, `TransactionType` is `CustomerBuyGoodsOnline`).
3. Expose your app on a public HTTPS URL (production domain, or a tunnel such as `cloudflared`/`ngrok` in development) and set `MPESA_CALLBACK_BASE` to it. On Vercel production use the canonical domain `https://chap.co.ke` (with `www.chap.co.ke` redirecting to it) and set `MPESA_ENV=production`.
4. Checkout calls `stkPush()`; Safaricom calls `POST /api/mpesa/callback`. The callback handler validates the `CheckoutRequestID`, `ResultCode === 0`, a receipt number and that the paid amount matches before marking the order paid (idempotent for retries).
5. Amounts are sent in whole shillings. A customer entering the wrong PIN / cancelling leaves the order unpaid with a failed payment attempt that can be retried from the payment page.
6. Finance can reconcile manually: **Admin → Orders → order detail → Query M-Pesa status** (Daraja STK query) and **Confirm payment** with the M-Pesa receipt code. A receipt reference can only settle one order.

> The platform **never** marks an order paid because an STK push was initiated — only a verified callback or a verified manual confirmation does.

**Local M-Pesa simulator (no Daraja account needed):** in development, when Daraja credentials are not configured (or when `MPESA_SIMULATOR=1`), checkout offers M-Pesa in demo mode. Tapping *Send payment request* creates a simulated STK push (`SIM-…` CheckoutRequestID); the payment page then shows a simulated PIN prompt where you can **Approve** or **Decline**. Approving feeds a Daraja-shaped callback (receipt `SIM…`, matching amount) through the same verification, fulfilment and notification pipeline as a live callback. No real money moves. Set `MPESA_SIMULATOR=0` to force it off; production never simulates unless explicitly switched on.

### 5.1a Lipa Mdogo Mdogo, pay on delivery & SEO/LLM discovery
- **Lipa Mdogo Mdogo** (`PaymentMethodChoice = "INSTALLMENTS"`): checkout shows a plan chooser (4/8/12/24 weeks, 30% deposit by default, 10% flat interest on the financed balance) **only when every cart item is an eligible electronics product** — phones/tablets, laptops/computers, TVs/electronics, home appliances, smart home/security and gaming (not fashion, beauty, groceries, kitchenware, office or sports). Placing an order creates an `InstallmentPlan` + `InstallmentPayment` schedule, reserves Chap-owned stock (`Order.stockReserved`), and redirects to `/checkout/pay/[orderNumber]`. Each installment is collected by its own M-Pesa STK Push (live Daraja or the simulator) and verified through the same callback pipeline — the order is marked `PARTIALLY_PAID` as installments clear and `PAID` only on the final one, which starts fulfilment. Customers pay from the payment page, account order page or track page; finance can record installments manually from **Admin → Orders → order**. Cancelling an active plan restores stock and opens a refund request for amounts paid. Policy lives in **Admin → Settings** (`lipaMdogoEnabled`, `lipaMdogoDepositPct`, `lipaMdogoInterestPct`, `lipaMdogoMaxKes`); each plan stores the interest rate and amount applied when it was opened.
- **Pay on delivery**: the existing cash-on-delivery flow, labelled "Pay on delivery" across checkout, order pages and marketing pages (cash or M-Pesa to the rider; county eligibility and order limits apply; high-value orders get a confirmation call).
- **SEO & LLM marketing**: rich metadata in `src/app/layout.tsx` + `src/lib/seo.ts`, JSON-LD on product/category/deals/blog/FAQ/landing pages, AI crawlers explicitly allowed in `robots.ts`, and machine-readable store files at `/llms.txt` (overview + links) and `/llms-full.txt` (full catalogue, FAQs, policies). High-intent landing pages: `/lipa-mdogo-mdogo` and `/pay-on-delivery`.

### 5.2 Notifications
`notify()` dispatches email/SMS/WhatsApp based on the channel and logs to the server console when credentials are missing — order confirmation, payment confirmed, status updates, supplier new-order alerts, payouts, registration verification emails, referral rewards, etc. all continue to work in development. Registration verification emails require `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASSWORD` and `SMTP_FROM` to be set for real inbox delivery (on Vercel add these under Project → Settings → Environment Variables). Emails are sent as multipart text + branded HTML via Nodemailer.

Email also supports PDF attachments: order-confirmation emails attach the **invoice** PDF and payment-confirmation/installment emails attach the **receipt** PDF. The **Email invoice** / **Email receipt** buttons on order pages send the same branded PDF to the address on the order; when SMTP is not configured the action reports that email delivery is unavailable and customers can still download the PDF directly. Order PDFs are generated on demand with `pdf-lib` (no headless browser needed, works on Vercel serverless).

### 5.3 Scheduled jobs
Run at least every 15–60 minutes (Vercel Cron, GitHub Actions, cron + curl):
```bash
curl -fsS -H "Authorization: Bearer $CRON_SECRET" https://your-domain/api/cron/commissions
```
It (1) clears matured reseller commissions (`CLEARING → APPROVED`) after the return window, (2) backfills missing supplier settlements for delivered sub-orders, (3) abandons stale empty carts.

### 5.4 File uploads
`POST /api/upload` (staff and suppliers, multipart `file`, ≤ 4 MB; JPG, PNG, WebP, GIF or AVIF) stores images in S3 when configured, otherwise in the `MediaAsset` database table and returns a permanent `/api/media/[id]` URL. The admin and supplier product forms include a drag-and-drop uploader with previews, automatic browser-side resizing for large photos, ordering and main-image selection. Product images can also be pasted as URLs.

The storefront **product gallery** shows the main image, thumbnail strip (when there are multiple images), swipe/keyboard navigation, click-to-zoom and a full-screen viewer. A fixed **mobile bottom navigation** bar (Home, Shop, Deals, Cart, Account) appears on phones and small tablets with safe-area support, and the product buy bar and WhatsApp shortcut sit above it.

---

## 6. npm scripts

| Script | Description |
| --- | --- |
| `npm run dev` | Start the development server |
| `npm run build` | `prisma generate` + production build (`output: standalone`) |
| `npm start` | Start the production server |
| `npm run db:deploy` | Apply committed migrations (`prisma migrate deploy`) |
| `npm run db:migrate` | Create/apply migrations in development (`prisma migrate dev`) |
| `npm run db:seed` | Re-seed demo data (clears all tables first!) |
| `npm run db:reset` | Reset the database (`prisma migrate reset`) |
| `npm run db:local:start` / `stop` / `status` | Start/stop/inspect the private dev PostgreSQL cluster on port 55432 (no Docker) |
| `npm run db:studio` | Open Prisma Studio |
| `npm run images` | Regenerate placeholder/category/banner SVG artwork in `public/` |
| `npm run images:real` | Download real product photos from Kenyan retailers (PhonePlace Kenya, Avechi, Jumia Kenya and other specialist shops) into `public/products/real/` — one `<slug>.jpg` per seeded product, plus `manifest.json` and `CREDITS.md` with the source links |
| `npm run images:categories` | Compose real category tiles (1:1) and category-page photo header banners (1600×420, `banners/<slug>.jpg`) into `public/categories/real/` for all 12 top-level + 30 subcategories from the real product photos, plus `manifest.json` |
| `npm run images:home` | Compose the homepage & storefront photo artwork into `public/banners/` — hero ad backgrounds for each campaign, hero side cards, promo strips, Super Deals header, newsletter CTA, blog covers, page-header banners (blog, FAQ, resellers, suppliers, B2B, info pages) and the auth panel — using the real product photos, plus `manifest.json` |
| `npm run import:lmm` | Import the lipamdogomdogo.com phone/tablet/TV/appliance catalogue (104 products, product images + manufacturer brand logos) into the database and `public/` — see §3.6 |
| `npm run lmm:sync` | Apply the committed `prisma/lmm-catalog.json` snapshot to `DATABASE_URL` (no network/asset downloads). Runs automatically during `npm run vercel-build` |
| `npm test` | Run the Vitest suite (62 tests) |
| `npm run test:watch` | Vitest watch mode |

---

## 7. Architecture & project structure

```
prisma/
  schema.prisma            # 50+ models: users, catalogue, suppliers, orders, payments, commissions…
  migrations/              # Initial SQL migration (apply with db:deploy)
  seed.ts / seed-data.ts   # Idempotent realistic seed + SVG artwork generation
scripts/
  make-product-images.mjs  # Zero-dependency static SVG artwork generator (hero strips, placeholders)
src/
  app/
    (shop)/                # Storefront routes (home, products, product, category, deals, cart, checkout, …)
    account/               # Customer dashboard
    supplier/              # Supplier portal
    reseller/              # Reseller portal
    admin/                 # Operations & admin portal
    actions/               # Server Actions ("use server") grouped by domain
    api/                   # Route handlers: health, mpesa callback, cron, upload, search, by-ids, exports, ref tracking
    sitemap.ts robots.ts manifest.ts layout.tsx globals.css
  components/
    shop/                  # Storefront UI (header, product cards, gallery, checkout, etc.)
    portal/                # Shared portal shell + nav
    admin/                 # Admin-specific client components (bundle builder, quick stock)
    reseller/              # Share tools
    account/               # Account forms
    ui/                    # Design system primitives (Button, Badge, SchemaForm, ActionButton, …)
    brand/                 # Logo / bolt mark
  lib/                     # db, auth, money, status maps, settings, SEO, notifications, storage, audit, rate-limit…
  modules/
    pricing/               # Profitability engine (pure, unit-tested)
    catalog/               # Product listing, search, facets, product detail queries
    cart/                  # Cart service (guest cookie cart + merge on login)
    orders/                # Order creation, lifecycle, fulfilment
    payments/              # M-Pesa Daraja client + payment/refund service
    commissions/           # Reseller commissions, balances, payouts
    resellers/             # Reseller registration, click tracking, stats, leaderboard
    suppliers/             # Supplier onboarding, product submissions, sub-order fulfilment, settlements
    inventory/             # Warehouses & stock adjustments
    delivery/              # Zone-based fee calculator
    marketing/             # Coupons, newsletter
    loyalty/               # Points, tiers, redemption caps
    b2b/                   # Bulk quote requests
    support/               # Tickets & messages
    notifications/         # Order notification orchestration
    analytics/             # Event tracking, dashboard metrics, BI alerts
tests/                     # Vitest unit tests (pricing, coupons, delivery, loyalty, commissions, money/utils)
public/                    # Official logo/ (chaplogo.png, fav.png), real product photos (products/real/) & category tiles (categories/real/), generated SVG fallbacks/banners, sw.js, offline.html, uploads/
```

### Key business rules
- **Money** is stored as integer cents everywhere (`*Cents`). KES formatting helpers live in `src/lib/money.ts`.
- **Competitive pricing & price book**: the source site's listed price is a Lipa Mdogo Mdogo *deposit* for many products (e.g. a phone shown at KES 2,500 was a deposit against a ~21,800 cash price), which made those items look far too cheap while some seeded items looked expensive. `prisma/price-book.json` is now the single source of truth for active prices: all **160 active products** (104 imported + 56 seeded) were benchmarked against live Kenyan retailer prices (8 WooCommerce retailer feeds plus market research, Dec 2026). Pricing rules: selling price ≈ **3% below the lowest credible market offer** (or source cash price when lower), rounded to a psychological whole-KES price ending in 99/499/999; `compareAt` = typical market price (rounded up, and never an inflated source price); cost = price × (1 − margin) with margin = max(14%, category floor + 3%), so every product sits above its category margin floor. Variants get their own per-tier prices (exact per-storage cash prices for iPhones, deposit/storage-ratio ladders or explicit market tiers for other multi-variant models). The price book is applied by `scripts/sync-lmm-catalog.mjs` on every `vercel-build`, by `scripts/import-lipamdogomdogo.mjs` when re-importing (so source deposits never overwrite it), and by `prisma/seed.ts`; `prisma/lmm-catalog.json` carries the same prices for imported products. Active campaign deals are automatically rebalanced after price changes so no deal is at/above the regular price or below the margin floor.
- **Product discovery rotation (per visitor + per refresh)**: discovery surfaces are shuffled with a seeded Fisher–Yates shuffle (`src/modules/catalog/rotation.ts`, `rotation-server.ts`). The seed is `hash(visitor key, refresh nonce, section scope)` where the visitor key hashes the `chap_vid` cookie (set by middleware) + session token + IP + user-agent, and the nonce is regenerated on every server render. Result: every refresh shows a different mix, two customers never see the same slate, and sections (trending / best sellers / category rails / recommendations) rotate independently. Rotating surfaces: homepage rails (deals, trending, best sellers, category rails, recommendations, new arrivals), the default **Recommended** sort on `/products` and `/category/[slug]` (uniform shuffle of all matching products; pagination carries a `?r=<token>` seed so page 2+ continues the same shuffle without duplicates, page 1 links drop `r` so returning/refreshing reshuffles; a shared `r` link still yields a different order per visitor because the visitor key is part of the seed), and product-page "Frequently bought together" / "Related products" fallbacks. **Not rotated**: search results (`q`) and explicit sorts (price, newest, rating, best selling, discount) stay deterministic, and curated campaign landing pages keep the curator's order. Callers can tune each rail's candidate pool and swap to weighted sampling if merchandising needs to favour particular products.
- **Pricing engine** (`src/modules/pricing/engine.ts`): `contribution = price − cost − payment fees − reseller commission − delivery subsidy − packaging`. It derives break-even, minimum viable price (category/product margin floor), a suggested retail price rounded up to KES 50 and max safe discount. Save-price, quick-price, supplier-approval and campaign-deal actions all enforce the floor; only a `SUPER_ADMIN` can explicitly override, and every override is written to the audit log (`pricing.floor_override`).
- **Orders & fulfilment**: an order contains items that may be `OWNED` or `SUPPLIER`-fulfilled. Supplier lines are grouped into one `SubOrder` per supplier with a deadline (`supplierFulfilmentDeadlineHours`). Payment confirmation starts fulfilment; supplier sub-orders move through notified → confirmed → processing → dispatched → delivered. Cancelling restores owned stock, reverses commissions and creates a refund request when paid.
- **Reseller attribution**: middleware captures `?ref=CODE` into a `chap_ref` cookie (last click wins, configurable days) and records a click via `/api/track/ref`. At order creation the code is validated (approved reseller, no self-referral) and stored on the order. Commissions accrue per item (`PENDING`) on payment, become `CLEARING` on delivery, `APPROVED` after the return window (cron `clearMaturedCommissions`), and are settled by `PAID` payouts. They `REVERSE` on cancellation/refund.
- **Supplier settlements**: created per delivered sub-order (`gross = wholesale value`, `commission = supplier.commissionPct%` platform fee, `net` payable). After the return window they become `APPROVED` and are withdrawable through payout requests; marking the payout `PAID` settles the underlying settlements/commissions.
- **Loyalty**: earn `pointsPerKes100` per KES 100 (tier multipliers), tiers `STARTER → PLUS → VIP` by lifetime spend, redemption capped at `loyaltyMaxRedeemPct%` of subtotal.
- **Delivery**: `calcDeliveryFee` = base fee (first kg) + per-kg fee × extra kg; pickup = 50% of base fee. Fees/ETA/COD eligibility come from the county zone. Free delivery threshold and COD limits come from settings.
- **Security**: all admin/supplier/reseller/account layouts require a session + role; every server action re-checks the role server-side. Login/register/reset are rate-limited. Session tokens are stored hashed; cookies are `httpOnly`, `sameSite=lax`, `secure` in production. Security headers (nosniff, frame options, referrer policy, permissions policy, HSTS in production) are applied in middleware.
- **SEO**: per-page metadata + canonicals, product/category/blog JSON-LD, breadcrumbs, FAQ JSON-LD, dynamic `sitemap.xml` (products, categories, live campaigns, posts, pages) and `robots.txt` disallowing private portals.
- **PWA**: installable manifest, official favicon/logo (`public/logo/fav.png`), service worker caching static assets + navigations with an offline fallback (private/transactional routes are never cached).
- **Brand & theme**: colours and radii are defined once in `tailwind.config.ts` — royal blue `brand` (#0044D0, from the logo) as the primary, signal red `sun` (#FC1424) for deal/hot accents, amber `gold` only for rating stars, and tight 2–8px border radii. The wordmark component (`src/components/brand/Logo.tsx`) renders `public/logo/chaplogo.png` (on dark surfaces it sits on a clean white plaque so the blue/red logo stays legible).

### Performance & database efficiency
- **Narrow card projection** — `cardSelect` in `src/modules/catalog/queries.ts` selects only the columns a product card renders (id, name, slug, prices, rating, stock, condition, one image, category name/slug, brand name, variant existence). Using `include` previously pulled every Product column (long description, specs, SEO copy, private cost, …) for every card in every rail. Descriptions/specs are fetched only on the product detail query.
- **One query per homepage rail** — each rail runs a single joined query over a bounded candidate pool (30–40 rows), then shuffles/seeds and slices in memory. Listing rotation does one id-only candidate scan + one page hydration query and skips `COUNT(*)` unless the 5,000-candidate cap is hit; product-page FBT and Related share one same-category pool query.
- **Short-TTL cache for read-mostly shared data** (`src/lib/ttl-cache.ts`, `cachedTtl` / `invalidateTtl`) — single-flight in-process cache with a bounded store: store settings (30s), category tree (30s), active deal map (20s), brand facets per category (30s), running campaigns (30s), category page row (30s), homepage blog/banners (30s). Admin mutations call `invalidateTtl("catalog:")` / `invalidateTtl("content:")` (in each actions file's `touch()` helper) and `updateSettings()` clears `settings:` for immediate consistency. Every getter also keeps its per-request `React.cache()` dedupe.
- **Indexes** (`prisma/migrations/20261225103000_storefront_perf_indexes`) — composite indexes for the storefront hot paths: `Product(status, createdAt)`, `(status, priceCents)`, `(status, featured, salesCount)`, `(status, categoryId, salesCount)`, `(status, categoryId, createdAt)`, `(status, ratingAvg)`; `ProductImage(productId, sortOrder)`; `ProductVariant(productId, active, sortOrder)`; `CampaignProduct(campaignId, sortOrder)`; `Review(productId, status, createdAt)`.
- **Images** — product photos are optimised WebP (≤600px), cards lazy-load with `decoding="async"`.
- **Profiling** — run `PRISMA_QUERY_LOG=1 npm run dev` to print every SQL statement and count queries per page (set `PRISMA_QUERY_LOG=1` on `npm start` too). Measured warm query counts after these changes (production build): homepage **8** (was 20–24), category/listing pages **2** (was 7–10), product page **6** incl. two post-response view-tracking writes (was 10–12) — roughly half the queries overall.

---

## 8. Testing

```bash
npm test
```
Vitest covers the critical money logic: pricing engine & floors (14), coupon rules (14), loyalty (10), commissions (5), delivery fees & ETA text (7), money/utils/phone/CSV helpers (12). Tests run without a database.

Manual verification checklist after seeding:
1. Storefront: `/`, `/products`, a product with variants, `/deals`, `/category/laptops-computers`, `/track` (try `CHP-…` from Admin → Orders).
2. Add to cart → checkout → guest checkout with M-Pesa (needs Daraja credentials) or COD in Nairobi; view the order in `/account` and `/admin/orders`.
3. Admin: approve a pending submission in `/admin/submissions`, add a deal product in `/admin/campaigns`, process a payout in `/admin/payouts`, update settings.
4. Supplier portal: confirm/dispatch an open sub-order.
5. Reseller: copy a product link, open it with `?ref=CHAP-GRACE7K`, place an order, watch the commission appear after delivery + return window (or run `/api/cron/commissions`).

---

## 9. Deployment

The app is a standard Next.js 15 server app (`output: "standalone"`).

### Managed platform (e.g. Vercel/Render) + managed PostgreSQL (Neon/RDS/Supabase)
1. Provision PostgreSQL and set `DATABASE_URL`.
2. Set all required environment variables; set `APP_URL`/`NEXT_PUBLIC_APP_URL` to the canonical public HTTPS domain `https://chap.co.ke`.
3. Build command `npm run build`; run `npx prisma migrate deploy` as a release step (or once before first boot).
4. Seed **only if you want demo data** (`npm run db:seed` clears existing data — never run it on a live database you care about).
5. Configure a scheduled job hitting `/api/cron/commissions` every 15–60 minutes with the `CRON_SECRET`.
6. Configure S3-compatible storage for uploads (serverless filesystems are ephemeral) and a public HTTPS URL for M-Pesa callbacks.

### VPS / Docker host (Node standalone)
```bash
npm ci
npm run build
npx prisma migrate deploy
PORT=3000 HOSTNAME=0.0.0.0 node .next/standalone/server.js
```
Copy `public/` and `.next/static/` alongside `.next/standalone/` (or simply run `npm start`), terminate TLS with Nginx/Caddy, and run the cron curl from system cron.

### Go-live checklist
- [ ] Strong unique `SESSION_SECRET` and `CRON_SECRET`; rotate after any leak (rotating `SESSION_SECRET` signs everyone out).
- [ ] Change/delete all seeded demo users (especially `admin@chap.co.ke`) and create real staff accounts with least-privilege roles.
- [ ] Re-run `npm run db:seed` only in staging; production should start from an empty database + your real catalogue.
- [ ] Configure M-Pesa **production** credentials and register the callback URL; test a live KES 1 transaction end to end.
- [ ] Configure SMTP, SMS (Africa's Talking) and WhatsApp Cloud API so customers receive notifications.
- [ ] Configure S3 storage, set `APP_URL` to the HTTPS domain, verify `/api/health` returns `ok: true`.
- [ ] Set up database backups / PITR and uptime monitoring on `/api/health`.
- [ ] Schedule `/api/cron/commissions`.
- [ ] Review store settings (COD limits, return window, supplier deadline, loyalty, commissions, payment fee, delivery subsidy).
- [ ] Replace/supplement generated demo SVGs with real product photography (edit products or upload images via `/api/upload`).

---

## 10. Notes & current limitations
- **Payment methods**: M-Pesa STK Push, Cash on Delivery (risk-controlled) and Manual (invoice / bank transfer confirmed by finance). Card payments are **not** enabled — the `CARD` payment-provider enum value is reserved, but you must integrate a card processor (e.g. Pesapal/Flutterwave/DPO/Stripe) before advertising card checkout. The platform only supports what is genuinely implemented; no fake payment success paths exist.
- **Banners**: HERO banners are managed in Admin → Banners; the homepage hero currently rotates live campaigns (`/deals/[slug]`) with your STRIP banners rendered below the hero. HERO banner records are ready if you want to attach them to a custom hero component.
- **File uploads** via `/api/upload` are available to staff and suppliers and are stored in S3 or the database media library. Direct upload inputs are available on the admin and supplier product forms.
- **Rate limiter** is in-memory (per instance) — swap the store in `src/lib/rate-limit.ts` for Redis/Upstash if you run multiple instances.
- **Notifications log to console** when credentials are absent; no message is silently lost in development.

---

© CHAP Kenya. Built for CHAP.CO.KE — Super Deals. Smart Shopping.

-- Rich blog editing, richer SEO/marketing fields and 10+ long-form buying guides.
ALTER TABLE "BlogPost" ADD COLUMN "seoKeywords" TEXT,
ADD COLUMN "featured" BOOLEAN NOT NULL DEFAULT false,
ADD COLUMN "ctaTitle" TEXT,
ADD COLUMN "ctaText" TEXT,
ADD COLUMN "ctaButtonLabel" TEXT,
ADD COLUMN "ctaUrl" TEXT;

CREATE INDEX IF NOT EXISTS "BlogPost_status_featured_idx" ON "BlogPost"("status", "featured");

INSERT INTO "BlogPost" (
  "id", "title", "slug", "excerpt", "body", "coverUrl", "status", "publishedAt", "seoTitle", "seoDescription", "seoKeywords", "featured", "ctaTitle", "ctaText", "ctaButtonLabel", "ctaUrl", "authorId", "createdAt", "updatedAt"
) VALUES (
'blog_fa729385e1f2524446de',
  'Best Laptops Under KES 70,000 in Kenya (2026 Buyer''s Guide)',
  'best-laptops-under-70000-in-kenya',
  'Choosing a laptop under KES 70,000 doesn''t mean compromising. Here''s what to look for in RAM, storage, processor and battery — plus our top picks and money-saving tips.',
  $blog$## What matters most at this price?

At the KES 50,000–70,000 mark you can get a genuinely capable laptop for work, campus, freelancing and side hustles. The trick is to spend on the parts that affect your daily experience and avoid paying for features you will never use. Focus on four things:

- **Processor:** Look for an Intel Core i5 (12th Gen or newer) or an AMD Ryzen 5. Avoid older Core i3 chips if you plan to multitask with many browser tabs, Zoom calls and Office documents.
- **Memory:** 8GB is the minimum in 2026. 16GB is worth the upgrade if you keep dozens of tabs open, edit photos or run accounting software alongside your browser.
- **Storage:** Insist on an NVMe SSD — 512GB is the sweet spot. A laptop with a fast SSD will feel quicker than a more expensive model with an older hard drive.
- **Battery and screen:** A 15.6-inch Full HD anti-glare screen is comfortable for study and work. Look for a battery rating of 45Wh or more if you often work away from a socket.

## Our top picks under KES 70,000

### 1. HP Pavilion 15 — Core i5-1235U

The HP Pavilion 15 is our best all-rounder under KES 70,000. The 12th Gen Core i5-1235U handles Office, Zoom, coding and light photo editing with ease. The Full HD display and full-size keyboard make it comfortable for long work sessions, while the aluminium-style finish looks smart in meetings.

### 2. Lenovo IdeaPad Slim 3 — Ryzen 5

If portability matters, the IdeaPad Slim 3 is thinner and lighter, with AMD's efficient Ryzen 5 processor and fast SSD storage. It is an excellent pick for students who carry a laptop to class every day.

### 3. Dell Inspiron 15 — Core i7

If you can stretch slightly above the mid-range, the Dell Inspiron 15 with a 13th Gen Core i7 gives you extra headroom for heavier multitasking, larger spreadsheets and creative work. It is a great long-term buy for freelancers and small business owners.

## How to choose the right laptop for you

Start with the software you use every day. If your work is mostly email, documents and video calls, a Core i5 with 8GB of RAM is plenty. If you edit video, design graphics or run virtual machines, prioritise 16GB of RAM and a faster processor before you worry about screen size.

Think about where you will use the laptop. A 1.4kg ultraportable is easier to carry around town, while a larger 15.6-inch machine gives you a bigger screen and often a numeric keypad for accounting or data entry.

## Mistakes to avoid when buying a laptop in Kenya

- **Buying based on RAM alone:** A laptop with 16GB of RAM and a slow processor can feel sluggish. Balance the processor, storage and memory.
- **Ignoring the display:** A dull, low-resolution screen causes eye strain. Check that the model has a Full HD panel.
- **Forgetting the warranty:** A genuine laptop should come with a clear warranty period and details. On CHAP, every product page shows the warranty period before you pay.
- **Skipping accessories:** A laptop bag, wireless mouse and cooling stand protect your investment and make daily use more comfortable.

## Paying smartly

You can pay instantly with M-Pesa STK Push at checkout, choose pay on delivery in approved counties, or spread the cost with Lipa Mdogo Mdogo on eligible electronics. Lipa Mdogo Mdogo requires a 30% deposit, charges 10% flat interest on the financed balance, and lets you pay the rest weekly over 4, 8, 12 or 24 weeks.

> Ready to shop? Browse our [laptops and computers category](/category/laptops-computers) or check today's [Super Deals](/deals) for limited-time discounts on these exact models.

## Quick buying checklist

1. Confirm the processor generation and RAM.
2. Check that storage is SSD, not a mechanical hard drive.
3. Compare the warranty period and what it covers.
4. Read verified customer reviews.
5. Choose a payment method that fits your budget — M-Pesa, pay on delivery or Lipa Mdogo Mdogo.

With a little comparison, you can get a reliable laptop that serves you for years without overspending.$blog$,
  '/banners/blog-laptops.jpg',
  'published',
  NOW() - INTERVAL '6 days',
  'Best Laptops Under KES 70,000 in Kenya (2026 Buyer''s Guide)',
  'Choosing a laptop under KES 70,000 doesn''t mean compromising. Here''s what to look for in RAM, storage, processor and battery — plus our top picks and money...',
  'best laptops under 70000 in Kenya, laptops Kenya 2026, HP Pavilion 15 Kenya, Lenovo IdeaPad Slim 3, buy laptop M-Pesa',
  TRUE,
  'Ready for a faster laptop?',
  'Compare genuine laptops with clear specs, warranty and M-Pesa, pay on delivery or Lipa Mdogo Mdogo checkout.',
  'Shop laptops',
  '/category/laptops-computers',
  (SELECT "id" FROM "User" WHERE "email" = 'admin@chap.co.ke' LIMIT 1),
  NOW() - INTERVAL '7 days',
  NOW() - INTERVAL '6 days'
)
ON CONFLICT ("slug") DO UPDATE SET
  "title" = EXCLUDED."title",
  "excerpt" = EXCLUDED."excerpt",
  "body" = EXCLUDED."body",
  "coverUrl" = EXCLUDED."coverUrl",
  "status" = EXCLUDED."status",
  "publishedAt" = COALESCE("BlogPost"."publishedAt", EXCLUDED."publishedAt"),
  "seoTitle" = EXCLUDED."seoTitle",
  "seoDescription" = EXCLUDED."seoDescription",
  "seoKeywords" = EXCLUDED."seoKeywords",
  "featured" = EXCLUDED."featured",
  "ctaTitle" = EXCLUDED."ctaTitle",
  "ctaText" = EXCLUDED."ctaText",
  "ctaButtonLabel" = EXCLUDED."ctaButtonLabel",
  "ctaUrl" = EXCLUDED."ctaUrl",
  "authorId" = COALESCE("BlogPost"."authorId", EXCLUDED."authorId"),
  "updatedAt" = NOW()
WHERE array_length(regexp_split_to_array(btrim(regexp_replace("BlogPost"."body", '<[^>]+>', ' ', 'g')), '\s+'), 1) < 500
   OR "BlogPost"."coverUrl" IS NULL
   OR "BlogPost"."status" <> 'published';

INSERT INTO "BlogPost" (
  "id", "title", "slug", "excerpt", "body", "coverUrl", "status", "publishedAt", "seoTitle", "seoDescription", "seoKeywords", "featured", "ctaTitle", "ctaText", "ctaButtonLabel", "ctaUrl", "authorId", "createdAt", "updatedAt"
) VALUES (
'blog_b8e3e30eac55729465fd',
  'How to Pay with M-Pesa on CHAP — Step by Step',
  'how-to-pay-with-mpesa-on-chap',
  'A quick, safe guide to paying for your order with M-Pesa STK Push, what happens if the prompt times out, and how to spot a payment scam.',
  $blog$## Paying with M-Pesa in seconds

M-Pesa is the fastest way to complete an order on CHAP. Instead of typing a paybill number and account number manually, we send a secure STK Push prompt directly to your Safaricom phone. You simply enter your M-Pesa PIN and the payment is confirmed automatically.

## Step by step

1. Add your items to the cart and proceed to checkout.
2. Enter your contact details, delivery county and address.
3. Select **M-Pesa** as your payment method and confirm your Safaricom number.
4. Place the order — Safaricom will send an **STK Push prompt** to your phone.
5. Enter your M-Pesa PIN to approve the payment.

## What happens next?

Safaricom sends a confirmation directly to CHAP's servers. Once the confirmation is verified, your order status changes to **Payment confirmed** and our team begins processing your order. You will receive an order update by email and SMS.

> We never mark an order as paid just because a prompt was sent — only after Safaricom confirms the payment. This protects both you and CHAP.

## If the prompt doesn't arrive

- Wait about 30 seconds and check your phone messages again.
- Make sure your phone has a strong network signal and your M-Pesa balance is sufficient.
- Confirm that the phone number you entered is the one registered for M-Pesa.
- Return to the payment page and tap the button to send a new STK Push.
- If money left your account but the order still shows unpaid, contact support with your M-Pesa receipt code so we can reconcile it quickly.

## Staying safe when paying online

- CHAP will **never** ask you to send money to a personal number or to share your M-Pesa PIN.
- Always check that the amount shown in the M-Pesa prompt matches your order total.
- Never approve a prompt you did not request. If an unexpected prompt appears, cancel it and contact support.
- Use the official CHAP website and verified WhatsApp number shown on our pages.

## Paying for Lipa Mdogo Mdogo plans

If you choose Lipa Mdogo Mdogo for an eligible electronics order, the same M-Pesa STK Push flow is used for your deposit and for each weekly installment. You can pay from the secure payment page after checkout or from your order page in your account. Every successful installment is confirmed automatically and your remaining balance updates immediately.

## Why STK Push is safer than sending money manually

With STK Push, the amount and CHAP's business details are locked to the payment request, so there is no chance of sending money to the wrong number or mistyping an account number. You also get an instant M-Pesa message for your records and a matching receipt in your CHAP order page.

## Other payment options

Prefer to pay when your order arrives? Choose **Pay on delivery** in approved counties and pay cash or M-Pesa to the rider. You can also request bank transfer or invoice details from our support team.

> Ready to try it? Browse [today's deals](/deals) or read our guide to [how Lipa Mdogo Mdogo works](/blog/how-lipa-mdogo-mdogo-installments-work).

## Common questions

**Can I pay for someone else's order?** Yes — enter the recipient's delivery details and your own M-Pesa phone number at checkout.

**What if I enter the wrong phone number?** The prompt will fail or time out. Return to the payment page and send a new request with the correct number.

**How long does confirmation take?** Most payments confirm within seconds, but busy periods can take up to a minute.$blog$,
  '/banners/blog-mpesa.jpg',
  'published',
  NOW() - INTERVAL '3 days',
  'How to Pay with M-Pesa on CHAP — Step by Step',
  'A quick, safe guide to paying for your order with M-Pesa STK Push, what happens if the prompt times out, and how to spot a payment scam.',
  'pay with M-Pesa on CHAP, M-Pesa STK Push Kenya, online payment Kenya, Lipa Mdogo Mdogo M-Pesa, safe M-Pesa checkout',
  FALSE,
  'Check out in seconds with M-Pesa',
  'Add your favourites to the cart and approve a secure M-Pesa STK Push prompt on your phone.',
  'Shop today''s deals',
  '/deals',
  (SELECT "id" FROM "User" WHERE "email" = 'admin@chap.co.ke' LIMIT 1),
  NOW() - INTERVAL '4 days',
  NOW() - INTERVAL '3 days'
)
ON CONFLICT ("slug") DO UPDATE SET
  "title" = EXCLUDED."title",
  "excerpt" = EXCLUDED."excerpt",
  "body" = EXCLUDED."body",
  "coverUrl" = EXCLUDED."coverUrl",
  "status" = EXCLUDED."status",
  "publishedAt" = COALESCE("BlogPost"."publishedAt", EXCLUDED."publishedAt"),
  "seoTitle" = EXCLUDED."seoTitle",
  "seoDescription" = EXCLUDED."seoDescription",
  "seoKeywords" = EXCLUDED."seoKeywords",
  "featured" = EXCLUDED."featured",
  "ctaTitle" = EXCLUDED."ctaTitle",
  "ctaText" = EXCLUDED."ctaText",
  "ctaButtonLabel" = EXCLUDED."ctaButtonLabel",
  "ctaUrl" = EXCLUDED."ctaUrl",
  "authorId" = COALESCE("BlogPost"."authorId", EXCLUDED."authorId"),
  "updatedAt" = NOW()
WHERE array_length(regexp_split_to_array(btrim(regexp_replace("BlogPost"."body", '<[^>]+>', ' ', 'g')), '\s+'), 1) < 500
   OR "BlogPost"."coverUrl" IS NULL
   OR "BlogPost"."status" <> 'published';

INSERT INTO "BlogPost" (
  "id", "title", "slug", "excerpt", "body", "coverUrl", "status", "publishedAt", "seoTitle", "seoDescription", "seoKeywords", "featured", "ctaTitle", "ctaText", "ctaButtonLabel", "ctaUrl", "authorId", "createdAt", "updatedAt"
) VALUES (
'blog_4b23a778381cd8b18ba3',
  'Smartphone Buying Guide: Best Phones Under KES 30,000 in Kenya',
  'smartphone-buying-guide-kenya-under-30000',
  'Big battery, 5G or a great camera? What to prioritise when buying a phone under KES 30,000 — and which models deliver the best value.',
  $blog$## What can you expect under KES 30,000?

The sub-KES 30,000 segment is the most competitive in Kenya. You can now get AMOLED screens, 120Hz refresh rates, 256GB storage and 50MP cameras — if you choose carefully. The key is knowing which specifications matter for the way you actually use your phone every day.

## Our priorities when comparing phones

- **Battery:** Look for 5,000mAh or more, with at least 18W charging. If you use your phone for work calls, mobile money and social media all day, battery life matters more than a slight camera upgrade.
- **Display:** AMOLED is brighter and more power-efficient than LCD, especially outdoors. A 120Hz refresh rate makes scrolling feel smoother.
- **Storage:** 256GB is now common at this price. Take it over 128GB if the price difference is small — photos, videos and apps fill up storage quickly.
- **Software updates:** Two or more years of security updates help keep your phone safe and your banking apps working.
- **Camera:** A 50MP main camera with good software processing usually beats a phone that only advertises a high megapixel count. Look for samples and reviews rather than megapixel numbers alone.

## Top picks at CHAP

- **Infinix Hot 50 Pro 4G** — a slim design, 120Hz AMOLED display and 256GB storage. Great value for entertainment and everyday apps.
- **Xiaomi Redmi Note 14** — a 108MP camera and smooth 120Hz AMOLED screen for people who love taking photos.
- **Tecno Camon 30** — a 50MP Sony camera and 70W fast charging that tops up quickly during a short break.
- **Samsung Galaxy A55 5G** — if you can stretch the budget, Samsung's build quality, long software support and reliable cameras make it a strong long-term choice.

## Should you buy 4G or 5G?

5G is rolling out in more parts of Kenya, particularly in Nairobi, Mombasa, Kisumu and other major towns. If you plan to keep your phone for three years or more and live in an area with 5G coverage, a 5G phone is a good investment. Otherwise, a well-priced 4G phone with a big battery and strong display will serve you well and save money.

## Don't forget the essentials

Once you choose your phone, protect it with a quality case and a tempered glass screen protector. A power bank is also a smart addition if you travel or work away from a power socket. You can add these to your order from our [phone accessories category](/category/phone-accessories).

## How to pay smartly for your new phone

Pay instantly with M-Pesa STK Push or choose pay on delivery in approved counties. If you are buying an eligible phone, you can also use Lipa Mdogo Mdogo: pay a 30% deposit today, then spread the balance over weekly M-Pesa installments for 4, 8, 12 or 24 weeks. Interest is 10% on the financed balance and is shown clearly before you confirm the plan.

## Before you check out

1. Read verified reviews from other customers.
2. Compare the price and warranty on each product page.
3. Check that the exact storage and colour you want is in stock.
4. Choose the delivery method that suits your county.

Browse all [phones and tablets](/category/phones-tablets) or see this week's [Super Deals](/deals) for the best prices.$blog$,
  '/banners/blog-phones.jpg',
  'published',
  NOW() - INTERVAL '12 days',
  'Smartphone Buying Guide: Best Phones Under KES 30,000 in Kenya',
  'Big battery, 5G or a great camera? What to prioritise when buying a phone under KES 30,000 — and which models deliver the best value.',
  'best phones under 30000 in Kenya, smartphone buying guide Kenya, Infinix Hot 50 Pro, Redmi Note 14 Kenya, Tecno Camon 30',
  FALSE,
  'Find your next smartphone',
  'Compare AMOLED displays, big batteries, 256GB storage and genuine warranty on our phones and tablets page.',
  'Shop phones',
  '/category/phones-tablets',
  (SELECT "id" FROM "User" WHERE "email" = 'admin@chap.co.ke' LIMIT 1),
  NOW() - INTERVAL '13 days',
  NOW() - INTERVAL '12 days'
)
ON CONFLICT ("slug") DO UPDATE SET
  "title" = EXCLUDED."title",
  "excerpt" = EXCLUDED."excerpt",
  "body" = EXCLUDED."body",
  "coverUrl" = EXCLUDED."coverUrl",
  "status" = EXCLUDED."status",
  "publishedAt" = COALESCE("BlogPost"."publishedAt", EXCLUDED."publishedAt"),
  "seoTitle" = EXCLUDED."seoTitle",
  "seoDescription" = EXCLUDED."seoDescription",
  "seoKeywords" = EXCLUDED."seoKeywords",
  "featured" = EXCLUDED."featured",
  "ctaTitle" = EXCLUDED."ctaTitle",
  "ctaText" = EXCLUDED."ctaText",
  "ctaButtonLabel" = EXCLUDED."ctaButtonLabel",
  "ctaUrl" = EXCLUDED."ctaUrl",
  "authorId" = COALESCE("BlogPost"."authorId", EXCLUDED."authorId"),
  "updatedAt" = NOW()
WHERE array_length(regexp_split_to_array(btrim(regexp_replace("BlogPost"."body", '<[^>]+>', ' ', 'g')), '\s+'), 1) < 500
   OR "BlogPost"."coverUrl" IS NULL
   OR "BlogPost"."status" <> 'published';

INSERT INTO "BlogPost" (
  "id", "title", "slug", "excerpt", "body", "coverUrl", "status", "publishedAt", "seoTitle", "seoDescription", "seoKeywords", "featured", "ctaTitle", "ctaText", "ctaButtonLabel", "ctaUrl", "authorId", "createdAt", "updatedAt"
) VALUES (
'blog_3dd8c19ea37fb495071b',
  'Sell with CHAP: How the Reseller Programme Works',
  'how-reseller-programme-works',
  'Turn your WhatsApp status, TikTok and Facebook groups into income. Here is exactly how CHAP reseller commissions, tracking and M-Pesa withdrawals work.',
  $blog$## Sell with CHAP. We handle the rest.

CHAP's reseller programme lets everyday Kenyans earn commission by sharing products they love — without buying stock, handling deliveries or chasing payments. If you have an active social media presence, a WhatsApp status or a community group, you can turn your recommendations into extra income.

## How it works

1. **Register free** from the [Resellers page](/resellers) and wait for approval.
2. **Share your unique links** for any product on CHAP. Every link carries your reseller code.
3. When someone buys through your link, we track the sale for 30 days using last-click attribution.
4. Once the order is **delivered** and the return window closes, your commission becomes withdrawable.
5. **Withdraw to M-Pesa** once you reach the minimum withdrawal amount.

## How much can you earn?

Commission is a percentage of the item price — typically 4–6%, with higher rates on selected products and fashion. The exact commission amount is shown on every product inside your reseller catalogue, so you always know what a sale will earn before you share it.

> Resellers never collect customer payments. Customers always check out and pay on CHAP, so you never handle cash, cards or disputes.

## Tips to earn more

- Share your link on WhatsApp status and in genuinely helpful product groups.
- Post deal finds on TikTok and explain why a product is worth buying.
- Focus on products with good ratings and healthy stock so customers can complete their orders.
- Share your overall reseller page link alongside individual products so followers can browse everything.
- Follow up politely with people who ask questions — good service leads to more clicks and sales.
- Keep your product knowledge sharp: mention battery life, warranty and who the product is best for before sharing your link.

## Getting paid safely

Your reseller dashboard shows clicks, orders, approved commissions and pending balances. When an order is delivered and the return window has passed, the commission moves to your cleared balance. You can then request a withdrawal to your M-Pesa number from the payouts page.

Keep your account details accurate, especially your M-Pesa phone number, and never share your password with anyone. CHAP will never ask for your M-Pesa PIN or an OTP code.

## Do I need to buy stock?

No. Reselling on CHAP is commission-based. You promote genuine products listed on CHAP, and we handle the sale, payment, delivery and customer support. That means you can start earning with only a phone and an internet connection.

## Ready to start?

Pick one product you genuinely recommend, share your personal experience with it, and answer questions quickly. Consistency beats spam: a few helpful posts each week build trust, and trust turns followers into customers.

## Frequently asked questions

**Is it free to join?** Yes. Creating an account and applying to the reseller programme is free.

**How long does approval take?** Our team reviews applications and you will receive an email once your account is approved.

**Can I share products from any category?** Yes — you can share any active product. Your dashboard highlights the commission you earn on each item.

**What happens if an order is returned?** Commission is only confirmed after delivery and the return window, so returned or cancelled orders do not earn commission.

[Join the reseller programme](/resellers) today and start sharing smarter.$blog$,
  '/banners/blog-reseller.jpg',
  'published',
  NOW() - INTERVAL '20 days',
  'Sell with CHAP: How the Reseller Programme Works',
  'Turn your WhatsApp status, TikTok and Facebook groups into income. Here is exactly how CHAP reseller commissions, tracking and M-Pesa withdrawals work.',
  'CHAP reseller programme, earn money online Kenya, affiliate Kenya, M-Pesa commissions, resell electronics Kenya',
  FALSE,
  'Turn your social feed into income',
  'Join free, share unique product links on WhatsApp or TikTok, and withdraw your commission to M-Pesa.',
  'Become a reseller',
  '/resellers',
  (SELECT "id" FROM "User" WHERE "email" = 'admin@chap.co.ke' LIMIT 1),
  NOW() - INTERVAL '21 days',
  NOW() - INTERVAL '20 days'
)
ON CONFLICT ("slug") DO UPDATE SET
  "title" = EXCLUDED."title",
  "excerpt" = EXCLUDED."excerpt",
  "body" = EXCLUDED."body",
  "coverUrl" = EXCLUDED."coverUrl",
  "status" = EXCLUDED."status",
  "publishedAt" = COALESCE("BlogPost"."publishedAt", EXCLUDED."publishedAt"),
  "seoTitle" = EXCLUDED."seoTitle",
  "seoDescription" = EXCLUDED."seoDescription",
  "seoKeywords" = EXCLUDED."seoKeywords",
  "featured" = EXCLUDED."featured",
  "ctaTitle" = EXCLUDED."ctaTitle",
  "ctaText" = EXCLUDED."ctaText",
  "ctaButtonLabel" = EXCLUDED."ctaButtonLabel",
  "ctaUrl" = EXCLUDED."ctaUrl",
  "authorId" = COALESCE("BlogPost"."authorId", EXCLUDED."authorId"),
  "updatedAt" = NOW()
WHERE array_length(regexp_split_to_array(btrim(regexp_replace("BlogPost"."body", '<[^>]+>', ' ', 'g')), '\s+'), 1) < 500
   OR "BlogPost"."coverUrl" IS NULL
   OR "BlogPost"."status" <> 'published';

INSERT INTO "BlogPost" (
  "id", "title", "slug", "excerpt", "body", "coverUrl", "status", "publishedAt", "seoTitle", "seoDescription", "seoKeywords", "featured", "ctaTitle", "ctaText", "ctaButtonLabel", "ctaUrl", "authorId", "createdAt", "updatedAt"
) VALUES (
'blog_badea9ec55e198cb5f1d',
  'Build a Productive Home Office Under KES 100,000 in Kenya',
  'draft-home-office-setup-guide',
  'A practical guide to setting up a comfortable, reliable home office on a budget — desk, chair, laptop, monitor, printer and power backup.',
  $blog$## Why a proper home office pays for itself

Whether you work remotely, run a small business or study online, a well-planned home office makes you more productive and protects your health. You do not need to spend a fortune. With a clear budget of around KES 100,000, you can assemble a setup that is comfortable for long hours and reliable enough for client calls, spreadsheets and creative work.

## Start with the essentials

### 1. A reliable laptop

Your laptop is the heart of the setup. Look for a modern Intel Core i5 or Ryzen 5 processor, 8GB–16GB of RAM and a fast SSD. A 15.6-inch Full HD screen is a good balance between portability and comfortable viewing. If you already own a capable laptop, spend the saved budget on a better chair and monitor instead.

### 2. A comfortable chair and desk

A supportive chair with adjustable height and good back support matters more than a fancy desk. Choose a desk that gives you enough space for your laptop, a notebook and a drink, with room to keep cables tidy. Our [office and productivity category](/category/office-productivity) has practical options for home offices.

### 3. A monitor and keyboard

Working on a laptop screen all day can strain your neck and eyes. Adding a 24-inch Full HD monitor lets you keep documents side by side. A wireless keyboard and mouse combo keeps your desk uncluttered and lets you place the laptop at a comfortable height.

### 4. A printer or scanner

If your work involves invoices, contracts, school forms or shipping labels, an all-in-one printer is worth including. A compact inkjet or laser printer can print, scan and copy without taking up much desk space. Check the cost of replacement cartridges before you choose a model.

## Don't forget power and internet

Power interruptions can ruin a client call or lose unsaved work. A small UPS or a reliable power bank for your laptop keeps you running during short outages. For internet, compare fibre and mobile data bundles based on your area and usage. A backup mobile router or hotspot is useful if your main connection goes down.

## Budget breakdown

- Laptop: around KES 50,000–60,000
- Ergonomic chair: KES 10,000–15,000
- Desk: KES 8,000–12,000
- 24-inch monitor: KES 12,000–16,000
- Keyboard and mouse: KES 2,000–4,000
- Power protection and cables: KES 3,000–5,000

You can phase the purchases over a few months: start with the laptop and chair, then add the monitor and accessories as your budget allows.

## Paying for your setup

CHAP accepts M-Pesa STK Push for instant payment and pay on delivery in approved counties. For eligible electronics such as laptops, monitors, printers and home appliances, you can use Lipa Mdogo Mdogo: pay a 30% deposit today, then spread the balance over weekly M-Pesa installments for 4, 8, 12 or 24 weeks. The plan charges 10% flat interest on the financed balance and shows your full schedule before you confirm.

## Final checklist

1. Measure your available space before buying a desk.
2. Set the monitor at eye level.
3. Keep cables organised and off the floor.
4. Test your internet and power backup before an important call.
5. Add a small plant or lamp to make the space pleasant.

Browse the [office and productivity range](/category/office-productivity) and [laptops and computers](/category/laptops-computers) to start building your home office today.$blog$,
  '/banners/blog-home-office.jpg',
  'published',
  NOW() - INTERVAL '8 days',
  'Build a Productive Home Office Under KES 100,000 in Kenya',
  'A practical guide to setting up a comfortable, reliable home office on a budget — desk, chair, laptop, monitor, printer and power backup.',
  'home office setup Kenya, work from home budget Kenya, buy laptop Kenya, ergonomic chair Kenya, home office under 100000',
  FALSE,
  'Build your productive home office',
  'Shop laptops, monitors, printers and office essentials with delivery across all 47 counties.',
  'Shop office & tech',
  '/category/laptops-computers',
  (SELECT "id" FROM "User" WHERE "email" = 'admin@chap.co.ke' LIMIT 1),
  NOW() - INTERVAL '9 days',
  NOW() - INTERVAL '8 days'
)
ON CONFLICT ("slug") DO UPDATE SET
  "title" = EXCLUDED."title",
  "excerpt" = EXCLUDED."excerpt",
  "body" = EXCLUDED."body",
  "coverUrl" = EXCLUDED."coverUrl",
  "status" = EXCLUDED."status",
  "publishedAt" = COALESCE("BlogPost"."publishedAt", EXCLUDED."publishedAt"),
  "seoTitle" = EXCLUDED."seoTitle",
  "seoDescription" = EXCLUDED."seoDescription",
  "seoKeywords" = EXCLUDED."seoKeywords",
  "featured" = EXCLUDED."featured",
  "ctaTitle" = EXCLUDED."ctaTitle",
  "ctaText" = EXCLUDED."ctaText",
  "ctaButtonLabel" = EXCLUDED."ctaButtonLabel",
  "ctaUrl" = EXCLUDED."ctaUrl",
  "authorId" = COALESCE("BlogPost"."authorId", EXCLUDED."authorId"),
  "updatedAt" = NOW()
WHERE array_length(regexp_split_to_array(btrim(regexp_replace("BlogPost"."body", '<[^>]+>', ' ', 'g')), '\s+'), 1) < 500
   OR "BlogPost"."coverUrl" IS NULL
   OR "BlogPost"."status" <> 'published';

INSERT INTO "BlogPost" (
  "id", "title", "slug", "excerpt", "body", "coverUrl", "status", "publishedAt", "seoTitle", "seoDescription", "seoKeywords", "featured", "ctaTitle", "ctaText", "ctaButtonLabel", "ctaUrl", "authorId", "createdAt", "updatedAt"
) VALUES (
'blog_b621c942739b050f3294',
  'Best TVs Under KES 40,000 in Kenya: Smart TV Buying Guide',
  'best-tvs-under-40000-in-kenya',
  'Smart features, 4K resolution or a bigger screen? Here''s how to choose the best television under KES 40,000 in Kenya — plus our top picks and setup tips.',
  $blog$## What can you get under KES 40,000?

Television prices in Kenya have become much more competitive. Under KES 40,000 you can find 32-inch to 43-inch smart TVs with Full HD or 4K resolution, built-in Wi-Fi, streaming apps and multiple HDMI ports. The right choice depends on how far you sit from the screen, what you watch and whether you plan to connect a soundbar or gaming console.

## Key features to compare

### Screen size and viewing distance

A 43-inch TV is the sweet spot for most Kenyan living rooms. If you sit about two metres away, 43 inches gives an immersive picture without overwhelming the room. For a small bedroom, a 32-inch TV is comfortable and easier on the budget.

### Resolution: HD, Full HD or 4K

4K TVs are now available at attractive prices, especially in the 43-inch range. If you watch Netflix, YouTube or DStv and sit close enough to notice detail, 4K is worth considering. A good Full HD panel will still look sharp for regular digital TV broadcasts.

### Smart TV platform

A smart TV should make it easy to open YouTube, Netflix and other streaming apps without an extra box. Check that the interface feels responsive and that the remote is simple to use. Built-in Wi-Fi saves you from extra cables.

### Ports and sound

Look for at least two HDMI ports if you plan to connect a decoder, soundbar or console. Most slim TVs have modest built-in speakers, so a budget soundbar or home theatre system can make a big difference to movie nights.

## Our top picks

- **Hisense 43A6K 4K Smart TV** — a strong all-round 43-inch 4K smart TV with popular streaming apps and a slim bezel.
- **LG 43-inch 4K Smart TV** — excellent picture processing and a user-friendly webOS interface.
- **Samsung 32-inch Smart TV** — a practical bedroom or small living room option with a crisp display and easy screen mirroring.

Be sure to check the exact model, warranty and stock on each product page before ordering.

## Smart TV apps worth checking

Before buying, confirm the TV supports the streaming apps you use most, such as YouTube, Netflix and local catch-up services. A responsive smart interface and regular software updates make a big difference to daily viewing, especially if you do not plan to add a separate TV box.

## Tips for installing your new TV

1. Mount the TV at eye level when seated, or use a sturdy TV stand.
2. Connect your Wi-Fi and update the TV software before watching.
3. Adjust picture mode to "Standard" or "Movie" instead of the bright showroom "Vivid" mode.
4. Use a surge protector to protect the TV from power spikes.
5. Keep the screen clean with a soft dry cloth — never spray liquid directly on it.

## How to pay

Pay instantly with M-Pesa STK Push or choose pay on delivery in approved zones. Eligible TVs qualify for Lipa Mdogo Mdogo: pay a 30% deposit today, then weekly M-Pesa installments over 4, 8, 12 or 24 weeks. A 10% flat interest applies to the financed balance and is shown clearly before you confirm your plan.

## Before you buy

- Measure the space where the TV will sit.
- Confirm the warranty period and what it covers.
- Read customer reviews about picture quality and sound.
- Check that the model includes the streaming apps you use.

Shop our [TVs and electronics category](/category/tvs) or check the latest [Super Deals](/deals) for limited-time TV discounts.$blog$,
  '/banners/deals-header.jpg',
  'published',
  NOW() - INTERVAL '15 days',
  'Best TVs Under KES 40,000 in Kenya: Smart TV Buying Guide',
  'Smart features, 4K resolution or a bigger screen? Here''s how to choose the best television under KES 40,000 in Kenya — plus our top picks and setup tips.',
  'best TVs under 40000 in Kenya, smart TV buying guide Kenya, Hisense 43 inch Kenya, LG 4K TV Kenya, buy TV M-Pesa',
  FALSE,
  'Upgrade your movie nights',
  'Compare 32-inch and 43-inch smart TVs with 4K, streaming apps and genuine warranty.',
  'Shop TVs',
  '/category/tvs',
  (SELECT "id" FROM "User" WHERE "email" = 'admin@chap.co.ke' LIMIT 1),
  NOW() - INTERVAL '16 days',
  NOW() - INTERVAL '15 days'
)
ON CONFLICT ("slug") DO UPDATE SET
  "title" = EXCLUDED."title",
  "excerpt" = EXCLUDED."excerpt",
  "body" = EXCLUDED."body",
  "coverUrl" = EXCLUDED."coverUrl",
  "status" = EXCLUDED."status",
  "publishedAt" = COALESCE("BlogPost"."publishedAt", EXCLUDED."publishedAt"),
  "seoTitle" = EXCLUDED."seoTitle",
  "seoDescription" = EXCLUDED."seoDescription",
  "seoKeywords" = EXCLUDED."seoKeywords",
  "featured" = EXCLUDED."featured",
  "ctaTitle" = EXCLUDED."ctaTitle",
  "ctaText" = EXCLUDED."ctaText",
  "ctaButtonLabel" = EXCLUDED."ctaButtonLabel",
  "ctaUrl" = EXCLUDED."ctaUrl",
  "authorId" = COALESCE("BlogPost"."authorId", EXCLUDED."authorId"),
  "updatedAt" = NOW()
WHERE array_length(regexp_split_to_array(btrim(regexp_replace("BlogPost"."body", '<[^>]+>', ' ', 'g')), '\s+'), 1) < 500
   OR "BlogPost"."coverUrl" IS NULL
   OR "BlogPost"."status" <> 'published';

INSERT INTO "BlogPost" (
  "id", "title", "slug", "excerpt", "body", "coverUrl", "status", "publishedAt", "seoTitle", "seoDescription", "seoKeywords", "featured", "ctaTitle", "ctaText", "ctaButtonLabel", "ctaUrl", "authorId", "createdAt", "updatedAt"
) VALUES (
'blog_c6f6dcaa9917d55bad25',
  'How to Choose the Best Fridge in Kenya: Size, Energy & Budget Guide',
  'best-fridges-in-kenya-buying-guide',
  'Single door or double door? How many litres does your family need? A practical guide to buying a fridge or freezer in Kenya without overspending on energy.',
  $blog$## Why choosing the right fridge matters

A fridge runs every hour of every day, so the wrong choice can cost you money for years. Buying a model that is too small leads to daily frustration, while an oversized or inefficient fridge wastes electricity and space. In Kenya's climate and power environment, reliability, energy use and after-sales support are just as important as price.

## Step 1: Decide on the size and layout

For a single person or couple, a 90–150 litre single-door fridge is often enough. For a family of three to five, a 150–250 litre double-door fridge gives you separate fridge and freezer compartments and better organisation. Larger families or small businesses can consider 300 litres and above.

Think about your kitchen space before buying. Measure the width, depth and height of the available spot, and leave breathing room around the fridge for ventilation. Check that the door can open fully without hitting a wall or cabinet.

## Step 2: Compare energy consumption

Energy use is one of the biggest running costs. Look for energy-efficient models and compare the rated power consumption where available. A well-insulated fridge maintains temperature with less work from the compressor, which is especially helpful during power fluctuations.

## Step 3: Consider defrost and cooling features

Manual-defrost models are affordable and reliable, but you will need to defrost the freezer occasionally. Frost-free or no-frost models prevent ice build-up and are more convenient for busy families. Some models include a dedicated chiller compartment for meat and fish, adjustable shelves and crisper drawers for vegetables.

## Step 4: Don't overlook after-sales support

Check the warranty period and whether spare parts are easy to find in Kenya. Popular brands such as LG, Samsung, Hisense and Ramtons have service networks in major towns. Read customer reviews and buy from a trusted retailer.

## Practical tips for using your fridge efficiently

- Place the fridge away from direct sunlight and the cooker.
- Leave a gap behind and around the fridge for air circulation.
- Do not overload the fridge — cold air needs space to circulate.
- Keep the door seals clean and check that they close tightly.
- Defrost manual freezers before ice builds up.
- Let hot food cool slightly before putting it inside.

## Can you put a fridge on Lipa Mdogo Mdogo?

Yes — home appliances are among the eligible electronics for Lipa Mdogo Mdogo. You pay a 30% deposit today via M-Pesa and spread the balance over weekly installments for 4, 8, 12 or 24 weeks. The plan charges 10% flat interest on the financed balance, with the full cost and schedule shown at checkout before you confirm. That makes it easier to buy a quality fridge without draining your emergency savings.

## Budget guide

- Small single-door fridge: entry-level budget
- Double-door family fridge: mid-range budget
- Large frost-free fridge or side-by-side: premium budget

Set a realistic budget that includes delivery and any stand or stabiliser you might need. A voltage stabiliser or surge protector can help protect the compressor during power fluctuations.

## Final checklist

1. Measure your space and doorways.
2. Match the capacity to your household size.
3. Compare energy use and warranty.
4. Read verified reviews.
5. Choose M-Pesa, pay on delivery or Lipa Mdogo Mdogo.

Browse [home appliances](/category/home-appliances) and [fridges and freezers](/category/fridges) to compare models and prices.$blog$,
  '/banners/hero-super-deals.jpg',
  'published',
  NOW() - INTERVAL '18 days',
  'How to Choose the Best Fridge in Kenya: Size, Energy & Budget Guide',
  'Single door or double door? How many litres does your family need? A practical guide to buying a fridge or freezer in Kenya without overspending on energy.',
  'best fridge in Kenya, fridge buying guide Kenya, double door fridge Kenya, energy saving fridge, Lipa Mdogo Mdogo appliances',
  FALSE,
  'Upgrade your kitchen',
  'Find single-door, double-door and frost-free fridges with clear warranties and financing options.',
  'Shop home appliances',
  '/category/home-appliances',
  (SELECT "id" FROM "User" WHERE "email" = 'admin@chap.co.ke' LIMIT 1),
  NOW() - INTERVAL '19 days',
  NOW() - INTERVAL '18 days'
)
ON CONFLICT ("slug") DO UPDATE SET
  "title" = EXCLUDED."title",
  "excerpt" = EXCLUDED."excerpt",
  "body" = EXCLUDED."body",
  "coverUrl" = EXCLUDED."coverUrl",
  "status" = EXCLUDED."status",
  "publishedAt" = COALESCE("BlogPost"."publishedAt", EXCLUDED."publishedAt"),
  "seoTitle" = EXCLUDED."seoTitle",
  "seoDescription" = EXCLUDED."seoDescription",
  "seoKeywords" = EXCLUDED."seoKeywords",
  "featured" = EXCLUDED."featured",
  "ctaTitle" = EXCLUDED."ctaTitle",
  "ctaText" = EXCLUDED."ctaText",
  "ctaButtonLabel" = EXCLUDED."ctaButtonLabel",
  "ctaUrl" = EXCLUDED."ctaUrl",
  "authorId" = COALESCE("BlogPost"."authorId", EXCLUDED."authorId"),
  "updatedAt" = NOW()
WHERE array_length(regexp_split_to_array(btrim(regexp_replace("BlogPost"."body", '<[^>]+>', ' ', 'g')), '\s+'), 1) < 500
   OR "BlogPost"."coverUrl" IS NULL
   OR "BlogPost"."status" <> 'published';

INSERT INTO "BlogPost" (
  "id", "title", "slug", "excerpt", "body", "coverUrl", "status", "publishedAt", "seoTitle", "seoDescription", "seoKeywords", "featured", "ctaTitle", "ctaText", "ctaButtonLabel", "ctaUrl", "authorId", "createdAt", "updatedAt"
) VALUES (
'blog_ab7f3a4d5b15074cc68e',
  'How Lipa Mdogo Mdogo Works at CHAP: Deposit, Interest & Weekly Payments',
  'how-lipa-mdogo-mdogo-installments-work',
  'Everything you need to know about Lipa Mdogo Mdogo — which electronics qualify, how the 30% deposit and 10% interest work, and how weekly M-Pesa installments are collected.',
  $blog$## What is Lipa Mdogo Mdogo?

Lipa Mdogo Mdogo means "pay small small". It is CHAP's in-house installment plan that lets you take home an eligible electronic product today by paying a deposit, then spreading the remaining balance over weekly M-Pesa installments. It is designed for people who want a phone, laptop, TV or home appliance now without using a loan app or credit card.

## Which products are eligible?

Lipa Mdogo Mdogo is available on eligible electronics only:

- Phones and tablets
- Laptops and computers
- TVs, audio and headphones
- Home appliances such as fridges, washing machines and small appliances
- Smart home and security devices
- Gaming consoles and accessories

Fashion, beauty, groceries, cookware, office furniture and other non-electronic items are not eligible. If your cart contains a non-eligible item, the checkout will explain that the plan is only available for eligible electronics.

## How the deposit and interest work

The standard plan requires a **30% deposit** of your order total, paid today via M-Pesa STK Push. The remaining balance — called the financed balance — attracts a **10% flat interest** charge. Your deposit, interest amount and total payable are shown clearly at checkout before you confirm the plan.

Here is a simple example:

- Order total: KES 28,999
- 30% deposit today: KES 8,700
- Financed balance: KES 20,299
- 10% interest on the financed balance: about KES 2,030
- Balance paid weekly over 8 weeks: about KES 2,792 per week
- Total payable: KES 31,029

The exact figures are calculated automatically at checkout and depend on the plan length you choose.

## Choose your term

You can choose 4, 8, 12 or 24 weekly installments. Shorter terms mean larger weekly payments; longer terms reduce the weekly amount. Pick a plan that fits your weekly budget comfortably.

## How weekly payments are collected

After you place the order, you are taken to a secure payment page. We send an M-Pesa STK Push prompt to your Safaricom number for the deposit and for each weekly installment. You can also pay from your account order page or the tracking page. We send email reminders before due dates.

Once each payment is confirmed by Safaricom, your schedule updates automatically. Your items are reserved from the moment the plan starts and are packed and dispatched as soon as the final installment clears.

## What happens if you miss a payment?

If a payment is late, we send reminders by SMS and email. Unpaid plans may be cancelled and the reserved item released. You can pay an installment early at any time. If you cancel an active plan before dispatch, you are refunded what you have paid, less any delivery costs already incurred.

## Lipa Mdogo Mdogo vs other payment options

Pay with M-Pesa if you want to settle the full amount instantly. Choose pay on delivery in approved counties if you prefer to inspect the item before paying. Lipa Mdogo Mdogo is best when you need the item now and want to spread the cost over several weeks with clear, predictable payments.

## Ready to start?

Look for the Lipa Mdogo Mdogo panel on eligible product pages and choose the plan at checkout. Browse [phones and tablets](/category/phones-tablets), [laptops and computers](/category/laptops-computers) or [home appliances](/category/home-appliances) to find your next upgrade.$blog$,
  '/banners/hero-payday.jpg',
  'published',
  NOW() - INTERVAL '5 days',
  'How Lipa Mdogo Mdogo Works at CHAP: Deposit, Interest & Weekly Payments',
  'Everything you need to know about Lipa Mdogo Mdogo — which electronics qualify, how the 30% deposit and 10% interest work, and how weekly M-Pesa installmen...',
  'Lipa Mdogo Mdogo CHAP, Lipa Mdogo Mdogo interest, electronics installments Kenya, weekly M-Pesa payments, buy phone on installments Kenya',
  FALSE,
  'Own it today with Lipa Mdogo Mdogo',
  'Pay a 30% deposit, then spread the balance weekly over 4, 8, 12 or 24 weeks on eligible electronics.',
  'Shop eligible electronics',
  '/category/phones-tablets',
  (SELECT "id" FROM "User" WHERE "email" = 'admin@chap.co.ke' LIMIT 1),
  NOW() - INTERVAL '6 days',
  NOW() - INTERVAL '5 days'
)
ON CONFLICT ("slug") DO UPDATE SET
  "title" = EXCLUDED."title",
  "excerpt" = EXCLUDED."excerpt",
  "body" = EXCLUDED."body",
  "coverUrl" = EXCLUDED."coverUrl",
  "status" = EXCLUDED."status",
  "publishedAt" = COALESCE("BlogPost"."publishedAt", EXCLUDED."publishedAt"),
  "seoTitle" = EXCLUDED."seoTitle",
  "seoDescription" = EXCLUDED."seoDescription",
  "seoKeywords" = EXCLUDED."seoKeywords",
  "featured" = EXCLUDED."featured",
  "ctaTitle" = EXCLUDED."ctaTitle",
  "ctaText" = EXCLUDED."ctaText",
  "ctaButtonLabel" = EXCLUDED."ctaButtonLabel",
  "ctaUrl" = EXCLUDED."ctaUrl",
  "authorId" = COALESCE("BlogPost"."authorId", EXCLUDED."authorId"),
  "updatedAt" = NOW()
WHERE array_length(regexp_split_to_array(btrim(regexp_replace("BlogPost"."body", '<[^>]+>', ' ', 'g')), '\s+'), 1) < 500
   OR "BlogPost"."coverUrl" IS NULL
   OR "BlogPost"."status" <> 'published';

INSERT INTO "BlogPost" (
  "id", "title", "slug", "excerpt", "body", "coverUrl", "status", "publishedAt", "seoTitle", "seoDescription", "seoKeywords", "featured", "ctaTitle", "ctaText", "ctaButtonLabel", "ctaUrl", "authorId", "createdAt", "updatedAt"
) VALUES (
'blog_20c59e75acb5532eaec4',
  'Best Wireless Headphones Under KES 10,000 in Kenya (2026 Guide)',
  'best-wireless-headphones-under-10000-kenya',
  'Looking for wireless headphones under KES 10,000? Compare battery life, noise cancellation, comfort and call quality to find the best fit for work, travel and workouts.',
  $blog$## Wireless headphones under KES 10,000

Wireless headphones have become an everyday essential — for music, podcasts, online meetings, gaming and blocking out noise on the matatu. The good news is that you no longer need to spend a fortune to get decent sound, long battery life and a comfortable fit.

## What to look for

### Battery life

Look for at least 20–30 hours of playback on a single charge, and a quick-charge feature that gives you several hours of listening from a short charge. If you commute daily, a USB-C charging port is also convenient.

### Comfort and fit

Over-ear headphones with soft ear cushions are ideal for long listening sessions at home or in the office. In-ear buds are lighter and easier to carry, especially for workouts. If you wear glasses, choose a model with gentle clamping force.

### Noise cancellation and call quality

Active noise cancellation helps reduce engine and traffic noise, while passive isolation comes from a good seal. If you take many calls, look for a model with a built-in microphone that clearly picks up your voice. Read reviews about call quality rather than relying only on the box description.

### Connectivity and controls

Bluetooth 5.2 or newer gives a more stable connection and better battery efficiency. Easy-to-reach buttons or touch controls for play/pause, volume and calls make daily use much smoother. Multipoint pairing is a bonus if you switch between a laptop and phone.

## Wired or wireless?

Wireless headphones are ideal for commuting, workouts and working from a laptop without cables. If you mostly listen at a desk and want the lowest possible price, wired headphones can offer great sound for less, but wireless models with Bluetooth 5.3 and USB-C charging are easier to live with every day.

## Our top picks

- **Sony WH-CH720N** — lightweight over-ear headphones with active noise cancellation, long battery life and clear call quality. Great for work and travel.
- **Oraimo FreePods 4 ANC** — budget-friendly earbuds with active noise cancellation and a compact charging case.
- **Anker Soundcore Life Q30** — comfortable over-ear headphones with strong noise cancellation and rich bass.
- **JBL Go 4** — if you prefer a portable speaker for shared listening, this compact Bluetooth speaker delivers surprising punch for its size.

Choose over-ear headphones for all-day comfort and focus; choose earbuds for portability and exercise.

## How to get the best sound

1. Choose the right ear tips for a secure seal.
2. Use the equaliser in your music app to tune bass and treble.
3. Keep firmware updated through the companion app where available.
4. Avoid listening at very high volumes for long periods.
5. Store headphones in a pouch to protect the ear cushions and hinges.

## Paying for your headphones

CHAP accepts M-Pesa STK Push for fast checkout and offers pay on delivery in approved counties. Headphones and audio accessories are electronics, so they may also qualify for Lipa Mdogo Mdogo: pay a 30% deposit today and spread the rest over weekly M-Pesa installments for 4, 8, 12 or 24 weeks. Interest is 10% on the financed balance and the full schedule is shown at checkout.

## Before you buy

- Compare battery life and charging time.
- Check the warranty period.
- Read verified reviews about comfort and microphone quality.
- Confirm stock and delivery time for your county.

Browse [audio and headphones](/category/audio) or check today's [Super Deals](/deals) for discounts on wireless audio.$blog$,
  '/banners/hero-new-arrivals.jpg',
  'published',
  NOW() - INTERVAL '10 days',
  'Best Wireless Headphones Under KES 10,000 in Kenya (2026 Guide)',
  'Looking for wireless headphones under KES 10,000? Compare battery life, noise cancellation, comfort and call quality to find the best fit for work, travel...',
  'best wireless headphones under 10000 in Kenya, Sony WH-CH720N Kenya, Anker Soundcore Life Q30, Oraimo FreePods 4, budget headphones Kenya',
  FALSE,
  'Find your perfect sound',
  'Shop wireless headphones, earbuds and speakers with noise cancellation, long battery life and fast delivery.',
  'Shop audio',
  '/category/audio',
  (SELECT "id" FROM "User" WHERE "email" = 'admin@chap.co.ke' LIMIT 1),
  NOW() - INTERVAL '11 days',
  NOW() - INTERVAL '10 days'
)
ON CONFLICT ("slug") DO UPDATE SET
  "title" = EXCLUDED."title",
  "excerpt" = EXCLUDED."excerpt",
  "body" = EXCLUDED."body",
  "coverUrl" = EXCLUDED."coverUrl",
  "status" = EXCLUDED."status",
  "publishedAt" = COALESCE("BlogPost"."publishedAt", EXCLUDED."publishedAt"),
  "seoTitle" = EXCLUDED."seoTitle",
  "seoDescription" = EXCLUDED."seoDescription",
  "seoKeywords" = EXCLUDED."seoKeywords",
  "featured" = EXCLUDED."featured",
  "ctaTitle" = EXCLUDED."ctaTitle",
  "ctaText" = EXCLUDED."ctaText",
  "ctaButtonLabel" = EXCLUDED."ctaButtonLabel",
  "ctaUrl" = EXCLUDED."ctaUrl",
  "authorId" = COALESCE("BlogPost"."authorId", EXCLUDED."authorId"),
  "updatedAt" = NOW()
WHERE array_length(regexp_split_to_array(btrim(regexp_replace("BlogPost"."body", '<[^>]+>', ' ', 'g')), '\s+'), 1) < 500
   OR "BlogPost"."coverUrl" IS NULL
   OR "BlogPost"."status" <> 'published';

INSERT INTO "BlogPost" (
  "id", "title", "slug", "excerpt", "body", "coverUrl", "status", "publishedAt", "seoTitle", "seoDescription", "seoKeywords", "featured", "ctaTitle", "ctaText", "ctaButtonLabel", "ctaUrl", "authorId", "createdAt", "updatedAt"
) VALUES (
'blog_5957804538452fb0534c',
  'How to Track Your CHAP Order & Understand Delivery Timelines',
  'how-to-track-your-chap-order-and-delivery',
  'Placed an order and wondering where it is? Here''s how to track your CHAP order, what each status means, and how delivery times work across Kenya''s 47 counties.',
  $blog$## Tracking your order is easy

After you place an order on CHAP, you can follow it from payment confirmation all the way to delivery. Every order has a unique order number that looks like CHP-XXXXXX-XXXXXX. Keep this number safe — you will need it to track your order or contact support.

## How to track your order

1. Go to the [Track Order page](/track).
2. Enter your order number.
3. Enter the email address or phone number you used at checkout.
4. Tap **Track** to see your order status, items, payment progress and delivery updates.

If you have an account, you can also sign in and open **Account → Orders** to see all your orders and their current status. You can also view and download your invoice or receipt from the order page.

## What each order status means

- **Order received** — we have your order and are waiting for payment confirmation or a quick confirmation call for high-value pay-on-delivery orders.
- **Payment confirmed** — your payment has been verified and your order is ready for processing.
- **Processing** — our team is preparing your items for packing.
- **Supplier notified** — an item fulfilled by a marketplace supplier has been sent to the supplier for dispatch.
- **Ready for dispatch** — your parcel is packed and waiting for the courier.
- **Shipped** — your parcel has left our warehouse or the supplier and is on the way.
- **Out for delivery** — the rider or courier is delivering your parcel today.
- **Delivered** — your order has arrived. Please inspect your items on delivery.

If you chose Lipa Mdogo Mdogo, your order stays reserved while you pay your weekly installments and moves to processing once the final payment clears.

If an order includes several items, some products may be packed in separate parcels. Each parcel appears with its own tracking update so you can see exactly what has been dispatched and what is still being prepared.

## Delivery timelines across Kenya

Delivery times depend on your county, the delivery method and stock availability:

- **Nairobi metro:** often same-day or next-day delivery for orders placed early.
- **Major towns** such as Mombasa, Kisumu, Nakuru and Eldoret: typically 1–2 business days.
- **Other counties:** usually 2–4 business days via courier or pickup point.

Marketplace items fulfilled by verified suppliers may arrive separately and can take a little longer. You will receive updates by email and SMS at each stage.

## Delivery methods

- **Doorstep delivery:** delivered to your address by rider or courier.
- **Courier delivery:** delivered to your town or nearest courier office.
- **Pickup point:** collect from a partner pickup location near you.

Delivery fees are calculated at checkout based on your county, the weight of your items and the delivery method you choose.

## What if my order is delayed?

Check the tracking page first for the latest status. If an order is marked as shipped, the courier may need a little extra time during busy periods. You can contact our support team on WhatsApp with your order number for a quick update. We are available seven days a week.

## Get help quickly

- Have your order number ready.
- For payment issues, include the M-Pesa receipt code if you have it.
- For delivery changes, contact us as early as possible.
- For returns, start the request from your account order page within the return window.

Ready to shop? Browse [Super Deals](/deals) or [all products](/products) and track your next order with confidence.$blog$,
  '/banners/page-blog.jpg',
  'published',
  NOW() - INTERVAL '2 days',
  'How to Track Your CHAP Order & Understand Delivery Timelines',
  'Placed an order and wondering where it is? Here''s how to track your CHAP order, what each status means, and how delivery times work across Kenya''s 47 count...',
  'track CHAP order, CHAP delivery Kenya, order tracking Kenya, delivery timelines Kenya, CHAP customer support',
  FALSE,
  'Track every order with confidence',
  'Browse genuine products delivered to all 47 counties, with live order status from checkout to doorstep.',
  'Browse all products',
  '/products',
  (SELECT "id" FROM "User" WHERE "email" = 'admin@chap.co.ke' LIMIT 1),
  NOW() - INTERVAL '3 days',
  NOW() - INTERVAL '2 days'
)
ON CONFLICT ("slug") DO UPDATE SET
  "title" = EXCLUDED."title",
  "excerpt" = EXCLUDED."excerpt",
  "body" = EXCLUDED."body",
  "coverUrl" = EXCLUDED."coverUrl",
  "status" = EXCLUDED."status",
  "publishedAt" = COALESCE("BlogPost"."publishedAt", EXCLUDED."publishedAt"),
  "seoTitle" = EXCLUDED."seoTitle",
  "seoDescription" = EXCLUDED."seoDescription",
  "seoKeywords" = EXCLUDED."seoKeywords",
  "featured" = EXCLUDED."featured",
  "ctaTitle" = EXCLUDED."ctaTitle",
  "ctaText" = EXCLUDED."ctaText",
  "ctaButtonLabel" = EXCLUDED."ctaButtonLabel",
  "ctaUrl" = EXCLUDED."ctaUrl",
  "authorId" = COALESCE("BlogPost"."authorId", EXCLUDED."authorId"),
  "updatedAt" = NOW()
WHERE array_length(regexp_split_to_array(btrim(regexp_replace("BlogPost"."body", '<[^>]+>', ' ', 'g')), '\s+'), 1) < 500
   OR "BlogPost"."coverUrl" IS NULL
   OR "BlogPost"."status" <> 'published';

-- Keep at least one featured guide pinned for the blog hero.
UPDATE "BlogPost" SET "featured" = TRUE WHERE "slug" = 'best-laptops-under-70000-in-kenya';
UPDATE "BlogPost" SET "featured" = FALSE WHERE "featured" = TRUE AND "slug" <> 'best-laptops-under-70000-in-kenya';

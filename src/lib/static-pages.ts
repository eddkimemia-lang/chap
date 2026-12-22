export type StaticPage = {
  title: string;
  description: string;
  body: string;
};

const RETURN_PLACEHOLDER = "{{returnWindowDays}}";

export const STATIC_PAGES: Record<string, StaticPage> = {
  shipping: {
    title: "Delivery information",
    description: "How CHAP delivers orders across all 47 Kenyan counties — delivery options, timelines, fees and tracking.",
    body: `## Delivering to all 47 counties
CHAP delivers genuine products to every county in Kenya. Whether you are in Nairobi CBD, Mombasa, Kisumu, Eldoret, a rural town or a remote village, we have a delivery option for you.

## Delivery options
- **Doorstep delivery** — available in supported towns and estates. Our rider or courier brings your order to your door.
- **Courier / pickup station** — available countrywide. We send your parcel to a reputable courier or pickup point near you, and you collect it at your convenience.
- **CHAP pickup points** — collect from a designated pickup point in select towns at a lower fee.

The options available for your location and the exact fee are shown at checkout once you select your county and town.

## Delivery timelines
- **Nairobi metro** — typically 1–2 business days.
- **Major towns** (Mombasa, Kisumu, Nakuru, Eldoret, Thika, Nyeri, Machakos and similar) — typically 2–3 business days.
- **Other counties** — typically 2–4 business days.

Pre-order items and products shipped directly by marketplace partners may take a little longer; the expected timeline is shown on the product page or communicated by our team.

## Delivery fees
Delivery fees depend on your county, zone and the delivery method you choose. Any free-delivery promotions or thresholds are applied automatically at checkout before you pay. You will always see the final delivery fee before confirming your order.

## Marketplace partner items
Some products are fulfilled by verified CHAP marketplace suppliers. If your order contains items from CHAP and from a partner supplier, they may be packed and delivered separately — at no extra delivery cost to you. You can follow each shipment from your account order page.

## Tracking your order
You can track your order at any time on our [track order page](/track) using your order number and the phone number or email used at checkout. Signed-in customers can also see live status, shipments and courier details under [My orders](/account/orders).

## Receiving your delivery
- Please ensure your phone is reachable — our rider or courier will call before arriving.
- Check the parcel and product condition in front of the rider or at the pickup station.
- For cash-on-delivery orders, please have the exact amount ready.
- If you notice visible damage, note it with the courier and contact us within 24 hours.

## Failed or delayed deliveries
If nobody is available to receive the order or the phone is unreachable, the courier may retry once or return the parcel to us. Repeated failed deliveries may incur a re-delivery fee. If your order is delayed beyond the estimated window, contact support via [support tickets](/account/support) or WhatsApp and we will chase it for you.

## Need help?
Our support team is available 7 days a week. Reach us through the [help centre](/faq) or open a support ticket from your account.`,
  },
  returns: {
    title: "Returns & refunds",
    description: "CHAP's returns policy — how to return an item, what's eligible, and how refunds are processed in Kenya.",
    body: `## Our returns window
We want you to shop with confidence. If a product is not right, you may request a return within **${RETURN_PLACEHOLDER} days** of delivery, provided the item meets the conditions below.

## What can be returned
- The item is unused, in its original condition and packaging, with all accessories, manuals, free gifts and labels intact.
- You have proof of purchase — your CHAP order number is sufficient.
- The return is requested within the returns window from the date of delivery.

## What cannot be returned
- Personal care, beauty, grooming and hygiene products once opened or used.
- Underwear, swimwear and pierced jewellery.
- Perishable goods, food items and groceries.
- Digital products, software licences and gift cards once delivered or activated.
- Custom-made, personalised or made-to-order items.
- Items damaged by misuse, accident, liquid, unauthorised repair or normal wear and tear.

## Faulty, damaged or incorrect items
If you receive a faulty, damaged or wrong item, contact us within 48 hours of delivery. We will arrange a replacement, repair or refund at no cost to you, in line with the manufacturer's warranty and your rights under the Consumer Protection Act. Please keep the original packaging and share photos or a short video of the issue where possible.

## How to request a return
1. Go to [My orders](/account/orders), open the delivered order and choose **Request a return / refund**. If you checked out as a guest, open a support ticket or contact us on WhatsApp with your order number.
2. Tell us why you are returning the item and include any photos if relevant.
3. Our team reviews your request, usually within 1 business day, and sends you return instructions.
4. Once the item is received and inspected, we approve the refund or arrange a replacement.

## Refunds
- Approved refunds are processed to the original payment method: M-Pesa payments are refunded to the paying M-Pesa number, card payments to the original card, and cash-on-delivery orders via M-Pesa.
- Refunds are processed within **5–10 business days** after the returned item has been received and inspected. Your bank or M-Pesa provider may take additional time to reflect the funds.
- Delivery fees are refunded only where the item was faulty, damaged or incorrect. For change-of-mind returns, the original delivery fee is not refunded and return transport may be deducted where CHAP arranges pickup.
- If your order included a free or discounted item under a promotion, the refund may be adjusted to reflect the value of the retained items.

## Marketplace partner items
Products fulfilled by marketplace suppliers follow the same returns process. Our team coordinates directly with the supplier so you don't have to deal with them separately.

## Exchanges
If you would like a different colour, size or variant, we will help you exchange where stock is available. If the replacement costs more, you pay the difference; if it costs less, we refund the difference.

## Contact us
Still have a question? Visit the [help centre](/faq) or open a ticket from your [account](/account/support).`,
  },
  privacy: {
    title: "Privacy policy",
    description: "How CHAP collects, uses, stores and protects your personal data in line with Kenya's Data Protection Act.",
    body: `## Introduction
CHAP Kenya ("CHAP", "we", "us") respects your privacy and is committed to protecting your personal data. This policy explains what information we collect when you use chap.co.ke, why we collect it, how we use and share it, and the rights you have under the **Data Protection Act, 2019 (Kenya)**.

## Information we collect
- **Account information** — name, email address, phone number and password (stored securely hashed).
- **Order and delivery information** — delivery addresses, county, town, recipient phone numbers and order history.
- **Payment information** — M-Pesa transaction references, payment status and amounts. We never store your M-Pesa PIN or full card numbers.
- **Communications** — support tickets, reviews, quote requests and messages you send us.
- **Technical data** — IP address, browser type, device information, pages visited and cookies necessary for the site to work.

## How we use your information
- To create and manage your account and process orders, payments and deliveries.
- To communicate with you about your orders, deliveries, returns, refunds and support requests.
- To operate the reseller programme and attribute referrals correctly.
- To prevent fraud, abuse and misuse of promotions, and to keep our records accurate.
- To improve our products, services and website experience, and to send marketing communications where you have opted in (you can unsubscribe at any time).
- To comply with legal, tax and accounting obligations in Kenya.

## Legal basis
We process personal data to perform our contract with you (processing orders and deliveries), to comply with legal obligations, for our legitimate business interests (fraud prevention, service improvement, secure operations), and with your consent where required (such as marketing emails or WhatsApp updates).

## Sharing your information
We share personal data only as needed to provide our services:
- **Marketplace suppliers** — the order and delivery details needed to fulfil items they supply. Your full contact details are limited to what is necessary for delivery.
- **Delivery and courier partners** — name, delivery address and phone number to deliver your order.
- **Payment providers** — M-Pesa and our payment integration partners process payment instructions and callbacks.
- **Communication providers** — email, SMS and WhatsApp service providers who deliver our notifications.
- **Professional and legal advisers** — where required by law or to protect our rights.

We do not sell your personal data.

## Cookies
We use strictly necessary cookies to keep you signed in, maintain your cart, remember your guest orders and attribute reseller referrals. We may also use privacy-friendly analytics to understand how the site is used. You can control cookies through your browser settings, though disabling essential cookies may prevent checkout or sign-in from working.

## Data retention
We keep personal data only for as long as necessary for the purposes described above — for example, order and tax records are kept as required by Kenyan law. When data is no longer needed, we delete or anonymise it.

## Security
We use industry-standard measures including encrypted password hashing, HTTP-only session cookies, access controls and audit logging to protect your data. No method of transmission over the internet is completely secure, but we work continuously to safeguard your information.

## Your rights
Under the Data Protection Act, 2019 you have the right to be informed, to access your personal data, to request correction of inaccurate data, to request deletion where applicable, to object to processing and to withdraw consent. To exercise any of these rights, contact us using the details below. You may also lodge a complaint with the Office of the Data Protection Commissioner (ODPC) in Kenya.

## Changes to this policy
We may update this policy from time to time. The latest version will always be available on this page, and material changes will be communicated where appropriate.

## Contact us
For privacy requests or questions, email us at support@chap.co.ke or write to CHAP Kenya, Nairobi, Kenya.`,
  },
  terms: {
    title: "Terms of service",
    description: "The terms and conditions that govern your use of CHAP and purchases made on chap.co.ke.",
    body: `## 1. About these terms
These Terms of Service govern your use of chap.co.ke and any purchase, quote, reseller or supplier activity on the CHAP platform. By using the site or creating an account you agree to these terms. If you do not agree, please do not use the site.

## 2. About CHAP
CHAP is a Kenyan online retailer and marketplace operated by CHAP Kenya. CHAP sells products directly and also allows verified third-party suppliers to list and fulfil products through the marketplace. Where an item is supplied by a marketplace partner, this is indicated on the product page and your order.

## 3. Accounts
- You must provide accurate, current information when creating an account.
- You are responsible for keeping your password confidential and for all activity under your account.
- You must be at least 18 years old, or have permission from a parent or guardian, to place an order.
- We may suspend or close accounts involved in fraud, abuse, reselling of promotional stock or breach of these terms.

## 4. Products and pricing
- We work hard to display accurate product descriptions, images, specifications and prices. Occasionally errors may occur; we may correct them and, where an error materially affects your order, contact you to confirm or cancel it.
- Prices are shown in Kenyan Shillings and include applicable taxes unless stated otherwise.
- Promotional prices and Super Deals are valid while stock lasts or until the stated end time, whichever comes first.
- Supplier cost prices and internal margins are confidential and are never disclosed to customers.

## 5. Orders and payment
- Placing an order is an offer to buy. An order is accepted when we confirm it and receive payment (or confirm cash-on-delivery eligibility).
- We accept **M-Pesa** (STK Push), **Lipa Mdogo Mdogo** weekly installments, **pay on delivery** (cash on delivery) in approved zones, and **manual bank transfer** where offered. M-Pesa payments are processed through Safaricom's Daraja API; an order is only marked paid when we receive confirmed payment from the provider.
- **Lipa Mdogo Mdogo** is an in-house installment plan for eligible electronics only — phones, tablets, laptops, computers, TVs, audio, gaming and home appliances (not fashion, beauty, groceries or stationery): pay the stated deposit today (currently 30% of the order total) and the remaining balance in weekly installments over the term you select at checkout (4, 8, 12 or 24 weeks). A flat interest rate of 10% applies to the financed balance (the order total less the deposit) and is included in the weekly installments; the deposit, interest and total payable are shown clearly at checkout. Items are reserved and dispatched only after the final installment is confirmed paid. Weekly payments are collected via M-Pesa STK Push; missed payments may delay delivery and unpaid plans may be cancelled and the reservation released. Plans cancelled before dispatch are refunded for amounts paid, less any delivery costs already incurred.
- For **pay on delivery** orders, CHAP may call you to confirm the order before dispatch. High-value pay-on-delivery orders may require confirmation. Please inspect the goods before paying the rider.
- We may cancel and refund an order if the item is unavailable, if payment is not completed, if the delivery address is outside our service area, or if we suspect fraud.

## 6. Delivery
Delivery timelines and fees are shown at checkout and described in our Delivery information page. Risk in the goods passes to you on delivery. Please inspect goods on delivery and report visible damage promptly.

## 7. Returns and refunds
Our Returns & refunds policy explains your rights to return eligible items and how refunds are processed. Nothing in these terms limits your statutory rights under Kenyan consumer law.

## 8. Reseller programme
- Resellers earn commission on delivered orders attributed through their unique referral link, subject to the programme rules shown in the reseller dashboard.
- Commission is confirmed only after delivery and the return window has passed, and is paid via M-Pesa once the minimum payout threshold is reached.
- Self-referrals, fake orders, spam, misleading claims and bidding on CHAP branded search terms are prohibited and may result in forfeiture of commission and account suspension.
- Resellers are independent promoters, not employees or agents of CHAP.

## 9. Supplier marketplace
- Suppliers must list genuine products, keep stock accurate and fulfil orders within the fulfilment deadline.
- Suppliers are paid their agreed wholesale price (less any agreed fees) on delivered orders, after the return window, via the settlement process in the supplier portal.
- CHAP may reject, unpublish or remove listings that breach our standards, and may suspend suppliers for late fulfilment, counterfeit goods or poor quality.

## 10. Acceptable use
You agree not to misuse the site, including attempting to access other users' accounts, interfering with security features, scraping data at scale, uploading malicious code, or placing fraudulent orders.

## 11. Intellectual property
All content on chap.co.ke — including the CHAP name, logo, text, graphics and software — is owned by or licensed to CHAP Kenya and may not be used without permission.

## 12. Liability
To the extent permitted by law, CHAP is not liable for indirect or consequential losses arising from use of the site. Our liability for any order is limited to the price paid for that order. Manufacturer warranties apply to products as described.

## 13. Governing law
These terms are governed by the laws of Kenya, and disputes are subject to the non-exclusive jurisdiction of the courts of Kenya.

## 14. Contact
Questions about these terms? Email support@chap.co.ke or contact us through the support centre.`,
  },
  about: {
    title: "About CHAP",
    description: "CHAP is Kenya's smart shopping destination — Super Deals on genuine products with delivery to all 47 counties.",
    body: `## Super Deals. Smart Shopping.
CHAP is a Kenyan online retailer and marketplace built to make smart shopping simple. We bring together genuine electronics, laptops, smartphones, home appliances, fashion, beauty, groceries, gaming and more — at prices that make sense.

## What makes CHAP different
- **Super Deals every day** — flash sales, payday offers and clearance prices with transparent countdowns.
- **Verified marketplace partners** — trusted suppliers list products alongside CHAP's own catalogue, with one checkout and one customer promise.
- **M-Pesa first, pay small small** — pay securely with M-Pesa STK Push, spread the cost with Lipa Mdogo Mdogo weekly installments (30% deposit, 10% interest on the financed balance), pay on delivery in approved zones, or use manual bank transfer.
- **Delivered across all 47 counties** — doorstep, courier or pickup point options.
- **Rewards that add up** — earn loyalty points on every paid order and redeem them at checkout.
- **Earn with CHAP** — resellers earn commission sharing deals, and businesses get formal B2B quotations.

## Our promise
Every product is genuine. Every price is clear. Every order is supported by a real team in Kenya, 7 days a week.`,
  },
};

export function getStaticPage(slug: string): StaticPage | null {
  return STATIC_PAGES[slug] ?? null;
}

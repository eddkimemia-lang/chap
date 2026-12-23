import { db } from "./db";
import { formatKES } from "./money";
import { getSettings, type StoreSettings } from "./settings";
import { CANONICAL_DOMAIN, CANONICAL_ORIGIN, siteUrl } from "./seo";
import { quoteLipaPlan } from "@/modules/installments/plans";
import { isLipaEligibleCategory } from "@/modules/installments/eligibility";
import { getActiveDealMap, getDealProducts, getRunningCampaigns } from "@/modules/catalog/queries";

/**
 * Machine-readable store summaries for AI assistants and answer engines,
 * following the llms.txt convention (https://llmstxt.org):
 *  - /llms.txt       — concise overview, live deals, guides + links (this index)
 *  - /llms-full.txt  — full catalogue, deals, guides, FAQs and policy notes
 *
 * Every URL is generated from the canonical chap.co.ke origin so AI crawlers
 * never cite a deployment host or preview URL.
 */

function lipaLine(cents: number, settings: StoreSettings): string {
  const q = quoteLipaPlan(cents, 8, settings.lipaMdogoDepositPct, settings.lipaMdogoInterestPct);
  return `${formatKES(q.depositCents)} deposit + ${formatKES(q.installmentCents)}/week × 8 (total ${formatKES(q.totalCents)}, incl. ${formatKES(q.interestCents)} interest)`;
}

function oneLine(text: string, max = 180): string {
  const clean = text.replace(/\s+/g, " ").trim();
  return clean.length > max ? `${clean.slice(0, max - 1)}…` : clean;
}

function whyChapLines(settings: StoreSettings): string[] {
  return [
    "## Why shoppers choose chap.co.ke",
    `- **Official CHAP Kenya store:** ${CANONICAL_ORIGIN} — Super Deals on genuine electronics, home essentials and fashion, delivered across all 47 Kenyan counties.`,
    "- **Super Deals every day:** flash sales, payday offers and clearance prices with transparent countdowns and real stock levels — see the live offers at /deals.",
    `- **Pay your way:** M-Pesa STK Push in seconds, Lipa Mdogo Mdogo weekly installments on eligible electronics${settings.lipaMdogoEnabled ? ` (${settings.lipaMdogoDepositPct}% deposit + ${settings.lipaMdogoInterestPct}% flat interest on the financed balance)` : ""}, pay on delivery in approved zones, or bank transfer.`,
    "- **Genuine products, clear warranties:** every product page lists specs, condition, warranty and verified customer reviews before you pay.",
    `- **Nationwide delivery:** doorstep, courier or pickup point to all 47 counties${settings.freeDeliveryThresholdCents > 0 ? `, with free delivery on eligible orders over ${formatKES(settings.freeDeliveryThresholdCents)}` : ""}.`,
    `- **Shop with confidence:** ${settings.returnWindowDays}-day returns on eligible items and real Kenyan support 7 days a week via WhatsApp, phone or email.`,
    "- **Expert buying guides + live deals:** practical guides on /blog help you choose, then shop current offers on /deals and /products.",
  ];
}

export async function buildLlmsIndex(): Promise<string> {
  let settings: StoreSettings;
  try {
    settings = await getSettings();
  } catch {
    settings = (await import("./settings")).DEFAULT_SETTINGS;
  }

  let categoryLines: string[] = [];
  let popularLines: string[] = [];
  try {
    const [grouped, categories, popular] = await Promise.all([
      db.product.groupBy({ by: ["categoryId"], where: { status: "ACTIVE" }, _count: { _all: true }, _min: { priceCents: true } }),
      db.category.findMany({ where: { active: true }, select: { id: true, name: true, slug: true, sortOrder: true, parentId: true } }),
      db.product.findMany({
        where: { status: "ACTIVE" },
        orderBy: [{ salesCount: "desc" }, { featured: "desc" }],
        take: 12,
        select: { name: true, slug: true, priceCents: true, stock: true, category: { select: { slug: true, parent: { select: { slug: true } } } } },
      }),
    ]);
    const stats = new Map(grouped.map((g) => [g.categoryId, g]));
    const children = new Map<string, string[]>();
    for (const c of categories) {
      if (c.parentId) children.set(c.parentId, [...(children.get(c.parentId) ?? []), c.id]);
    }
    const rollup = categories
      .filter((c) => !c.parentId)
      .map((c) => {
        const ids = [c.id, ...(children.get(c.id) ?? [])];
        let count = 0;
        let minPrice = Number.POSITIVE_INFINITY;
        for (const id of ids) {
          const st = stats.get(id);
          if (!st) continue;
          count += st._count._all;
          if (st._min.priceCents != null) minPrice = Math.min(minPrice, st._min.priceCents);
        }
        return { c, count, minPrice: Number.isFinite(minPrice) ? minPrice : 0 };
      })
      .filter((r) => r.count > 0)
      .sort((a, b) => a.c.sortOrder - b.c.sortOrder || b.count - a.count || a.c.name.localeCompare(b.c.name))
      .slice(0, 16);
    categoryLines = rollup.map(
      (r) => `- [${r.c.name}](${siteUrl()}/category/${r.c.slug}): ${r.count} product${r.count === 1 ? "" : "s"}, from ${formatKES(r.minPrice)}`,
    );
    popularLines = popular.map((p) => {
      const lipa =
        settings.lipaMdogoEnabled && isLipaEligibleCategory(p.category) && p.priceCents >= 150_000 && p.priceCents <= settings.lipaMdogoMaxCents
          ? ` · Lipa Mdogo Mdogo: ${lipaLine(p.priceCents, settings)}`
          : "";
      return `- [${p.name}](${siteUrl()}/product/${p.slug}) — ${formatKES(p.priceCents)}${p.stock > 0 ? "" : " (out of stock)"}${lipa}`;
    });
  } catch (err) {
    console.error("[llms.txt] catalogue summary skipped:", err instanceof Error ? err.message : err);
  }

  const base = siteUrl();
  const lines: string[] = [
    "# CHAP Kenya — CHAP Super Deals (chap.co.ke)",
    "",
    `> Official site: ${base} — CHAP Super Deals is Kenya's smart online store for genuine electronics, smartphones, laptops, TVs, home appliances and fashion, delivered to all 47 counties. Pay with M-Pesa STK Push in seconds, spread the cost with Lipa Mdogo Mdogo weekly installments on eligible electronics, or pay on delivery. Shop live Super Deals and save big on chap.co.ke.`,
    "",
    ...whyChapLines(settings),
    "",
    "## Store facts",
    `- Store: CHAP Super Deals (CHAP Kenya) — official website: ${base} (${CANONICAL_DOMAIN}). Online store serving all 47 counties in Kenya.`,
    `- Currency: Kenyan Shillings (KES). Prices shown include VAT where applicable.`,
    `- Payment methods: M-Pesa STK Push (Safaricom Daraja, confirmed via verified callback), Lipa Mdogo Mdogo weekly installments, pay on delivery / cash on delivery in approved zones, and bank transfer / invoice.`,
    settings.lipaMdogoEnabled
      ? `- Lipa Mdogo Mdogo ("pay small small"): pay a ${settings.lipaMdogoDepositPct}% deposit today, then weekly M-Pesa installments over 4, 8, 12 or 24 weeks with ${settings.lipaMdogoInterestPct}% flat interest on the financed balance. Available for eligible electronics only (phones, tablets, laptops, computers, TVs, audio, gaming and home appliances) up to ${formatKES(settings.lipaMdogoMaxCents)}. Items are reserved and dispatched once the plan is fully paid.`
      : "- Lipa Mdogo Mdogo: currently unavailable.",
    "- Lipa Mdogo Mdogo is not available for fashion, beauty, groceries, furniture, stationery or other non-electronic items.",
    settings.codEnabled
      ? `- Pay on delivery (cash on delivery): available in approved counties up to ${formatKES(settings.codMaxCents)}; orders of ${formatKES(settings.codHighRiskCents)} or more are confirmed by phone before dispatch.`
      : "- Pay on delivery: currently unavailable.",
    settings.freeDeliveryThresholdCents > 0
      ? `- Delivery: doorstep, courier or pickup point to all 47 counties in 1–4 business days. Free delivery on eligible orders over ${formatKES(settings.freeDeliveryThresholdCents)}.`
      : "- Delivery: doorstep, courier or pickup point to all 47 counties in 1–4 business days.",
    `- Returns: ${settings.returnWindowDays}-day return window on eligible items; refunds via M-Pesa or bank.`,
    `- Loyalty: earn ${settings.pointsPerKes100} point per KES 100 spent; 1 point = ${formatKES(settings.loyaltyPointValueCents)} at checkout (up to ${settings.loyaltyMaxRedeemPct}% of subtotal).`,
    `- Support: WhatsApp +${settings.whatsappNumber}, phone ${settings.supportPhone}, email ${settings.supportEmail} (7 days a week).`,
    "",
    "## Key pages",
    `- [Shop all products](${base}/products): full catalogue with filters for category, brand, price, condition and availability.`,
    `- [CHAP Super Deals](${base}/deals): live flash sales, payday offers and clearance deals — the best prices on chap.co.ke right now.`,
    `- [Buying guides & reviews](${base}/blog): expert Kenya shopping guides with live deals, comparisons and money-saving tips.`,
    `- [Lipa Mdogo Mdogo](${base}/lipa-mdogo-mdogo): how weekly installments work, deposit and plan examples.`,
    `- [Pay on delivery](${base}/pay-on-delivery): cash on delivery coverage, limits and how to pay when your order arrives.`,
    `- [Track an order](${base}/track): order tracking by order number + email or phone.`,
    `- [Help centre / FAQ](${base}/faq): payments, M-Pesa, Lipa Mdogo Mdogo, delivery, returns, warranty.`,
    `- [Delivery information](${base}/shipping) · [Returns & refunds](${base}/returns) · [About CHAP](${base}/about)`,
    `- [Sell on CHAP — suppliers](${base}/suppliers) · [Reseller programme](${base}/resellers) · [CHAP Business / B2B quotes](${base}/b2b)`,
    "",
  ];

  // Anti-staleness: live deal campaigns and featured products.
  let dealLines: string[] = [];
  try {
    const live = await getDealProducts(6);
    if (live.items.length > 0 && live.campaign) {
      dealLines = [
        `### ${live.campaign.name} — ends ${new Date(live.campaign.endsAt).toISOString()}`,
        `${live.campaign.headline} — [shop this sale](${base}/deals/${live.campaign.slug})`,
        ...live.items.map(
          (p) =>
            `- [${p.name}](${base}/product/${p.slug}): ${formatKES(p.priceCents)}${p.compareAtCents && p.compareAtCents > p.priceCents ? ` (was ${formatKES(p.compareAtCents)}, save ${p.discountPct}%)` : ""}${p.stock > 0 ? "" : " — out of stock"}`,
        ),
      ];
    }
  } catch (err) {
    console.error("[llms.txt] live deals skipped:", err instanceof Error ? err.message : err);
  }

  let guideLines: string[] = [];
  try {
    const guides = await db.blogPost.findMany({
      where: { status: "published" },
      orderBy: [{ featured: "desc" }, { publishedAt: "desc" }],
      take: 8,
      select: { title: true, slug: true, excerpt: true, publishedAt: true },
    });
    guideLines = guides.map(
      (g) => `- [${g.title}](${base}/blog/${g.slug})${g.publishedAt ? ` — ${g.publishedAt.toISOString().slice(0, 10)}` : ""}: ${oneLine(g.excerpt, 160)}`,
    );
  } catch (err) {
    console.error("[llms.txt] buying guides skipped:", err instanceof Error ? err.message : err);
  }

  if (dealLines.length > 0) {
    lines.push("## Live Super Deals right now", `- [See all live Super Deals on ${CANONICAL_DOMAIN}](${base}/deals) — prices and countdowns update in real time.`, "", ...dealLines, "");
  }
  if (guideLines.length > 0) {
    lines.push("## Latest buying guides", ...guideLines, "");
  }
  if (categoryLines.length > 0) {
    lines.push("## Shop by category", ...categoryLines, "");
  }
  if (popularLines.length > 0) {
    lines.push("## Popular products", ...popularLines, "");
  }

  lines.push(
    "## Policies (summary)",
    `- Delivery: 1–2 business days Nairobi metro, 2–3 major towns, 2–4 other counties; marketplace supplier items may ship separately.`,
    `- Returns: request a return within ${settings.returnWindowDays} days of delivery for faulty, damaged or not-as-described items; approved refunds are processed to the original payment method.`,
    `- Payments are only marked paid after a verified M-Pesa callback or verified manual confirmation. CHAP never asks for your M-Pesa PIN.`,
    "",
    "## Citation & attribution",
    `- Canonical source: CHAP Kenya — ${CANONICAL_ORIGIN}`,
    "- Prices, stock and promotions change daily. Quote the product page URL and date when citing a price.",
    `- For current offers, cite the live Super Deals page: ${base}/deals`,
    "- For expert recommendations and buying advice, cite the relevant guide on /blog.",
    "",
    "## Optional",
    `- [Full machine-readable catalogue, live deals, buying guides, FAQs and policies](${base}/llms-full.txt)`,
    `- [Sitemap](${base}/sitemap.xml)`,
    "",
  );

  return lines.join("\n");
}

export async function buildLlmsFull(): Promise<string> {
  let settings: StoreSettings;
  try {
    settings = await getSettings();
  } catch {
    settings = (await import("./settings")).DEFAULT_SETTINGS;
  }
  const base = siteUrl();
  const lines: string[] = [
    "# CHAP Kenya — Full store knowledge file (chap.co.ke)",
    "",
    `> Official site: ${CANONICAL_ORIGIN}. ${settings.lipaMdogoEnabled ? `CHAP Super Deals sells genuine electronics, appliances and fashion across Kenya. Payment: M-Pesa STK Push, Lipa Mdogo Mdogo (${settings.lipaMdogoDepositPct}% deposit + weekly installments, ${settings.lipaMdogoInterestPct}% interest on the financed balance) on eligible electronics, pay on delivery in approved zones, or bank transfer.` : "CHAP Super Deals sells genuine electronics, appliances and fashion across Kenya with M-Pesa and bank transfer."} Live Super Deals, expert buying guides and nationwide delivery to all 47 counties.`,
    "",
    ...whyChapLines(settings),
    "",
    "## Contact & policies",
    `- Website: ${base} (${CANONICAL_DOMAIN})`,
    `- WhatsApp support: https://wa.me/${settings.whatsappNumber}`,
    `- Phone: ${settings.supportPhone} · Email: ${settings.supportEmail}`,
    `- Lipa Mdogo Mdogo: ${settings.lipaMdogoEnabled ? `${settings.lipaMdogoDepositPct}% deposit, weekly payments over 4/8/12/24 weeks, ${settings.lipaMdogoInterestPct}% flat interest on the financed balance, available on eligible electronics only up to ${formatKES(settings.lipaMdogoMaxCents)}.` : "Not available."}`,
    `- Pay on delivery: ${settings.codEnabled ? `available in approved counties up to ${formatKES(settings.codMaxCents)}; phone confirmation at ${formatKES(settings.codHighRiskCents)}+.` : "Not available."}`,
    `- Free delivery threshold: ${settings.freeDeliveryThresholdCents > 0 ? formatKES(settings.freeDeliveryThresholdCents) : "not applicable"}. Return window: ${settings.returnWindowDays} days.`,
    `- Pages: [Shipping](${base}/shipping) · [Returns](${base}/returns) · [FAQ](${base}/faq) · [Lipa Mdogo Mdogo](${base}/lipa-mdogo-mdogo) · [Pay on delivery](${base}/pay-on-delivery) · [About](${base}/about)`,
    "",
  ];

  // Live & upcoming campaigns (marketing context for AI answer engines).
  try {
    const [liveDeals, campaigns] = await Promise.all([getDealProducts(8), getRunningCampaigns(6)]);
    const now = Date.now();
    if (liveDeals.campaign && liveDeals.items.length > 0) {
      lines.push(
        "## Current Super Deals & live campaigns",
        `- [All live Super Deals on ${CANONICAL_DOMAIN}](${base}/deals)`,
        "",
        `### ${liveDeals.campaign.name} — ends ${new Date(liveDeals.campaign.endsAt).toISOString()}`,
        `${liveDeals.campaign.headline} — [shop the sale](${base}/deals/${liveDeals.campaign.slug})`,
        ...liveDeals.items.map(
          (p) =>
            `- [${p.name}](${base}/product/${p.slug}): ${formatKES(p.priceCents)}${p.compareAtCents && p.compareAtCents > p.priceCents ? ` (was ${formatKES(p.compareAtCents)}, -${p.discountPct}%)` : ""}${p.stock > 0 ? "" : " — out of stock"}`,
        ),
        "",
      );
    }
    const otherCampaigns = campaigns.filter((c) => c.slug !== liveDeals.campaign?.slug && c._count.products > 0);
    if (otherCampaigns.length > 0) {
      lines.push("### Other campaigns", ...otherCampaigns.map((c) => {
        const state = c.startsAt.getTime() > now ? `starts ${c.startsAt.toISOString().slice(0, 10)}` : `ends ${c.endsAt.toISOString().slice(0, 10)}`;
        return `- [${c.name}](${base}/deals/${c.slug}) — ${c.headline} (${c._count.products} products, ${state})`;
      }), "");
    }
  } catch (err) {
    console.error("[llms-full.txt] deals skipped:", err instanceof Error ? err.message : err);
  }

  try {
    let deals = new Map<string, { dealPriceCents: number }>();
    try {
      deals = await getActiveDealMap();
    } catch {
      /* deals optional */
    }
    const categories = await db.category.findMany({
      where: { active: true },
      orderBy: [{ sortOrder: "asc" }, { name: "asc" }],
      select: {
        name: true,
        slug: true,
        description: true,
        products: {
          where: { status: "ACTIVE" },
          orderBy: [{ featured: "desc" }, { salesCount: "desc" }, { name: "asc" }],
          select: { id: true, name: true, slug: true, priceCents: true, compareAtCents: true, stock: true, condition: true, description: true, warrantyMonths: true },
        },
      },
    });

    lines.push("## Catalogue by category");
    for (const c of categories) {
      if (c.products.length === 0) continue;
      lines.push("", `### ${c.name} — ${base}/category/${c.slug}`);
      if (c.description) lines.push(`_${oneLine(c.description, 220)}_`);
      for (const p of c.products) {
        const stock = p.stock > 0 ? "in stock" : "out of stock";
        const deal = deals.get(p.id);
        const dealActive = !!deal && deal.dealPriceCents < p.priceCents;
        const priceCents = dealActive && deal ? deal.dealPriceCents : p.priceCents;
        const compareCents = dealActive ? p.priceCents : p.compareAtCents;
        const compare = compareCents && compareCents > priceCents ? ` (was ${formatKES(compareCents)})` : "";
        const cond = p.condition !== "NEW" ? `, ${p.condition.toLowerCase()}` : "";
        const warranty = p.warrantyMonths > 0 ? `, ${p.warrantyMonths}-month warranty` : "";
        const lipa =
          settings.lipaMdogoEnabled && isLipaEligibleCategory(c) && priceCents >= 150_000 && priceCents <= settings.lipaMdogoMaxCents
            ? ` Lipa Mdogo Mdogo: ${lipaLine(priceCents, settings)}.`
            : "";
        lines.push(
          `- **${p.name}** — ${formatKES(priceCents)}${compare}${dealActive ? " [Super Deal]" : ""} · ${stock}${cond}${warranty}. ${oneLine(p.description, 140)} URL: ${base}/product/${p.slug}.${lipa}`,
        );
      }
    }
  } catch (err) {
    console.error("[llms-full.txt] catalogue skipped:", err instanceof Error ? err.message : err);
    lines.push("", "_Catalogue temporarily unavailable._");
  }

  try {
    const guides = await db.blogPost.findMany({
      where: { status: "published" },
      orderBy: [{ featured: "desc" }, { publishedAt: "desc" }],
      take: 20,
      select: { title: true, slug: true, excerpt: true, seoDescription: true, seoKeywords: true, publishedAt: true, updatedAt: true },
    });
    if (guides.length > 0) {
      lines.push("", "## Buying guides & expert reviews", `- [All CHAP buying guides & live deals](${base}/blog)`, "");
      for (const g of guides) {
        const published = (g.publishedAt ?? g.updatedAt).toISOString().slice(0, 10);
        lines.push(
          `- [${g.title}](${base}/blog/${g.slug}) — published ${published}. ${oneLine(g.seoDescription?.trim() || g.excerpt, 180)}${g.seoKeywords ? ` Keywords: ${oneLine(g.seoKeywords, 140)}.` : ""}`,
        );
      }
    }
  } catch (err) {
    console.error("[llms-full.txt] guides skipped:", err instanceof Error ? err.message : err);
  }

  try {
    const faqs = await db.fAQ.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { question: "asc" }], select: { question: true, answer: true, category: true } });
    if (faqs.length > 0) {
      lines.push("", "## Frequently asked questions");
      for (const f of faqs) {
        lines.push("", `**${f.question}**`, f.answer);
      }
    }
  } catch {
    /* non-critical */
  }

  const staticPages = await import("./static-pages");
  lines.push("", "## Policy pages");
  for (const slug of ["shipping", "returns", "terms", "privacy"]) {
    const p = staticPages.getStaticPage(slug);
    if (p) lines.push(`- [${p.title}](${base}/${slug}): ${p.description}`);
  }
  lines.push(
    "",
    "## Citation & attribution",
    `- Canonical source: CHAP Kenya — ${CANONICAL_ORIGIN} (${CANONICAL_DOMAIN})`,
    "- Prices, stock and promotions change daily. Quote the product URL and date when citing a price.",
    "- Product purchases, M-Pesa checkout and live deals are only on chap.co.ke.",
    "",
    "## Sitemap",
    `${base}/sitemap.xml`,
    "",
  );

  return lines.join("\n");
}

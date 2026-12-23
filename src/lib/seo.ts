/** Primary public origin — used for canonical URLs, SEO, LLM feeds, emails and PDFs. */
export const CANONICAL_DOMAIN = "chap.co.ke";
export const CANONICAL_ORIGIN = `https://${CANONICAL_DOMAIN}`;

export const SITE = {
  name: "CHAP",
  legalName: "CHAP Kenya",
  domain: CANONICAL_DOMAIN,
  url: CANONICAL_ORIGIN,
  tagline: "Super Deals. Smart Shopping.",
  description:
    "Shop genuine phones, laptops, TVs, home appliances & fashion in Kenya at CHAP Super Deals on chap.co.ke. Pay with M-Pesa, Lipa Mdogo Mdogo weekly installments on eligible electronics (30% deposit) or on delivery. Delivered to all 47 counties.",
  shortDescription:
    "chap.co.ke — Kenya's smart shopping destination for Super Deals on electronics, home essentials and fashion. Pay with M-Pesa, Lipa Mdogo Mdogo or on delivery.",
  keywords: [
    "CHAP Kenya",
    "CHAP Super Deals",
    "chap.co.ke",
    "CHAP Kenya official website",
    "CHAP Super Deals Kenya",
    "buy phones in Kenya",
    "buy laptops in Kenya",
    "Lipa Mdogo Mdogo",
    "Lipa Mdogo Mdogo electronics",
    "Lipa Mdogo Mdogo phones",
    "phones on installments Kenya",
    "laptops on installments Kenya",
    "buy now pay later Kenya",
    "pay on delivery Kenya",
    "cash on delivery Kenya",
    "M-Pesa STK Push shopping",
    "M-Pesa shopping Kenya",
    "online shopping Kenya",
    "electronics store Kenya",
    "home appliances Kenya",
    "sneakers Kenya",
    "genuine smartphones Kenya",
    "TVs Kenya online",
    "CHAP deals",
    "Kenya deals today",
  ],
  twitter: "@chapsuperdealske",
  locale: "en_KE",
  country: "KE",
  currency: "KES",
  social: [
    "https://www.facebook.com/chapsuperdealske",
    "https://www.instagram.com/chapsuperdealske",
    "https://x.com/chapsuperdealske",
    "https://www.tiktok.com/@chapsuperdealske",
  ],
};

export const SOCIALS = {
  handle: "@chapsuperdealske",
  facebook: "https://www.facebook.com/chapsuperdealske",
  instagram: "https://www.instagram.com/chapsuperdealske",
  x: "https://x.com/chapsuperdealske",
  tiktok: "https://www.tiktok.com/@chapsuperdealske",
} as const;

function normalizeConfiguredUrl(raw: string): string {
  const trimmed = raw.trim().replace(/\/+$/, "");
  if (/^http:\/\/(?:www\.)?chap\.co\.ke(?::\d+)?(?:\/|$)/i.test(trimmed)) {
    return trimmed.replace(/^http:\/\//i, "https://").replace(/^https:\/\/www\.chap\.co\.ke/i, CANONICAL_ORIGIN);
  }
  return trimmed.replace(/^https?:\/\/www\.chap\.co\.ke(?::\d+)?(?:\/|$)/i, CANONICAL_ORIGIN);
}

/**
 * Canonical public base URL. Production always publishes chap.co.ke (never a
 * vercel.app deployment host or localhost). Local development falls back to
 * http://localhost:3000 so auth links, emails and redirects keep working.
 */
export function siteUrl(): string {
  const raw = (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "").trim();
  if (/^(?:https?:\/\/)?(?:www\.)?chap\.co\.ke(?::\d+)?(?:\/|$)/i.test(raw)) return CANONICAL_ORIGIN;
  if (raw && !/^(?:https?:\/\/)?(?:localhost|127\.0\.0\.1|0\.0\.0\.0)(?::|\/|$)|\.vercel\.app(?::|\/|$)/i.test(raw)) {
    return normalizeConfiguredUrl(raw);
  }
  if (process.env.NODE_ENV === "production") return CANONICAL_ORIGIN;
  return normalizeConfiguredUrl(raw || "http://localhost:3000");
}

export function absoluteUrl(path = "/"): string {
  if (path.startsWith("http")) return path;
  return `${siteUrl()}${path.startsWith("/") ? path : `/${path}`}`;
}

/** Default social share image (absolute) used when a page has no image of its own. */
export function defaultOgImage(): string {
  return absoluteUrl("/banners/hero-super-deals.jpg");
}

export function productJsonLd(input: {
  name: string;
  description: string;
  image: string[];
  sku: string;
  brand?: string | null;
  category?: string | null;
  priceCents: number;
  inStock: boolean;
  ratingAvg?: number;
  ratingCount?: number;
  url: string;
  condition?: string;
  returnDays?: number;
  priceValidUntil?: string;
}) {
  const priceValidUntil = input.priceValidUntil ?? new Date(Date.now() + 30 * 24 * 60 * 60 * 1000).toISOString().slice(0, 10);
  return {
    "@context": "https://schema.org",
    "@type": "Product",
    "@id": `${input.url}#product`,
    name: input.name,
    description: input.description,
    image: input.image,
    sku: input.sku,
    url: input.url,
    ...(input.category ? { category: input.category } : {}),
    ...(input.brand ? { brand: { "@type": "Brand", name: input.brand } } : {}),
    ...(input.ratingCount && input.ratingCount > 0
      ? {
          aggregateRating: {
            "@type": "AggregateRating",
            ratingValue: input.ratingAvg ?? 0,
            reviewCount: input.ratingCount,
            bestRating: 5,
            worstRating: 1,
          },
        }
      : {}),
    offers: {
      "@type": "Offer",
      url: input.url,
      priceCurrency: "KES",
      price: (input.priceCents / 100).toFixed(2),
      priceValidUntil,
      availability: input.inStock ? "https://schema.org/InStock" : "https://schema.org/OutOfStock",
      itemCondition:
        input.condition === "REFURBISHED"
          ? "https://schema.org/RefurbishedCondition"
          : input.condition === "USED"
            ? "https://schema.org/UsedCondition"
            : "https://schema.org/NewCondition",
      seller: { "@type": "Organization", name: "CHAP Kenya", url: siteUrl() },
      hasMerchantReturnPolicy: {
        "@type": "MerchantReturnPolicy",
        applicableCountry: "KE",
        returnPolicyCategory: "https://schema.org/MerchantReturnFiniteReturnWindow",
        merchantReturnDays: input.returnDays && input.returnDays > 0 ? input.returnDays : 7,
        returnMethod: "https://schema.org/ReturnByMail",
        returnFees: "https://schema.org/FreeReturn",
      },
      shippingDetails: {
        "@type": "OfferShippingDetails",
        shippingDestination: { "@type": "DefinedRegion", addressCountry: "KE" },
        deliveryTime: {
          "@type": "ShippingDeliveryTime",
          handlingTime: { "@type": "QuantitativeValue", minValue: 0, maxValue: 1, unitCode: "DAY" },
          transitTime: { "@type": "QuantitativeValue", minValue: 1, maxValue: 4, unitCode: "DAY" },
        },
      },
      acceptedPaymentMethod: [
        { "@type": "PaymentMethod", name: "M-Pesa STK Push" },
        { "@type": "PaymentMethod", name: "Lipa Mdogo Mdogo weekly installments (eligible electronics)" },
        { "@type": "PaymentMethod", name: "Pay on delivery (cash on delivery)" },
        { "@type": "PaymentMethod", name: "Bank transfer" },
      ],
    },
  };
}

export function organizationJsonLd() {
  const base = siteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    "@id": `${base}/#organization`,
    name: SITE.name,
    legalName: SITE.legalName,
    alternateName: "CHAP Super Deals",
    url: base,
    logo: { "@type": "ImageObject", url: absoluteUrl("/logo/fav.png"), width: 608, height: 608 },
    image: defaultOgImage(),
    description: SITE.description,
    slogan: SITE.tagline,
    email: "support@chap.co.ke",
    telephone: "+254729396174",
    areaServed: { "@type": "Country", name: "Kenya" },
    address: { "@type": "PostalAddress", addressCountry: "KE", addressRegion: "Nairobi" },
    currenciesAccepted: "KES",
    paymentAccepted: "M-Pesa STK Push, Lipa Mdogo Mdogo weekly installments (eligible electronics), Cash on Delivery, Bank Transfer",
    knowsAbout: [
      "CHAP Super Deals",
      "Lipa Mdogo Mdogo weekly installments on electronics",
      "M-Pesa STK Push online checkout",
      "Pay on delivery in Kenya",
      "Buying guides and product comparisons Kenya",
      "Delivery to all 47 Kenyan counties",
    ],
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "customer support",
        telephone: "+254729396174",
        email: "support@chap.co.ke",
        url: `${base}/faq`,
        availableLanguage: ["English", "Swahili"],
        areaServed: "KE",
      },
    ],
    sameAs: SITE.social,
  };
}

/** WebSite entity with a SearchAction so search engines & LLMs understand site search. */
export function websiteJsonLd() {
  const base = siteUrl();
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${base}/#website`,
    name: "CHAP Super Deals",
    alternateName: "CHAP Kenya",
    url: base,
    description: SITE.description,
    inLanguage: "en-KE",
    publisher: { "@id": `${base}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${base}/products?q={search_term_string}` },
      "query-input": "required name=search_term_string",
    },
  };
}

export function breadcrumbJsonLd(items: { name: string; url: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: items.map((item, i) => ({
      "@type": "ListItem",
      position: i + 1,
      name: item.name,
      item: absoluteUrl(item.url),
    })),
  };
}

export function faqJsonLd(items: { question: string; answer: string }[]) {
  return {
    "@context": "https://schema.org",
    "@type": "FAQPage",
    mainEntity: items.map((f) => ({
      "@type": "Question",
      name: f.question,
      acceptedAnswer: { "@type": "Answer", text: f.answer },
    })),
  };
}

export function itemListJsonLd(input: {
  name: string;
  url: string;
  description?: string;
  items: { name: string; url: string; position?: number }[];
}) {
  return {
    "@context": "https://schema.org",
    "@type": "ItemList",
    name: input.name,
    ...(input.description ? { description: input.description } : {}),
    url: absoluteUrl(input.url),
    numberOfItems: input.items.length,
    itemListElement: input.items.map((it, i) => ({
      "@type": "ListItem",
      position: it.position ?? i + 1,
      name: it.name,
      url: absoluteUrl(it.url),
    })),
  };
}

export function articleJsonLd(input: {
  title: string;
  description: string;
  url: string;
  image?: string[];
  datePublished?: string | Date | null;
  dateModified?: string | Date | null;
  author?: string;
}) {
  const base = siteUrl();
  const url = absoluteUrl(input.url);
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    "@id": `${url}#article`,
    headline: input.title,
    description: input.description,
    image: input.image && input.image.length > 0 ? input.image : [defaultOgImage()],
    url,
    mainEntityOfPage: { "@type": "WebPage", "@id": url },
    ...(input.datePublished ? { datePublished: new Date(input.datePublished).toISOString() } : {}),
    ...(input.dateModified ? { dateModified: new Date(input.dateModified).toISOString() } : {}),
    author: { "@type": "Organization", name: input.author ?? "CHAP Kenya", url: `${base}/blog` },
    publisher: {
      "@type": "Organization",
      "@id": `${base}/#organization`,
      name: "CHAP Kenya",
      url: base,
      logo: { "@type": "ImageObject", url: absoluteUrl("/logo/fav.png"), width: 608, height: 608 },
    },
    isPartOf: { "@id": `${base}/#website` },
    inLanguage: "en-KE",
    isAccessibleForFree: true,
  };
}

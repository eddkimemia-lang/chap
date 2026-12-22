export const SITE = {
  name: "CHAP",
  legalName: "CHAP Kenya",
  tagline: "Super Deals. Smart Shopping.",
  description:
    "Shop genuine phones, laptops, TVs, home appliances & fashion in Kenya at CHAP Super Deals. Pay with M-Pesa, Lipa Mdogo Mdogo weekly installments on eligible electronics (30% deposit) or on delivery. Delivered to all 47 counties.",
  shortDescription:
    "Kenya's smart shopping destination for Super Deals on electronics, home essentials and fashion — pay with M-Pesa, Lipa Mdogo Mdogo or on delivery.",
  keywords: [
    "CHAP Kenya",
    "CHAP Super Deals",
    "chap.co.ke",
    "buy phones in Kenya",
    "buy laptops in Kenya",
    "Lipa Mdogo Mdogo",
    "Lipa Mdogo Mdogo phones",
    "phones on installments Kenya",
    "laptops on installments Kenya",
    "buy now pay later Kenya",
    "pay on delivery Kenya",
    "cash on delivery Kenya",
    "M-Pesa shopping Kenya",
    "online shopping Kenya",
    "electronics store Kenya",
    "home appliances Kenya",
    "sneakers Kenya",
    "genuine smartphones Kenya",
    "TVs Kenya online",
    "CHAP deals",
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

export function siteUrl(): string {
  return (process.env.NEXT_PUBLIC_APP_URL || process.env.APP_URL || "http://localhost:3000").replace(/\/$/, "");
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
  return {
    "@context": "https://schema.org",
    "@type": "OnlineStore",
    "@id": `${siteUrl()}/#organization`,
    name: SITE.name,
    legalName: SITE.legalName,
    alternateName: "CHAP Super Deals",
    url: siteUrl(),
    logo: absoluteUrl("/logo/fav.png"),
    image: defaultOgImage(),
    description: SITE.description,
    slogan: SITE.tagline,
    areaServed: { "@type": "Country", name: "Kenya" },
    address: { "@type": "PostalAddress", addressCountry: "KE", addressRegion: "Nairobi" },
    currenciesAccepted: "KES",
    paymentAccepted: "M-Pesa, Lipa Mdogo Mdogo installments (eligible electronics), Cash on Delivery, Bank Transfer",
    contactPoint: [
      {
        "@type": "ContactPoint",
        contactType: "customer support",
        telephone: "+254729396174",
        email: "support@chap.co.ke",
        availableLanguage: ["en", "sw"],
        areaServed: "KE",
      },
    ],
    sameAs: SITE.social,
  };
}

/** WebSite entity with a SearchAction so search engines & LLMs understand site search. */
export function websiteJsonLd() {
  return {
    "@context": "https://schema.org",
    "@type": "WebSite",
    "@id": `${siteUrl()}/#website`,
    name: "CHAP Super Deals",
    alternateName: "CHAP Kenya",
    url: siteUrl(),
    description: SITE.description,
    inLanguage: "en-KE",
    publisher: { "@id": `${siteUrl()}/#organization` },
    potentialAction: {
      "@type": "SearchAction",
      target: { "@type": "EntryPoint", urlTemplate: `${siteUrl()}/products?q={search_term_string}` },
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
  return {
    "@context": "https://schema.org",
    "@type": "Article",
    headline: input.title,
    description: input.description,
    image: input.image && input.image.length > 0 ? input.image : [defaultOgImage()],
    mainEntityOfPage: input.url,
    ...(input.datePublished ? { datePublished: new Date(input.datePublished).toISOString() } : {}),
    ...(input.dateModified ? { dateModified: new Date(input.dateModified).toISOString() } : {}),
    author: { "@type": "Organization", name: input.author ?? "CHAP Kenya", url: siteUrl() },
    publisher: { "@type": "Organization", name: "CHAP Kenya", logo: { "@type": "ImageObject", url: absoluteUrl("/logo/fav.png") } },
  };
}

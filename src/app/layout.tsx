import type { Metadata, Viewport } from "next";
import "./globals.css";
import { SITE, defaultOgImage, organizationJsonLd, siteUrl, websiteJsonLd } from "@/lib/seo";
import { ServiceWorkerRegister } from "@/components/ServiceWorkerRegister";

// Every route reads live pricing / stock / session data from PostgreSQL.
export const dynamic = "force-dynamic";

export const metadata: Metadata = {
  metadataBase: new URL(siteUrl()),
  title: {
    default: "CHAP Kenya — Super Deals, M-Pesa, Lipa Mdogo Mdogo & Pay on Delivery | chap.co.ke",
    template: "%s | CHAP Kenya",
  },
  description: SITE.description,
  applicationName: "CHAP Super Deals",
  keywords: SITE.keywords,
  authors: [{ name: "CHAP Kenya", url: siteUrl() }],
  creator: "CHAP Kenya",
  publisher: "CHAP Kenya",
  category: "shopping",
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [{ url: "/logo/fav.png", type: "image/png", sizes: "608x608" }],
    shortcut: [{ url: "/logo/fav.png", type: "image/png" }],
    apple: [{ url: "/logo/fav.png", sizes: "608x608", type: "image/png" }],
  },
  openGraph: {
    type: "website",
    locale: SITE.locale,
    title: "CHAP Kenya — Super Deals, M-Pesa, Lipa Mdogo Mdogo & Pay on Delivery | chap.co.ke",
    description: SITE.description,
    siteName: "CHAP Super Deals",
    images: [{ url: "/banners/hero-super-deals.jpg", width: 1200, height: 630, alt: "CHAP Super Deals — shop Kenya, pay with M-Pesa, Lipa Mdogo Mdogo or on delivery" }],
  },
  twitter: {
    card: "summary_large_image",
    site: SITE.twitter,
    creator: SITE.twitter,
    title: "CHAP Kenya — Super Deals, M-Pesa, Lipa Mdogo Mdogo & Pay on Delivery | chap.co.ke",
    description: SITE.description,
    images: [defaultOgImage()],
  },
  alternates: {
    types: {
      "text/plain": [
        { url: "/llms.txt", title: "CHAP llms.txt — store summary for AI assistants" },
        { url: "/llms-full.txt", title: "CHAP llms-full.txt — full catalogue, deals and guides" },
      ],
    },
  },
  other: {
    "llms-txt": `${siteUrl()}/llms.txt`,
    "llms-full": `${siteUrl()}/llms-full.txt`,
  },
  robots: {
    index: true,
    follow: true,
    googleBot: {
      index: true,
      follow: true,
      "max-image-preview": "large",
      "max-snippet": -1,
      "max-video-preview": -1,
    },
  },
  appleWebApp: { capable: true, title: "CHAP", statusBarStyle: "default" },
  formatDetection: { telephone: false, email: false, address: false },
};

export const viewport: Viewport = {
  themeColor: "#0044D0",
  width: "device-width",
  initialScale: 1,
  maximumScale: 5,
};

export default function RootLayout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en-KE">
      <head>
        {/* Preload the self-hosted Inter subset immediately on every device. */}
        <link rel="preload" href="/fonts/InterVariable-latin.woff2" as="font" type="font/woff2" crossOrigin="anonymous" />
      </head>
      <body className="min-h-screen bg-white font-sans text-ink-900">
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(organizationJsonLd()) }} />
        <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(websiteJsonLd()) }} />
        {children}
        <ServiceWorkerRegister />
      </body>
    </html>
  );
}

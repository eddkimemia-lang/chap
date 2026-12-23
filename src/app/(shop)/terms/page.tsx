import type { Metadata } from "next";
import { ContentPageShell } from "@/components/shop/ContentPageShell";

const description = "Terms and conditions for shopping, reselling and supplying on CHAP Kenya (chap.co.ke) — payments, M-Pesa, Lipa Mdogo Mdogo, delivery, returns and more.";

export const metadata: Metadata = {
  title: "Terms of Service",
  description,
  keywords: ["CHAP terms of service", "chap.co.ke terms", "Kenya online shopping terms", "Lipa Mdogo Mdogo terms"],
  alternates: { canonical: "/terms" },
  openGraph: {
    type: "website",
    locale: "en_KE",
    siteName: "CHAP Super Deals",
    title: "CHAP Terms of Service",
    description,
    url: "/terms",
    images: [{ url: "/banners/page-content.jpg", alt: "CHAP terms of service" }],
  },
  twitter: { card: "summary_large_image", title: "CHAP Terms of Service", description, images: ["/banners/page-content.jpg"] },
};

export default function TermsPage() {
  return <ContentPageShell slug="terms" />;
}

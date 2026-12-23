import type { Metadata } from "next";
import { ContentPageShell } from "@/components/shop/ContentPageShell";

const description =
  "CHAP delivery options, timelines and fees for all 47 Kenyan counties on chap.co.ke — doorstep delivery, courier pickup stations and CHAP pickup points, with M-Pesa or pay on delivery.";

export const metadata: Metadata = {
  title: "Delivery Information — Countrywide Delivery in Kenya",
  description,
  keywords: ["CHAP delivery Kenya", "delivery to 47 counties", "Nairobi delivery", "Mombasa delivery", "pay on delivery Kenya", "chap.co.ke delivery"],
  alternates: { canonical: "/shipping" },
  openGraph: {
    type: "website",
    locale: "en_KE",
    siteName: "CHAP Super Deals",
    title: "CHAP Delivery Information — All 47 Counties in Kenya",
    description,
    url: "/shipping",
    images: [{ url: "/banners/page-content.jpg", alt: "CHAP delivery information" }],
  },
  twitter: { card: "summary_large_image", title: "CHAP Delivery Information — Kenya", description, images: ["/banners/page-content.jpg"] },
};

export default function ShippingPage() {
  return <ContentPageShell slug="shipping" />;
}

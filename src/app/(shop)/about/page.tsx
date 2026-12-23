import type { Metadata } from "next";
import { ContentPageShell } from "@/components/shop/ContentPageShell";

const description =
  "CHAP is Kenya's smart shopping destination on chap.co.ke — Super Deals on genuine electronics, home essentials and fashion, with M-Pesa, Lipa Mdogo Mdogo and delivery to all 47 counties.";

export const metadata: Metadata = {
  title: "About CHAP — Kenya's Smart Shopping Destination",
  description,
  keywords: ["About CHAP", "CHAP Kenya", "chap.co.ke", "CHAP Super Deals", "Kenya online shopping", "Lipa Mdogo Mdogo", "M-Pesa"],
  alternates: { canonical: "/about" },
  openGraph: {
    type: "website",
    locale: "en_KE",
    siteName: "CHAP Super Deals",
    title: "About CHAP Kenya — Super Deals. Smart Shopping.",
    description,
    url: "/about",
    images: [{ url: "/banners/page-content.jpg", alt: "About CHAP Kenya" }],
  },
  twitter: { card: "summary_large_image", title: "About CHAP Kenya", description, images: ["/banners/page-content.jpg"] },
};

export default function AboutPage() {
  return <ContentPageShell slug="about" />;
}

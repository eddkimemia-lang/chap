import type { Metadata } from "next";
import { ContentPageShell } from "@/components/shop/ContentPageShell";

const description = "How CHAP on chap.co.ke collects, uses, shares and protects your personal data under Kenya's Data Protection Act, 2019.";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description,
  keywords: ["CHAP privacy policy", "data protection Kenya", "chap.co.ke privacy", "customer data Kenya"],
  alternates: { canonical: "/privacy" },
  openGraph: {
    type: "website",
    locale: "en_KE",
    siteName: "CHAP Super Deals",
    title: "CHAP Privacy Policy",
    description,
    url: "/privacy",
    images: [{ url: "/banners/page-content.jpg", alt: "CHAP privacy policy" }],
  },
  twitter: { card: "summary_large_image", title: "CHAP Privacy Policy", description, images: ["/banners/page-content.jpg"] },
};

export default function PrivacyPage() {
  return <ContentPageShell slug="privacy" />;
}

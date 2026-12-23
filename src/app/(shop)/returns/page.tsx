import type { Metadata } from "next";
import { ContentPageShell } from "@/components/shop/ContentPageShell";

const description =
  "How to return an item to CHAP on chap.co.ke, what's eligible for a return within the return window, and how M-Pesa and other refunds are processed.";

export const metadata: Metadata = {
  title: "Returns & Refunds Policy",
  description,
  keywords: ["CHAP returns", "CHAP refunds Kenya", "return policy Kenya", "M-Pesa refund", "7 day returns Kenya"],
  alternates: { canonical: "/returns" },
  openGraph: {
    type: "website",
    locale: "en_KE",
    siteName: "CHAP Super Deals",
    title: "CHAP Returns & Refunds Policy",
    description,
    url: "/returns",
    images: [{ url: "/banners/page-content.jpg", alt: "CHAP returns and refunds" }],
  },
  twitter: { card: "summary_large_image", title: "CHAP Returns & Refunds", description, images: ["/banners/page-content.jpg"] },
};

export default function ReturnsPage() {
  return <ContentPageShell slug="returns" />;
}

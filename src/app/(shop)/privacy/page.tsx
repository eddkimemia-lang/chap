import type { Metadata } from "next";
import { ContentPageShell } from "@/components/shop/ContentPageShell";

export const metadata: Metadata = {
  title: "Privacy Policy",
  description: "How CHAP collects, uses, shares and protects your personal data under Kenya's Data Protection Act, 2019.",
  alternates: { canonical: "/privacy" },
};

export default function PrivacyPage() {
  return <ContentPageShell slug="privacy" />;
}

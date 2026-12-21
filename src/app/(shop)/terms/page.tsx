import type { Metadata } from "next";
import { ContentPageShell } from "@/components/shop/ContentPageShell";

export const metadata: Metadata = {
  title: "Terms of Service",
  description: "Terms and conditions for shopping, reselling and supplying on CHAP Kenya.",
  alternates: { canonical: "/terms" },
};

export default function TermsPage() {
  return <ContentPageShell slug="terms" />;
}

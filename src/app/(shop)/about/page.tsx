import type { Metadata } from "next";
import { ContentPageShell } from "@/components/shop/ContentPageShell";

export const metadata: Metadata = {
  title: "About CHAP",
  description: "CHAP is Kenya's smart shopping destination — Super Deals on genuine products with delivery to all 47 counties.",
  alternates: { canonical: "/about" },
};

export default function AboutPage() {
  return <ContentPageShell slug="about" />;
}

import type { Metadata } from "next";
import { ContentPageShell } from "@/components/shop/ContentPageShell";

export const metadata: Metadata = {
  title: "Returns & Refunds Policy",
  description: "How to return an item to CHAP, what's eligible for a return, and how M-Pesa and other refunds are processed.",
  alternates: { canonical: "/returns" },
};

export default function ReturnsPage() {
  return <ContentPageShell slug="returns" />;
}

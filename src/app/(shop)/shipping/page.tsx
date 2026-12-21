import type { Metadata } from "next";
import { ContentPageShell } from "@/components/shop/ContentPageShell";

export const metadata: Metadata = {
  title: "Delivery Information — Countrywide Delivery in Kenya",
  description: "CHAP delivery options, timelines and fees for all 47 Kenyan counties. Doorstep delivery, courier pickup stations and CHAP pickup points.",
  alternates: { canonical: "/shipping" },
};

export default function ShippingPage() {
  return <ContentPageShell slug="shipping" />;
}

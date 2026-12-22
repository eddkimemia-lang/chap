import { getSettings } from "@/lib/settings";
import { whatsappUrl } from "@/lib/whatsapp";
import { FloatingWhatsAppButton } from "./FloatingWhatsAppButton";

/** Floating "Order on WhatsApp" shortcut shown across storefront pages. */
export async function FloatingWhatsApp() {
  const settings = await getSettings();
  const href = whatsappUrl(
    settings.whatsappNumber,
    "Hi CHAP! I'd like to place an order. Please help me with availability, price and delivery.",
  );
  return <FloatingWhatsAppButton href={href} />;
}

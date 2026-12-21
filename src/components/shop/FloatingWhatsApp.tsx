import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { getSettings } from "@/lib/settings";
import { whatsappUrl } from "@/lib/whatsapp";

/** Floating "Order on WhatsApp" shortcut shown across storefront pages. */
export async function FloatingWhatsApp() {
  const settings = await getSettings();
  const href = whatsappUrl(
    settings.whatsappNumber,
    "Hi CHAP! I'd like to place an order. Please help me with availability, price and delivery.",
  );

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Order on WhatsApp"
      title="Order on WhatsApp"
      className="no-print fixed bottom-20 right-4 z-40 inline-flex h-12 items-center gap-2 rounded-full bg-[#25D366] px-3.5 text-white shadow-pop ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:bg-[#1EBE5D] sm:bottom-6 sm:right-6 sm:px-5"
    >
      <WhatsAppIcon className="h-6 w-6 shrink-0" />
      <span className="hidden text-sm font-extrabold sm:inline">Order on WhatsApp</span>
    </a>
  );
}

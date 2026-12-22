"use client";

import { usePathname } from "next/navigation";
import { WhatsAppIcon } from "@/components/icons/WhatsAppIcon";
import { cn } from "@/lib/utils";

/** Floating WhatsApp shortcut; lifts above the product buy bar on product pages. */
export function FloatingWhatsAppButton({ href }: { href: string }) {
  const pathname = usePathname() || "/";
  const onProductPage = pathname.startsWith("/product/");

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Order on WhatsApp"
      title="Order on WhatsApp"
      className={cn(
        "no-print fixed right-4 z-30 inline-flex h-12 items-center gap-2 rounded-full bg-[#25D366] px-3.5 text-white shadow-pop ring-1 ring-black/5 transition hover:-translate-y-0.5 hover:bg-[#1EBE5D] sm:right-6 sm:px-5 lg:bottom-6",
        onProductPage
          ? "bottom-[calc(var(--chap-bottom-nav-h)+env(safe-area-inset-bottom)+84px)]"
          : "bottom-[calc(var(--chap-bottom-nav-h)+env(safe-area-inset-bottom)+14px)]",
      )}
    >
      <WhatsAppIcon className="h-6 w-6 shrink-0" />
      <span className="hidden text-sm font-extrabold sm:inline">Order on WhatsApp</span>
    </a>
  );
}

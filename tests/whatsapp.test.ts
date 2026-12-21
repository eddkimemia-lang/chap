import { describe, expect, it } from "vitest";
import { formatWhatsAppNumber, normalizeWhatsAppNumber, whatsappUrl } from "@/lib/whatsapp";

describe("WhatsApp helpers", () => {
  it("normalises Kenyan local and international numbers", () => {
    expect(normalizeWhatsAppNumber("0729396174")).toBe("254729396174");
    expect(normalizeWhatsAppNumber("+254 729 396 174")).toBe("254729396174");
    expect(normalizeWhatsAppNumber("254729396174")).toBe("254729396174");
    expect(normalizeWhatsAppNumber("0729-396-174")).toBe("254729396174");
  });

  it("builds click-to-chat links with encoded messages", () => {
    expect(whatsappUrl("0729396174")).toBe("https://wa.me/254729396174");
    const href = whatsappUrl("254729396174", "Hi CHAP! I'd like to order:\n• Phone — KES 10,000");
    expect(href.startsWith("https://wa.me/254729396174?text=")).toBe(true);
    expect(decodeURIComponent(href.split("?text=")[1])).toBe("Hi CHAP! I'd like to order:\n• Phone — KES 10,000");
  });

  it("formats numbers for display", () => {
    expect(formatWhatsAppNumber("254729396174")).toBe("+254 729 396 174");
    expect(formatWhatsAppNumber("0729396174")).toBe("+254 729 396 174");
  });
});

import { describe, expect, it } from "vitest";
import { formatWhatsAppNumber, normalizeWhatsAppNumber, whatsappUrl } from "@/lib/whatsapp";

describe("WhatsApp helpers", () => {
  it("normalises Kenyan local and international numbers", () => {
    expect(normalizeWhatsAppNumber("0707485955")).toBe("254707485955");
    expect(normalizeWhatsAppNumber("+254 707 485 955")).toBe("254707485955");
    expect(normalizeWhatsAppNumber("254707485955")).toBe("254707485955");
    expect(normalizeWhatsAppNumber("0707-485-955")).toBe("254707485955");
  });

  it("builds click-to-chat links with encoded messages", () => {
    expect(whatsappUrl("0707485955")).toBe("https://wa.me/254707485955");
    const href = whatsappUrl("254707485955", "Hi CHAP! I'd like to order:\n• Phone — KES 10,000");
    expect(href.startsWith("https://wa.me/254707485955?text=")).toBe(true);
    expect(decodeURIComponent(href.split("?text=")[1])).toBe("Hi CHAP! I'd like to order:\n• Phone — KES 10,000");
  });

  it("formats numbers for display", () => {
    expect(formatWhatsAppNumber("254707485955")).toBe("+254 707 485 955");
    expect(formatWhatsAppNumber("0707485955")).toBe("+254 707 485 955");
  });
});

/**
 * Helpers for building wa.me links. Safe to import from both server and client components.
 */

/** Convert 07XXXXXXXX / 01XXXXXXXX / +2547XXXXXXXX / 2547XXXXXXXX → 2547XXXXXXXX. */
export function normalizeWhatsAppNumber(input: string): string {
  const digits = (input ?? "").replace(/\D/g, "");
  if (/^0[17]\d{8}$/.test(digits)) return `254${digits.slice(1)}`;
  if (/^254[17]\d{8}$/.test(digits)) return digits;
  if (/^[17]\d{8}$/.test(digits)) return `254${digits}`;
  return digits;
}

/** Build a WhatsApp click-to-chat URL with an optional prefilled message. */
export function whatsappUrl(number: string, message?: string): string {
  const base = `https://wa.me/${normalizeWhatsAppNumber(number)}`;
  return message ? `${base}?text=${encodeURIComponent(message)}` : base;
}

/** Format a WhatsApp number for display, e.g. 254729396174 → +254 729 396 174. */
export function formatWhatsAppNumber(input: string): string {
  const n = normalizeWhatsAppNumber(input);
  if (n.length === 12 && n.startsWith("254")) return `+254 ${n.slice(3, 6)} ${n.slice(6, 9)} ${n.slice(9)}`;
  return n ? `+${n}` : "";
}

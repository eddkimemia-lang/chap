/**
 * Money helpers. All monetary values in CHAP are stored as integer cents
 * (KES × 100) to eliminate floating point rounding errors.
 */

export const CURRENCY = "KES";

/** Convert a KES amount (e.g. 12999 or 12999.5) to integer cents. */
export function kesToCents(kes: number): number {
  return Math.round(kes * 100);
}

/** Convert integer cents to a KES number. */
export function centsToKes(cents: number): number {
  return cents / 100;
}

/** Round to the nearest whole shilling (M-Pesa only accepts whole shillings). */
export function roundToShilling(cents: number): number {
  return Math.round(cents / 100) * 100;
}

/** Percentage of an amount in cents, rounded to the nearest cent. */
export function pctOf(cents: number, pct: number): number {
  return Math.round((cents * pct) / 100);
}

/** Format cents as "KES 12,999" (or with decimals when present). */
export function formatKES(cents: number, opts: { compact?: boolean; decimals?: boolean } = {}): string {
  if (!Number.isFinite(cents)) return "KES 0";
  const negative = cents < 0;
  const abs = Math.abs(cents);
  const hasDecimals = abs % 100 !== 0;
  const kes = abs / 100;
  const fractionDigits = opts.decimals === false ? 0 : hasDecimals ? 2 : 0;
  const formatted = kes.toLocaleString("en-KE", {
    minimumFractionDigits: fractionDigits,
    maximumFractionDigits: fractionDigits,
  });
  const prefix = opts.compact ? "KES" : "KES ";
  return `${negative ? "-" : ""}${prefix}${formatted}`;
}

/** Format a plain number with thousands separators. */
export function formatNumber(n: number): string {
  return Number(n || 0).toLocaleString("en-KE");
}

/** Percentage discount between compare-at price and selling price (0 if none). */
export function discountPct(priceCents: number, compareAtCents?: number | null): number {
  if (!compareAtCents || compareAtCents <= priceCents) return 0;
  return Math.round(((compareAtCents - priceCents) / compareAtCents) * 100);
}

/** Margin % = (price - cost) / price × 100. */
export function grossMarginPct(priceCents: number, costCents: number): number {
  if (priceCents <= 0) return 0;
  return ((priceCents - costCents) / priceCents) * 100;
}

/** Convert cents to the whole-shilling integer M-Pesa expects. */
export function centsToMpesaAmount(cents: number): number {
  return Math.max(1, Math.round(cents / 100));
}

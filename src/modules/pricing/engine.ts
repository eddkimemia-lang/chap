/**
 * CHAP commercial pricing & profitability engine.
 *
 * Pure functions — no database access — so they can be unit tested and reused
 * by the admin pricing dashboard, product forms, bundle builder and checkout.
 *
 * Contribution profit = selling price − cost of goods − payment fees
 *                       − reseller commission − delivery subsidy − packaging
 *                       − other variable costs.
 *
 * "Gross price spread" (price − cost) is NOT the same as net profit; every
 * fee that scales with the sale is deducted before contribution is reported.
 */

export type PricingInput = {
  costCents: number;
  sellingPriceCents: number;
  paymentFeePct?: number;
  resellerCommissionPct?: number;
  deliverySubsidyCents?: number;
  packagingCents?: number;
  otherVariableCents?: number;
  /** Minimum acceptable contribution margin as % of selling price */
  minMarginPct?: number;
  /** Proposed promotional discount (0-95) applied on sellingPriceCents */
  discountPct?: number;
};

export type PricingFlags = {
  hasCost: boolean;
  lossMaking: boolean;
  belowMinMargin: boolean;
  lowMargin: boolean;
  discountUnsafe: boolean;
};

export type PricingResult = {
  effectivePriceCents: number;
  grossSpreadCents: number;
  paymentFeeCents: number;
  resellerCommissionCents: number;
  fixedVariableCents: number;
  totalVariableCents: number;
  grossMarginPct: number;
  contributionProfitCents: number;
  contributionMarginPct: number;
  /** Lowest price at which contribution profit = 0 */
  floorPriceCents: number;
  /** Lowest price that still achieves the configured minimum margin */
  minPriceCents: number;
  /** Recommended retail price (min price rounded up to the next KES 50) */
  suggestedPriceCents: number;
  maxSafeDiscountPct: number;
  flags: PricingFlags;
};

export const PRICE_ROUNDING_STEP_CENTS = 5000; // KES 50

function roundUpTo(value: number, step: number): number {
  if (!Number.isFinite(value) || value <= 0) return 0;
  return Math.ceil(value / step) * step;
}

export function computePricing(input: PricingInput): PricingResult {
  const cost = Math.max(0, Math.round(input.costCents || 0));
  const price = Math.max(0, Math.round(input.sellingPriceCents || 0));
  const paymentFeePct = Math.max(0, input.paymentFeePct ?? 1.5);
  const resellerPct = Math.max(0, input.resellerCommissionPct ?? 0);
  const fixedVariable = Math.max(0, input.deliverySubsidyCents ?? 0) + Math.max(0, input.packagingCents ?? 0) + Math.max(0, input.otherVariableCents ?? 0);
  const minMarginPct = Math.max(0, input.minMarginPct ?? 8);
  const discount = Math.min(95, Math.max(0, input.discountPct ?? 0));

  const pctVar = (paymentFeePct + resellerPct) / 100;
  const effectivePrice = Math.round(price * (1 - discount / 100));
  const paymentFee = Math.round((effectivePrice * paymentFeePct) / 100);
  const resellerCommission = Math.round((effectivePrice * resellerPct) / 100);
  const totalVariable = paymentFee + resellerCommission + fixedVariable;
  const grossSpread = effectivePrice - cost;
  const contribution = effectivePrice - cost - totalVariable;

  const floorDenominator = 1 - pctVar;
  const floorPrice = floorDenominator > 0 ? Math.ceil((cost + fixedVariable) / floorDenominator) : Number.POSITIVE_INFINITY;

  const minDenominator = 1 - pctVar - minMarginPct / 100;
  const minPrice = minDenominator > 0 ? Math.ceil((cost + fixedVariable) / minDenominator) : Number.POSITIVE_INFINITY;

  const suggestedPrice = roundUpTo(minPrice, PRICE_ROUNDING_STEP_CENTS);
  const maxSafeDiscountPct = price > 0 && Number.isFinite(minPrice) && minPrice < price ? Math.floor((1 - minPrice / price) * 100) : 0;

  const hasCost = cost > 0;
  const contributionMarginPct = effectivePrice > 0 ? (contribution / effectivePrice) * 100 : 0;
  const grossMarginPct = effectivePrice > 0 ? (grossSpread / effectivePrice) * 100 : 0;

  return {
    effectivePriceCents: effectivePrice,
    grossSpreadCents: grossSpread,
    paymentFeeCents: paymentFee,
    resellerCommissionCents: resellerCommission,
    fixedVariableCents: fixedVariable,
    totalVariableCents: totalVariable,
    grossMarginPct,
    contributionProfitCents: contribution,
    contributionMarginPct,
    floorPriceCents: Number.isFinite(floorPrice) ? floorPrice : 0,
    minPriceCents: Number.isFinite(minPrice) ? minPrice : 0,
    suggestedPriceCents: suggestedPrice,
    maxSafeDiscountPct,
    flags: {
      hasCost,
      lossMaking: hasCost && contribution < 0,
      belowMinMargin: hasCost && effectivePrice < minPrice,
      lowMargin: hasCost && contributionMarginPct < minMarginPct + 4,
      discountUnsafe: hasCost && discount > 0 && effectivePrice < minPrice,
    },
  };
}

/**
 * A discount is permitted without explicit administrator override only when
 * the discounted price still clears the configured profitability floor.
 */
export function isDiscountWithinFloor(input: PricingInput): boolean {
  const r = computePricing(input);
  if (!r.flags.hasCost) return true;
  return r.effectivePriceCents >= r.minPriceCents;
}

export type BundleSuggestion = {
  regularTotalCents: number;
  bundlePriceCents: number;
  savingsCents: number;
  pricing: PricingResult;
  safe: boolean;
};

/** Price a bundle: sum of member prices less a bundle discount, then test the margin. */
export function suggestBundlePrice(
  items: { priceCents: number; costCents: number; quantity?: number }[],
  discountPct: number,
  fees: Omit<PricingInput, "costCents" | "sellingPriceCents" | "discountPct"> = {},
): BundleSuggestion {
  const regularTotal = items.reduce((sum, i) => sum + i.priceCents * (i.quantity ?? 1), 0);
  const totalCost = items.reduce((sum, i) => sum + i.costCents * (i.quantity ?? 1), 0);
  const bundlePrice = Math.round((regularTotal * (1 - discountPct / 100)) / 100) * 100;
  const pricing = computePricing({
    ...fees,
    costCents: totalCost,
    sellingPriceCents: regularTotal,
    discountPct,
  });
  return {
    regularTotalCents: regularTotal,
    bundlePriceCents: bundlePrice,
    savingsCents: regularTotal - bundlePrice,
    pricing,
    safe: !pricing.flags.hasCost || bundlePrice >= pricing.minPriceCents,
  };
}

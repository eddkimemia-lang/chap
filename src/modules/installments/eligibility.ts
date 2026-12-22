/**
 * Lipa Mdogo Mdogo is only offered on electronics. Fashion, beauty, groceries,
 * furniture, stationery and other non-electronic categories stay pay-now /
 * pay-on-delivery only. Sub-categories inherit eligibility from their parent.
 */
export const LIPA_ELIGIBLE_CATEGORY_SLUGS = [
  "phones-tablets",
  "laptops-computers",
  "electronics",
  "home-appliances",
  "smart-home-security",
  "gaming-entertainment",
] as const;

export const LIPA_ELIGIBLE_CATEGORY_LABEL = "phones, tablets, laptops, computers, TVs, audio, gaming and home appliances";

export const LIPA_INELIGIBLE_REASON = `Lipa Mdogo Mdogo is only available for electronics — ${LIPA_ELIGIBLE_CATEGORY_LABEL}. Remove non-eligible items or choose another payment method.`;

export type LipaCategoryShape = {
  slug?: string | null;
  parent?: { slug?: string | null } | null;
} | null | undefined;

export function isLipaEligibleCategory(category: LipaCategoryShape): boolean {
  if (!category) return false;
  const slugs = [category.slug, category.parent?.slug];
  return slugs.some((slug) => !!slug && (LIPA_ELIGIBLE_CATEGORY_SLUGS as readonly string[]).includes(slug));
}

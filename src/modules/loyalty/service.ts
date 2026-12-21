import "server-only";
import type { LoyaltyTier } from "@prisma/client";
import { db } from "@/lib/db";
import type { StoreSettings } from "@/lib/settings";

// ─── Pure helpers ────────────────────────────────────────────────────────────

/** Points earned for an order: 1 point per KES 100 (configurable), scaled by tier multiplier. */
export function computeEarnedPoints(totalCents: number, pointsPerKes100: number, multiplier: number): number {
  if (totalCents <= 0) return 0;
  const base = Math.floor(totalCents / 10_000) * pointsPerKes100;
  return Math.floor(base * multiplier);
}

export function tierForLifetimeSpent(lifetimeSpentCents: number, settings: Pick<StoreSettings, "tierPlusCents" | "tierVipCents">): LoyaltyTier {
  if (lifetimeSpentCents >= settings.tierVipCents) return "VIP";
  if (lifetimeSpentCents >= settings.tierPlusCents) return "PLUS";
  return "STARTER";
}

export function earnMultiplierForTier(tier: LoyaltyTier, settings: Pick<StoreSettings, "plusEarnMultiplier" | "vipEarnMultiplier">): number {
  if (tier === "VIP") return settings.vipEarnMultiplier;
  if (tier === "PLUS") return settings.plusEarnMultiplier;
  return 1;
}

/**
 * How many points a customer may redeem on an order, capped by their balance
 * and the configured maximum redemption percentage of the subtotal.
 */
export function maxRedeemablePoints(
  balancePoints: number,
  subtotalCents: number,
  settings: Pick<StoreSettings, "loyaltyPointValueCents" | "loyaltyMaxRedeemPct">,
): { points: number; valueCents: number } {
  if (balancePoints <= 0 || subtotalCents <= 0 || settings.loyaltyPointValueCents <= 0) return { points: 0, valueCents: 0 };
  const maxValue = Math.floor((subtotalCents * settings.loyaltyMaxRedeemPct) / 100);
  const maxByValue = Math.floor(maxValue / settings.loyaltyPointValueCents);
  const points = Math.max(0, Math.min(balancePoints, maxByValue));
  return { points, valueCents: points * settings.loyaltyPointValueCents };
}

export const TIER_LABEL: Record<LoyaltyTier, string> = {
  STARTER: "Chap Starter",
  PLUS: "Chap Plus",
  VIP: "Chap VIP",
};

// ─── Server helpers ──────────────────────────────────────────────────────────

export async function getOrCreateLoyaltyAccount(userId: string) {
  const existing = await db.loyaltyAccount.findUnique({ where: { userId } });
  if (existing) return existing;
  return db.loyaltyAccount.upsert({ where: { userId }, create: { userId }, update: {} });
}

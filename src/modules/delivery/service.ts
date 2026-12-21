import "server-only";
import type { DeliveryMethod, DeliveryZone } from "@prisma/client";
import { db } from "@/lib/db";

export const DELIVERY_METHOD_LABEL: Record<DeliveryMethod, string> = {
  DOORSTEP: "Doorstep delivery",
  COURIER: "Courier delivery",
  PICKUP: "Pickup point",
};

/**
 * Pure delivery fee calculator.
 * base fee covers the first kilogram; each additional (or part) kg is charged
 * at perKgFeeCents. Pickup-point collection costs 50% of the base fee and
 * ignores weight surcharges.
 */
export function calcDeliveryFee(params: {
  baseFeeCents: number;
  perKgFeeCents: number;
  weightGrams: number;
  method: DeliveryMethod;
}): number {
  const { baseFeeCents, perKgFeeCents, weightGrams, method } = params;
  if (method === "PICKUP") return Math.round(baseFeeCents * 0.5);
  const extraKg = Math.max(0, Math.ceil((Math.max(0, weightGrams) - 1000) / 1000));
  return baseFeeCents + extraKg * perKgFeeCents;
}

export type DeliveryQuote = {
  ok: boolean;
  error?: string;
  feeCents: number;
  etaText: string;
  codAllowed: boolean;
  zoneId?: string;
  pickupPoints?: { id: string; name: string; town: string; address: string | null }[];
};

export async function quoteDelivery(params: {
  county: string;
  weightGrams: number;
  method: DeliveryMethod;
}): Promise<DeliveryQuote> {
  const zone = await db.deliveryZone.findUnique({
    where: { county: params.county },
    include: { pickupPoints: { where: { active: true } } },
  });
  if (!zone || !zone.active) {
    return { ok: false, error: "We do not currently deliver to this county. Please contact support.", feeCents: 0, etaText: "", codAllowed: false };
  }
  const feeCents = calcDeliveryFee({
    baseFeeCents: zone.baseFeeCents,
    perKgFeeCents: zone.perKgFeeCents,
    weightGrams: params.weightGrams,
    method: params.method,
  });
  return {
    ok: true,
    feeCents,
    etaText: etaTextFor(zone),
    codAllowed: zone.codAllowed,
    zoneId: zone.id,
    pickupPoints: zone.pickupPoints.map((p) => ({ id: p.id, name: p.name, town: p.town, address: p.address })),
  };
}

export function etaTextFor(zone: Pick<DeliveryZone, "etaMinHours" | "etaMaxHours">): string {
  const fmt = (h: number) => {
    if (h < 24) return `${h} hrs`;
    const days = Math.round(h / 24);
    return `${days} ${days === 1 ? "day" : "days"}`;
  };
  if (zone.etaMinHours === zone.etaMaxHours) return fmt(zone.etaMinHours);
  return `${fmt(zone.etaMinHours)} – ${fmt(zone.etaMaxHours)}`;
}

export async function listActiveZones() {
  return db.deliveryZone.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { county: "asc" }] });
}

export async function listAllZones() {
  return db.deliveryZone.findMany({ orderBy: [{ sortOrder: "asc" }, { county: "asc" }], include: { pickupPoints: true } });
}

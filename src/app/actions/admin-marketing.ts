"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { CouponType, Role } from "@prisma/client";
import { db } from "@/lib/db";
import { hashPassword, requireRole, STAFF_ROLES, type SessionUser } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import { getSettings, updateSettings, type StoreSettings } from "@/lib/settings";
import { invalidateTtl } from "@/lib/ttl-cache";
import { formatKES } from "@/lib/money";
import { countWords, isRichHtml, markdownToHtml, sanitizeKeywordList, sanitizeRichHtml } from "@/lib/rich-text";
import { slugify, randomCode, normalizeKenyanPhone } from "@/lib/utils";
import { normalizeWhatsAppNumber } from "@/lib/whatsapp";
import type { ActionState } from "@/lib/form";
import { computePricing } from "@/modules/pricing/engine";
import { addTicketMessage, updateTicketStatus } from "@/modules/support/service";
import { updateQuote } from "@/modules/b2b/service";

type StaffRole = "SUPER_ADMIN" | "OPS_MANAGER" | "PRODUCT_MANAGER" | "FINANCE_MANAGER" | "SUPPORT";
type StaffActor = { id: string; name: string; role: StaffRole };

const ROLES = {
  admin: ["SUPER_ADMIN"] as Role[],
  content: ["SUPER_ADMIN", "PRODUCT_MANAGER", "OPS_MANAGER"] as Role[],
  ops: ["SUPER_ADMIN", "OPS_MANAGER"] as Role[],
  staff: STAFF_ROLES,
};

function actorOf(user: SessionUser): StaffActor {
  return user as unknown as StaffActor;
}

const str = (fd: FormData, k: string) => String(fd.get(k) ?? "").trim();
const optStr = (fd: FormData, k: string) => {
  const v = str(fd, k);
  return v.length ? v : null;
};
const bool = (fd: FormData, k: string) => {
  const v = fd.get(k);
  return v === "on" || v === "true" || v === "1" || v === "yes";
};
const numOrNull = (fd: FormData, k: string) => {
  const v = str(fd, k);
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};
const kesToCents = (fd: FormData, k: string) => {
  const v = str(fd, k).replace(/[, ]/g, "");
  if (!v) return null;
  const n = Number(v);
  return Number.isFinite(n) ? Math.round(n * 100) : null;
};
const dateOrNull = (fd: FormData, k: string) => {
  const v = str(fd, k);
  if (!v) return null;
  const d = new Date(v);
  return Number.isNaN(d.getTime()) ? null : d;
};

function touch() {
  revalidatePath("/admin", "layout");
  revalidatePath("/", "layout");
  // Drop TTL-cached storefront deals/facets/content so admin edits show immediately.
  invalidateTtl("catalog:");
  invalidateTtl("content:");
}

// ─── Coupons ─────────────────────────────────────────────────────────────────

export async function saveCouponAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.content);
  const id = optStr(fd, "id");
  const code = str(fd, "code").toUpperCase().replace(/\s+/g, "");
  const typeRaw = str(fd, "type");
  const description = optStr(fd, "description");
  if (code.length < 3 || code.length > 30) return { ok: false, message: "Enter a coupon code (3–30 characters, letters/numbers)" };
  if (!["PERCENT", "FIXED", "FREE_SHIPPING"].includes(typeRaw)) return { ok: false, message: "Choose a coupon type" };
  const type = typeRaw as CouponType;

  let value = 0;
  if (type === "PERCENT") {
    const v = numOrNull(fd, "value");
    if (v === null || v <= 0 || v > 90) return { ok: false, message: "Percentage discount must be between 1 and 90" };
    value = v;
  } else if (type === "FIXED") {
    const v = kesToCents(fd, "value");
    if (!v || v <= 0) return { ok: false, message: "Enter a fixed discount amount in KES" };
    value = v;
  }

  const startsAt = dateOrNull(fd, "startsAt");
  const endsAt = dateOrNull(fd, "endsAt");
  if (startsAt && endsAt && endsAt <= startsAt) return { ok: false, message: "End date must be after the start date" };
  const usageLimit = numOrNull(fd, "usageLimit");
  const perCustomerLimit = numOrNull(fd, "perCustomerLimit");
  if (usageLimit !== null && usageLimit < 1) return { ok: false, message: "Usage limit must be at least 1 (or leave blank)" };
  if (perCustomerLimit !== null && perCustomerLimit < 1) return { ok: false, message: "Per-customer limit must be at least 1 (or leave blank)" };

  const clash = await db.coupon.findUnique({ where: { code }, select: { id: true } });
  if (clash && clash.id !== id) return { ok: false, message: `Coupon code ${code} already exists` };

  const data = {
    code,
    type,
    value,
    description,
    minSubtotalCents: kesToCents(fd, "minSubtotalKes"),
    maxDiscountCents: kesToCents(fd, "maxDiscountKes"),
    startsAt,
    endsAt,
    usageLimit: usageLimit !== null ? Math.floor(usageLimit) : null,
    perCustomerLimit: perCustomerLimit !== null ? Math.floor(perCustomerLimit) : null,
    firstOrderOnly: bool(fd, "firstOrderOnly"),
    active: bool(fd, "active"),
    categoryId: optStr(fd, "categoryId"),
  };

  if (id) {
    const existing = await db.coupon.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return { ok: false, message: "Coupon not found" };
    await db.coupon.update({ where: { id }, data });
    await logAudit({ actor: actorOf(user), action: "coupon.updated", entity: "Coupon", entityId: id, meta: { code } });
  } else {
    const created = await db.coupon.create({ data });
    await logAudit({ actor: actorOf(user), action: "coupon.created", entity: "Coupon", entityId: created.id, meta: { code, type } });
  }
  touch();
  return { ok: true, message: `Coupon ${code} saved` };
}

export async function deleteCouponAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.content);
  const couponId = str(fd, "couponId");
  const coupon = await db.coupon.findUnique({ where: { id: couponId }, include: { _count: { select: { redemptions: true } } } });
  if (!coupon) return { ok: false, message: "Coupon not found" };
  if (coupon._count.redemptions > 0) {
    await db.coupon.update({ where: { id: couponId }, data: { active: false } });
    await logAudit({ actor: actorOf(user), action: "coupon.deactivated", entity: "Coupon", entityId: couponId, meta: { code: coupon.code } });
    touch();
    return { ok: true, message: `${coupon.code} has redemptions — deactivated instead of deleted` };
  }
  await db.coupon.delete({ where: { id: couponId } });
  await logAudit({ actor: actorOf(user), action: "coupon.deleted", entity: "Coupon", entityId: couponId, meta: { code: coupon.code } });
  touch();
  return { ok: true, message: `Deleted coupon ${coupon.code}` };
}

// ─── Campaigns ───────────────────────────────────────────────────────────────

async function uniqueCampaignSlug(base: string, excludeId?: string): Promise<string> {
  const root = slugify(base) || "campaign";
  let slug = root;
  for (let i = 0; i < 6; i++) {
    const clash = await db.campaign.findUnique({ where: { slug }, select: { id: true } });
    if (!clash || clash.id === excludeId) return slug;
    slug = `${root}-${randomCode(3).toLowerCase()}`;
  }
  return `${root}-${randomCode(6).toLowerCase()}`;
}

export async function saveCampaignAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.content);
  const id = optStr(fd, "id");
  const name = str(fd, "name");
  const headline = str(fd, "headline");
  const typeRaw = str(fd, "type") || "GENERAL";
  const type = (["FLASH", "DAILY", "WEEKLY", "WEEKEND", "SEASONAL", "CATEGORY", "GENERAL"].includes(typeRaw) ? typeRaw : "GENERAL") as
    | "FLASH"
    | "DAILY"
    | "WEEKLY"
    | "WEEKEND"
    | "SEASONAL"
    | "CATEGORY"
    | "GENERAL";
  const startsAt = dateOrNull(fd, "startsAt");
  const endsAt = dateOrNull(fd, "endsAt");
  if (name.length < 3) return { ok: false, message: "Enter a campaign name" };
  if (headline.length < 3) return { ok: false, message: "Enter a campaign headline" };
  if (!startsAt || !endsAt) return { ok: false, message: "Set the start and end date/time" };
  if (endsAt <= startsAt) return { ok: false, message: "End date must be after the start date" };

  const data = {
    name,
    type,
    headline,
    subheading: optStr(fd, "subheading"),
    bannerUrl: optStr(fd, "bannerUrl"),
    ctaText: optStr(fd, "ctaText"),
    ctaUrl: optStr(fd, "ctaUrl"),
    startsAt,
    endsAt,
    active: bool(fd, "active"),
    showCountdown: bool(fd, "showCountdown"),
    homepagePriority: Math.floor(numOrNull(fd, "homepagePriority") ?? 0),
  };

  if (id) {
    const existing = await db.campaign.findUnique({ where: { id }, select: { id: true, slug: true } });
    if (!existing) return { ok: false, message: "Campaign not found" };
    const requestedSlug = slugify(str(fd, "slug")) || existing.slug;
    if (requestedSlug !== existing.slug) {
      const clash = await db.campaign.findUnique({ where: { slug: requestedSlug }, select: { id: true } });
      if (clash && clash.id !== id) return { ok: false, message: `The URL slug "${requestedSlug}" is already used by another campaign` };
    }
    await db.campaign.update({ where: { id }, data: { ...data, slug: requestedSlug } });
    await logAudit({ actor: actorOf(user), action: "campaign.updated", entity: "Campaign", entityId: id, meta: { name, slug: requestedSlug } });
    touch();
    return { ok: true, message: "Campaign saved" };
  }

  const slug = await uniqueCampaignSlug(str(fd, "slug") || name);
  const created = await db.campaign.create({ data: { ...data, slug } });
  await logAudit({ actor: actorOf(user), action: "campaign.created", entity: "Campaign", entityId: created.id, meta: { name, slug } });
  touch();
  redirect(`/admin/campaigns/${created.id}?created=1`);
}

export async function deleteCampaignAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.content);
  const campaignId = str(fd, "campaignId");
  const campaign = await db.campaign.findUnique({ where: { id: campaignId }, select: { id: true, name: true } });
  if (!campaign) return { ok: false, message: "Campaign not found" };
  await db.campaign.delete({ where: { id: campaignId } });
  await logAudit({ actor: actorOf(user), action: "campaign.deleted", entity: "Campaign", entityId: campaignId, meta: { name: campaign.name } });
  touch();
  return { ok: true, message: `Deleted campaign ${campaign.name}` };
}

export async function addCampaignProductAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.content);
  const campaignId = str(fd, "campaignId");
  const productId = str(fd, "productId");
  const dealPriceCents = kesToCents(fd, "dealPriceKes");
  const approveBelowFloor = bool(fd, "approveBelowFloor");
  if (!productId) return { ok: false, message: "Choose a product" };
  if (!dealPriceCents || dealPriceCents <= 0) return { ok: false, message: "Enter a valid deal price in KES" };

  const [campaign, product, settings] = await Promise.all([
    db.campaign.findUnique({ where: { id: campaignId }, select: { id: true, name: true } }),
    db.product.findUnique({ where: { id: productId }, include: { category: { select: { minMarginPct: true } } } }),
    getSettings(),
  ]);
  if (!campaign) return { ok: false, message: "Campaign not found" };
  if (!product) return { ok: false, message: "Product not found" };

  const r = computePricing({
    costCents: product.costCents ?? 0,
    sellingPriceCents: dealPriceCents,
    paymentFeePct: settings.paymentFeePct,
    resellerCommissionPct: product.resellerCommissionPct ?? settings.defaultResellerCommissionPct,
    deliverySubsidyCents: settings.deliverySubsidyCents,
    minMarginPct: product.minMarginPct ?? product.category.minMarginPct,
  });
  const belowFloor = r.flags.hasCost && (r.flags.lossMaking || r.flags.belowMinMargin);
  if (belowFloor && !(user.role === "SUPER_ADMIN" && approveBelowFloor)) {
    return {
      ok: false,
      message: `Deal price ${formatKES(dealPriceCents)} is below the profitability floor for ${product.name}. Minimum: ${formatKES(r.minPriceCents)} (suggested ${formatKES(r.suggestedPriceCents)}). A Super Admin can explicitly approve below-floor deals.`,
    };
  }

  await db.campaignProduct.upsert({
    where: { campaignId_productId: { campaignId, productId } },
    create: { campaignId, productId, dealPriceCents },
    update: { dealPriceCents },
  });
  await logAudit({
    actor: actorOf(user),
    action: belowFloor ? "pricing.floor_override" : "campaign.product_added",
    entity: "Campaign",
    entityId: campaignId,
    meta: { productId, dealPriceCents, minPriceCents: r.minPriceCents, context: "campaign_deal" },
  });
  touch();
  return { ok: true, message: `${product.name} added to ${campaign.name} at ${formatKES(dealPriceCents)}` };
}

export async function removeCampaignProductAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.content);
  const id = str(fd, "id");
  const row = await db.campaignProduct.findUnique({ where: { id }, select: { id: true, campaignId: true, product: { select: { name: true } } } });
  if (!row) return { ok: false, message: "Deal not found" };
  await db.campaignProduct.delete({ where: { id } });
  await logAudit({ actor: actorOf(user), action: "campaign.product_removed", entity: "Campaign", entityId: row.campaignId, meta: { product: row.product.name } });
  touch();
  return { ok: true, message: `Removed ${row.product.name} from the campaign` };
}

// ─── Bundles ─────────────────────────────────────────────────────────────────

export async function saveBundleAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.content);
  const id = optStr(fd, "id");
  const name = str(fd, "name");
  const typeRaw = str(fd, "type") || "MANUAL";
  const type = (typeRaw === "AUTO" ? "AUTO" : "MANUAL") as "MANUAL" | "AUTO";
  const discountPct = numOrNull(fd, "discountPct") ?? 10;
  const fixedPriceRaw = kesToCents(fd, "fixedPriceKes");
  if (fixedPriceRaw !== null && fixedPriceRaw <= 0) {
    return { ok: false, message: "Enter a fixed bundle price greater than zero, or leave it blank to use the discount %" };
  }
  const fixedPriceCents = fixedPriceRaw;
  const productIds = [...new Set(fd.getAll("productIds").flatMap((v) => String(v).split(/[\s,]+/)).map((s) => s.trim()).filter(Boolean))];

  if (name.length < 3) return { ok: false, message: "Enter a bundle name" };
  if (discountPct < 0 || discountPct > 90) return { ok: false, message: "Bundle discount must be between 0 and 90%" };
  if (productIds.length < 1) return { ok: false, message: "Add at least one product to the bundle" };
  const found = await db.product.findMany({ where: { id: { in: productIds } }, select: { id: true, priceCents: true } });
  if (found.length !== productIds.length) return { ok: false, message: "One or more selected products were not found. Refresh the page and try again." };
  if (fixedPriceCents !== null) {
    const regularTotalCents = found.reduce((sum, p) => sum + p.priceCents, 0);
    if (fixedPriceCents >= regularTotalCents) {
      return { ok: false, message: `The fixed bundle price must be below the regular total of ${formatKES(regularTotalCents)} so customers save something` };
    }
  }

  const data = {
    name,
    type,
    discountPct,
    fixedPriceCents,
    imageUrl: optStr(fd, "imageUrl"),
    active: bool(fd, "active"),
  };

  let bundleId: string;
  if (id) {
    const existing = await db.bundle.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return { ok: false, message: "Bundle not found" };
    await db.bundle.update({ where: { id }, data });
    bundleId = id;
  } else {
    const slug = `${slugify(name) || "bundle"}-${randomCode(3).toLowerCase()}`;
    const created = await db.bundle.create({ data: { ...data, slug } });
    bundleId = created.id;
  }
  await db.bundleItem.deleteMany({ where: { bundleId } });
  await db.bundleItem.createMany({ data: productIds.map((productId, i) => ({ bundleId, productId, quantity: 1, sortOrder: i })) });
  await logAudit({ actor: actorOf(user), action: id ? "bundle.updated" : "bundle.created", entity: "Bundle", entityId: bundleId, meta: { name, items: productIds.length } });
  touch();
  return { ok: true, message: `Bundle "${name}" saved` };
}

export async function deleteBundleAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.content);
  const bundleId = str(fd, "bundleId");
  const bundle = await db.bundle.findUnique({ where: { id: bundleId }, select: { id: true, name: true } });
  if (!bundle) return { ok: false, message: "Bundle not found" };
  await db.bundle.delete({ where: { id: bundleId } });
  await logAudit({ actor: actorOf(user), action: "bundle.deleted", entity: "Bundle", entityId: bundleId, meta: { name: bundle.name } });
  touch();
  return { ok: true, message: `Deleted bundle ${bundle.name}` };
}

// ─── Delivery zones & pickup points ──────────────────────────────────────────

export async function saveDeliveryZoneAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.ops);
  const zoneId = optStr(fd, "zoneId");
  const county = str(fd, "county");
  const towns = str(fd, "towns").split(",").map((t) => t.trim()).filter(Boolean);
  const baseFeeCents = kesToCents(fd, "baseFeeKes");
  const perKgFeeCents = kesToCents(fd, "perKgFeeKes") ?? 0;
  const etaMinHours = Math.floor(numOrNull(fd, "etaMinHours") ?? 24);
  const etaMaxHours = Math.floor(numOrNull(fd, "etaMaxHours") ?? 72);
  const codMaxCents = kesToCents(fd, "codMaxKes");
  if (county.length < 2) return { ok: false, message: "Enter the county name" };
  if (baseFeeCents === null || baseFeeCents < 0) return { ok: false, message: "Enter a valid base delivery fee in KES" };
  if (perKgFeeCents < 0) return { ok: false, message: "Per-kg fee cannot be negative" };
  if (codMaxCents !== null && codMaxCents < 0) return { ok: false, message: "Maximum COD order value cannot be negative" };
  if (etaMinHours < 1 || etaMaxHours < etaMinHours) return { ok: false, message: "Check the ETA hours (max must be ≥ min)" };

  const existing = zoneId ? await db.deliveryZone.findUnique({ where: { id: zoneId }, select: { id: true, county: true } }) : null;
  if (zoneId && !existing) return { ok: false, message: "Delivery zone not found" };
  const clash = await db.deliveryZone.findUnique({ where: { county }, select: { id: true } });
  if (clash && clash.id !== zoneId) return { ok: false, message: `A delivery zone for ${county} already exists` };

  const data = {
    county,
    towns,
    baseFeeCents,
    perKgFeeCents,
    etaMinHours,
    etaMaxHours,
    codAllowed: bool(fd, "codAllowed"),
    codMaxCents,
    active: bool(fd, "active"),
    sortOrder: Math.floor(numOrNull(fd, "sortOrder") ?? 0),
  };

  if (existing) {
    await db.deliveryZone.update({ where: { id: existing.id }, data });
    await logAudit({ actor: actorOf(user), action: "delivery_zone.updated", entity: "DeliveryZone", entityId: existing.id, meta: { county, baseFeeCents } });
    touch();
    return { ok: true, message: `${county} delivery zone saved` };
  }

  const created = await db.deliveryZone.create({ data });
  await logAudit({ actor: actorOf(user), action: "delivery_zone.created", entity: "DeliveryZone", entityId: created.id, meta: { county, baseFeeCents } });
  touch();
  return { ok: true, message: `${county} delivery zone created` };
}

export async function deleteDeliveryZoneAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.ops);
  const zoneId = str(fd, "zoneId");
  const zone = await db.deliveryZone.findUnique({ where: { id: zoneId }, include: { _count: { select: { pickupPoints: true } } } });
  if (!zone) return { ok: false, message: "Delivery zone not found" };
  if (zone._count.pickupPoints > 0) {
    return { ok: false, message: `${zone.county} still has ${zone._count.pickupPoints} pickup point${zone._count.pickupPoints === 1 ? "" : "s"}. Delete or move them before removing the zone.` };
  }
  await db.deliveryZone.delete({ where: { id: zoneId } });
  await logAudit({ actor: actorOf(user), action: "delivery_zone.deleted", entity: "DeliveryZone", entityId: zoneId, meta: { county: zone.county } });
  touch();
  return { ok: true, message: `Deleted the ${zone.county} delivery zone` };
}

export async function savePickupPointAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.ops);
  const id = optStr(fd, "id");
  const zoneId = str(fd, "zoneId");
  const name = str(fd, "name");
  const town = str(fd, "town");
  const address = optStr(fd, "address");
  const active = bool(fd, "active");
  if (!zoneId) return { ok: false, message: "Choose a delivery zone" };
  if (name.length < 2 || town.length < 2) return { ok: false, message: "Enter the pickup point name and town" };
  if (id) {
    await db.pickupPoint.update({ where: { id }, data: { zoneId, name, town, address, active } });
  } else {
    await db.pickupPoint.create({ data: { zoneId, name, town, address, active } });
  }
  await logAudit({ actor: actorOf(user), action: id ? "pickup_point.updated" : "pickup_point.created", entity: "PickupPoint", entityId: id, meta: { name, town } });
  touch();
  return { ok: true, message: `Pickup point "${name}" saved` };
}

export async function deletePickupPointAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.ops);
  const id = str(fd, "id");
  const pp = await db.pickupPoint.findUnique({ where: { id }, select: { id: true, name: true } });
  if (!pp) return { ok: false, message: "Pickup point not found" };
  await db.pickupPoint.delete({ where: { id } });
  await logAudit({ actor: actorOf(user), action: "pickup_point.deleted", entity: "PickupPoint", entityId: id, meta: { name: pp.name } });
  touch();
  return { ok: true, message: `Deleted pickup point ${pp.name}` };
}

// ─── Customers & staff users ─────────────────────────────────────────────────

export async function setUserStatusAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.ops);
  const userId = str(fd, "userId");
  const status = str(fd, "status");
  if (!["ACTIVE", "SUSPENDED"].includes(status)) return { ok: false, message: "Invalid status" };
  if (userId === user.id) return { ok: false, message: "You cannot change your own account status" };
  const target = await db.user.findUnique({ where: { id: userId }, select: { id: true, email: true, status: true, role: true } });
  if (!target) return { ok: false, message: "User not found" };
  if (target.role === "SUPER_ADMIN" && user.role !== "SUPER_ADMIN") return { ok: false, message: "Only a Super Admin can change another Super Admin's status" };
  await db.user.update({ where: { id: userId }, data: { status: status as "ACTIVE" | "SUSPENDED" } });
  if (status === "SUSPENDED") await db.session.deleteMany({ where: { userId } });
  await logAudit({ actor: actorOf(user), action: "user.status", entity: "User", entityId: userId, meta: { email: target.email, from: target.status, to: status } });
  touch();
  return { ok: true, message: `${target.email} is now ${status.toLowerCase()}` };
}

export async function createStaffUserAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.admin);
  const name = str(fd, "name");
  const email = str(fd, "email").toLowerCase();
  const phoneRaw = optStr(fd, "phone");
  const role = str(fd, "role");
  const password = String(fd.get("password") ?? "");
  const staffRoles = ["SUPPORT", "PRODUCT_MANAGER", "FINANCE_MANAGER", "OPS_MANAGER", "SUPER_ADMIN"];
  if (name.length < 2) return { ok: false, message: "Enter the staff member's full name" };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Enter a valid email address" };
  if (!staffRoles.includes(role)) return { ok: false, message: "Choose a valid staff role" };
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) return { ok: false, message: "Password must be at least 8 characters and include letters and numbers" };
  let phone: string | null = null;
  if (phoneRaw) {
    phone = normalizeKenyanPhone(phoneRaw);
    if (!phone) return { ok: false, message: "Enter a valid Kenyan phone number or leave it blank" };
  }
  const clash = await db.user.findFirst({ where: { OR: [{ email }, ...(phone ? [{ phone }] : [])] }, select: { id: true } });
  if (clash) return { ok: false, message: "A user with that email or phone already exists" };
  const passwordHash = await hashPassword(password);
  const created = await db.user.create({
    data: { name, email, phone, role: role as Role, passwordHash, emailVerifiedAt: new Date() },
  });
  await logAudit({ actor: actorOf(user), action: "staff.created", entity: "User", entityId: created.id, meta: { email, role } });
  touch();
  return { ok: true, message: `Staff account created for ${email} (${role.replace("_", " ").toLowerCase()})` };
}

export async function updateUserRoleAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.admin);
  const userId = str(fd, "userId");
  const role = str(fd, "role");
  const allRoles = ["CUSTOMER", "RESELLER", "SUPPLIER", "SUPPORT", "PRODUCT_MANAGER", "FINANCE_MANAGER", "OPS_MANAGER", "SUPER_ADMIN"];
  if (!allRoles.includes(role)) return { ok: false, message: "Invalid role" };
  if (userId === user.id) return { ok: false, message: "You cannot change your own role" };
  const target = await db.user.findUnique({ where: { id: userId }, select: { id: true, email: true, role: true } });
  if (!target) return { ok: false, message: "User not found" };
  await db.user.update({ where: { id: userId }, data: { role: role as Role } });
  await logAudit({ actor: actorOf(user), action: "user.role", entity: "User", entityId: userId, meta: { email: target.email, from: target.role, to: role } });
  touch();
  return { ok: true, message: `${target.email} is now ${role.replace("_", " ").toLowerCase()}` };
}

/** Form-action variant of updateUserRoleAction for SchemaForm. */
export async function updateUserRoleFormAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  return updateUserRoleAction(fd);
}

// ─── Support tickets ─────────────────────────────────────────────────────────

export async function adminReplyTicketAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.staff);
  const ticketId = str(fd, "ticketId");
  const body = str(fd, "body");
  const internal = bool(fd, "internal");
  if (body.length < 2) return { ok: false, message: "Write a reply first" };
  const res = await addTicketMessage(ticketId, { body, authorId: user.id, authorRole: "staff", internal });
  if (!res.ok) return { ok: false, message: res.error ?? "Could not add reply" };
  await logAudit({ actor: actorOf(user), action: internal ? "ticket.internal_note" : "ticket.reply", entity: "SupportTicket", entityId: ticketId });
  touch();
  return { ok: true, message: internal ? "Internal note added" : "Reply sent to the customer" };
}

export async function setTicketStatusAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.staff);
  const ticketId = str(fd, "ticketId");
  const status = str(fd, "status");
  if (!["OPEN", "IN_PROGRESS", "RESOLVED", "CLOSED"].includes(status)) return { ok: false, message: "Invalid ticket status" };
  await updateTicketStatus(ticketId, status as "OPEN" | "IN_PROGRESS" | "RESOLVED" | "CLOSED", user.id);
  await logAudit({ actor: actorOf(user), action: "ticket.status", entity: "SupportTicket", entityId: ticketId, meta: { status } });
  touch();
  return { ok: true, message: `Ticket marked ${status.toLowerCase().replace("_", " ")}` };
}

// ─── B2B quotes ──────────────────────────────────────────────────────────────

export async function updateQuoteAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.staff);
  const quoteId = str(fd, "quoteId");
  const status = str(fd, "status");
  if (!["NEW", "QUOTED", "APPROVED", "WON", "LOST"].includes(status)) return { ok: false, message: "Invalid quote status" };
  const totalRaw = str(fd, "quoteTotalKes");
  let quoteTotalCents: number | null | undefined;
  if (totalRaw === "") {
    quoteTotalCents = null;
  } else {
    const n = Number(totalRaw.replace(/[, ]/g, ""));
    if (!Number.isFinite(n) || n < 0) return { ok: false, message: "Enter a valid quote total in KES" };
    quoteTotalCents = Math.round(n * 100);
  }
  const quoteNotes = optStr(fd, "quoteNotes");
  const res = await updateQuote(quoteId, { status: status as "NEW" | "QUOTED" | "APPROVED" | "WON" | "LOST", quoteTotalCents, quoteNotes }, { id: user.id, name: user.name });
  if (!res.ok) return { ok: false, message: res.message };
  await logAudit({ actor: actorOf(user), action: "quote.updated", entity: "QuoteRequest", entityId: quoteId, meta: { status, quoteTotalCents } });
  touch();
  return { ok: true, message: status === "QUOTED" ? "Quotation saved and emailed to the customer" : "Quote updated" };
}

// ─── Reviews ─────────────────────────────────────────────────────────────────

async function recalcProductRating(productId: string) {
  const agg = await db.review.aggregate({ where: { productId, status: "APPROVED" }, _avg: { rating: true }, _count: { _all: true } });
  await db.product.update({
    where: { id: productId },
    data: { ratingAvg: Math.round((agg._avg.rating ?? 0) * 10) / 10, ratingCount: agg._count._all },
  });
}

export async function moderateReviewAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.staff);
  const reviewId = str(fd, "reviewId");
  const action = str(fd, "action");
  const review = await db.review.findUnique({ where: { id: reviewId }, select: { id: true, productId: true, status: true } });
  if (!review) return { ok: false, message: "Review not found" };
  if (action === "APPROVE" || action === "REJECT") {
    await db.review.update({ where: { id: reviewId }, data: { status: action === "APPROVE" ? "APPROVED" : "REJECTED" } });
    await recalcProductRating(review.productId);
    await logAudit({ actor: actorOf(user), action: `review.${action.toLowerCase()}`, entity: "Review", entityId: reviewId, meta: { productId: review.productId } });
    touch();
    return { ok: true, message: action === "APPROVE" ? "Review approved and published" : "Review rejected" };
  }
  if (action === "DELETE") {
    await db.review.delete({ where: { id: reviewId } });
    await recalcProductRating(review.productId);
    await logAudit({ actor: actorOf(user), action: "review.deleted", entity: "Review", entityId: reviewId, meta: { productId: review.productId } });
    touch();
    return { ok: true, message: "Review deleted" };
  }
  return { ok: false, message: "Unknown review action" };
}

export async function respondReviewAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.staff);
  const reviewId = str(fd, "reviewId");
  const response = optStr(fd, "response");
  const review = await db.review.findUnique({ where: { id: reviewId }, select: { id: true } });
  if (!review) return { ok: false, message: "Review not found" };
  await db.review.update({ where: { id: reviewId }, data: { adminResponse: response } });
  await logAudit({ actor: actorOf(user), action: "review.responded", entity: "Review", entityId: reviewId });
  touch();
  return { ok: true, message: response ? "Response saved" : "Response removed" };
}

// ─── Content: blog, FAQs, pages, banners ─────────────────────────────────────

async function uniquePostSlug(base: string, excludeId?: string): Promise<string> {
  const root = slugify(base) || "article";
  let slug = root;
  for (let i = 0; i < 6; i++) {
    const clash = await db.blogPost.findUnique({ where: { slug }, select: { id: true } });
    if (!clash || clash.id === excludeId) return slug;
    slug = `${root}-${randomCode(3).toLowerCase()}`;
  }
  return `${root}-${randomCode(6).toLowerCase()}`;
}

function normalizeRichBody(raw: string): string {
  const trimmed = raw.trim();
  if (!trimmed) return "";
  return sanitizeRichHtml(isRichHtml(trimmed) ? trimmed : markdownToHtml(trimmed));
}

export async function saveBlogPostAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.content);
  const id = optStr(fd, "id");
  const title = str(fd, "title");
  const excerpt = str(fd, "excerpt");
  const body = normalizeRichBody(String(fd.get("body") ?? ""));
  const status = str(fd, "status") === "published" ? "published" : "draft";
  const coverUrl = optStr(fd, "coverUrl");
  const seoTitle = optStr(fd, "seoTitle");
  const seoDescription = optStr(fd, "seoDescription");
  const seoKeywords = sanitizeKeywordList(str(fd, "seoKeywords"));
  const featured = bool(fd, "featured");
  const ctaTitle = optStr(fd, "ctaTitle");
  const ctaText = optStr(fd, "ctaText");
  const ctaButtonLabel = optStr(fd, "ctaButtonLabel");
  const ctaUrl = optStr(fd, "ctaUrl");

  if (title.length < 5) return { ok: false, message: "Enter a title (at least 5 characters)" };
  if (excerpt.length < 10) return { ok: false, message: "Enter a short excerpt (at least 10 characters)" };
  const words = countWords(body);
  if (words < 3) return { ok: false, message: "Write the article body using the rich-text editor" };
  if (status === "published" && words <= 500) {
    return { ok: false, message: `Published articles must be over 500 words (currently ${words}). Expand the article or keep it as a draft.` };
  }
  if (status === "published" && !coverUrl) {
    return { ok: false, message: "Upload or add a featured image before publishing this article" };
  }
  if (seoTitle && seoTitle.length > 80) return { ok: false, message: "Keep the SEO title within 80 characters" };
  if (seoDescription && seoDescription.length > 220) return { ok: false, message: "Keep the SEO description within 220 characters" };
  if (ctaUrl && !/^(https?:\/\/|\/(?!\/)|#|mailto:|tel:)/i.test(ctaUrl)) {
    return { ok: false, message: "CTA URL must start with / (internal page) or https://" };
  }

  const data = {
    title,
    excerpt,
    body,
    coverUrl,
    status,
    seoTitle,
    seoDescription,
    seoKeywords,
    featured,
    ctaTitle,
    ctaText,
    ctaButtonLabel,
    ctaUrl,
  };

  if (id) {
    const existing = await db.blogPost.findUnique({ where: { id }, select: { id: true, slug: true, publishedAt: true } });
    if (!existing) return { ok: false, message: "Post not found" };
    const requestedSlug = slugify(str(fd, "slug") || existing.slug) || existing.slug;
    if (requestedSlug !== existing.slug) {
      const clash = await db.blogPost.findUnique({ where: { slug: requestedSlug }, select: { id: true } });
      if (clash && clash.id !== id) return { ok: false, message: `The URL slug "/blog/${requestedSlug}" is already in use` };
    }
    await db.blogPost.update({
      where: { id },
      data: {
        ...data,
        slug: requestedSlug,
        ...(status === "published" && !existing.publishedAt ? { publishedAt: new Date() } : {}),
      },
    });
    if (featured) {
      await db.blogPost.updateMany({ where: { featured: true, id: { not: id } }, data: { featured: false } });
    }
    await logAudit({ actor: actorOf(user), action: "blog.updated", entity: "BlogPost", entityId: id, meta: { title, slug: requestedSlug, status, words } });
  } else {
    const slug = await uniquePostSlug(str(fd, "slug") || title);
    const created = await db.blogPost.create({
      data: {
        ...data,
        slug,
        authorId: user.id,
        ...(status === "published" ? { publishedAt: new Date() } : {}),
      },
    });
    if (featured) {
      await db.blogPost.updateMany({ where: { featured: true, id: { not: created.id } }, data: { featured: false } });
    }
    await logAudit({ actor: actorOf(user), action: "blog.created", entity: "BlogPost", entityId: created.id, meta: { title, slug, status, words } });
  }
  touch();
  return { ok: true, message: status === "published" ? "Article saved and published" : "Draft saved" };
}

export async function deleteBlogPostAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.content);
  const postId = str(fd, "postId");
  const post = await db.blogPost.findUnique({ where: { id: postId }, select: { id: true, title: true } });
  if (!post) return { ok: false, message: "Post not found" };
  await db.blogPost.delete({ where: { id: postId } });
  await logAudit({ actor: actorOf(user), action: "blog.deleted", entity: "BlogPost", entityId: postId, meta: { title: post.title } });
  touch();
  return { ok: true, message: `Deleted "${post.title}"` };
}

export async function saveFaqAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.content);
  const id = optStr(fd, "id");
  const question = str(fd, "question");
  const answer = str(fd, "answer");
  if (question.length < 5) return { ok: false, message: "Enter a question" };
  if (answer.length < 10) return { ok: false, message: "Enter an answer" };
  const data = {
    question,
    answer,
    category: optStr(fd, "category"),
    sortOrder: Math.floor(numOrNull(fd, "sortOrder") ?? 0),
    active: bool(fd, "active"),
  };
  if (id) {
    await db.fAQ.update({ where: { id }, data });
  } else {
    await db.fAQ.create({ data });
  }
  await logAudit({ actor: actorOf(user), action: id ? "faq.updated" : "faq.created", entity: "FAQ", entityId: id });
  touch();
  return { ok: true, message: "FAQ saved" };
}

export async function deleteFaqAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.content);
  const faqId = str(fd, "faqId");
  const faq = await db.fAQ.findUnique({ where: { id: faqId }, select: { id: true } });
  if (!faq) return { ok: false, message: "FAQ not found" };
  await db.fAQ.delete({ where: { id: faqId } });
  await logAudit({ actor: actorOf(user), action: "faq.deleted", entity: "FAQ", entityId: faqId });
  touch();
  return { ok: true, message: "FAQ deleted" };
}

export async function saveContentPageAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.content);
  const id = optStr(fd, "id");
  const title = str(fd, "title");
  const slug = slugify(str(fd, "slug"));
  const body = normalizeRichBody(String(fd.get("body") ?? ""));
  if (title.length < 2) return { ok: false, message: "Enter a page title" };
  if (!slug) return { ok: false, message: "Enter a URL slug (letters, numbers and dashes)" };
  if (countWords(body) < 3) return { ok: false, message: "Enter the page content using the rich-text editor" };
  const data = { title, slug, body, seoTitle: optStr(fd, "seoTitle"), seoDescription: optStr(fd, "seoDescription") };

  const clash = await db.contentPage.findUnique({ where: { slug }, select: { id: true } });
  if (clash && clash.id !== id) return { ok: false, message: `The slug "${slug}" is already used by another page` };

  if (id) {
    await db.contentPage.update({ where: { id }, data });
  } else if (clash) {
    await db.contentPage.update({ where: { id: clash.id }, data });
  } else {
    await db.contentPage.create({ data });
  }
  await logAudit({ actor: actorOf(user), action: "content_page.saved", entity: "ContentPage", entityId: id, meta: { slug } });
  touch();
  return { ok: true, message: `Page "${title}" saved` };
}

export async function deleteContentPageAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.content);
  const pageId = str(fd, "pageId");
  const page = await db.contentPage.findUnique({ where: { id: pageId }, select: { id: true, title: true } });
  if (!page) return { ok: false, message: "Page not found" };
  await db.contentPage.delete({ where: { id: pageId } });
  await logAudit({ actor: actorOf(user), action: "content_page.deleted", entity: "ContentPage", entityId: pageId, meta: { title: page.title } });
  touch();
  return { ok: true, message: `Deleted "${page.title}" — built-in fallback content will be shown if one exists` };
}

export async function saveBannerAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.content);
  const id = optStr(fd, "id");
  const title = str(fd, "title");
  const imageUrl = str(fd, "imageUrl");
  const placementRaw = str(fd, "placement") || "HERO";
  const placement = (["HERO", "STRIP", "CATEGORY"].includes(placementRaw) ? placementRaw : "HERO") as "HERO" | "STRIP" | "CATEGORY";
  const startsAt = dateOrNull(fd, "startsAt");
  const endsAt = dateOrNull(fd, "endsAt");
  if (title.length < 2) return { ok: false, message: "Enter a banner title" };
  if (!imageUrl) return { ok: false, message: "Enter the banner image URL" };
  if (startsAt && endsAt && endsAt <= startsAt) return { ok: false, message: "The end date must be after the start date" };

  const data = {
    title,
    subtitle: optStr(fd, "subtitle"),
    imageUrl,
    linkUrl: optStr(fd, "linkUrl"),
    ctaText: optStr(fd, "ctaText"),
    placement,
    sortOrder: Math.floor(numOrNull(fd, "sortOrder") ?? 0),
    active: bool(fd, "active"),
    startsAt,
    endsAt,
  };

  if (id) {
    const existing = await db.banner.findUnique({ where: { id }, select: { id: true } });
    if (!existing) return { ok: false, message: "Banner not found" };
    await db.banner.update({ where: { id }, data });
    await logAudit({ actor: actorOf(user), action: "banner.updated", entity: "Banner", entityId: id, meta: { title, placement } });
    touch();
    return { ok: true, message: "Banner saved" };
  }

  const created = await db.banner.create({ data });
  await logAudit({ actor: actorOf(user), action: "banner.created", entity: "Banner", entityId: created.id, meta: { title, placement } });
  touch();
  return { ok: true, message: "Banner added" };
}

export async function toggleBannerAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.content);
  const bannerId = str(fd, "bannerId");
  const active = bool(fd, "active");
  const banner = await db.banner.findUnique({ where: { id: bannerId }, select: { id: true, title: true } });
  if (!banner) return { ok: false, message: "Banner not found" };
  await db.banner.update({ where: { id: bannerId }, data: { active } });
  await logAudit({ actor: actorOf(user), action: "banner.toggled", entity: "Banner", entityId: bannerId, meta: { active } });
  touch();
  return { ok: true, message: `Banner ${active ? "activated" : "deactivated"}` };
}

export async function deleteBannerAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.content);
  const bannerId = str(fd, "bannerId");
  const banner = await db.banner.findUnique({ where: { id: bannerId }, select: { id: true, title: true } });
  if (!banner) return { ok: false, message: "Banner not found" };
  await db.banner.delete({ where: { id: bannerId } });
  await logAudit({ actor: actorOf(user), action: "banner.deleted", entity: "Banner", entityId: bannerId, meta: { title: banner.title } });
  touch();
  return { ok: true, message: `Deleted banner "${banner.title}"` };
}

// ─── Newsletter subscribers ──────────────────────────────────────────────────

export async function addSubscriberAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.content);
  const email = str(fd, "email").toLowerCase();
  const phoneRaw = optStr(fd, "phone");
  if (email.length > 160 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Enter a valid email address" };
  let phone: string | null = null;
  if (phoneRaw) {
    phone = normalizeKenyanPhone(phoneRaw);
    if (!phone) return { ok: false, message: "Enter a valid Kenyan phone number or leave it blank" };
  }

  const existing = await db.newsletterSubscriber.findUnique({ where: { email } });
  if (existing) {
    if (!existing.unsubscribedAt) return { ok: false, message: `${email} is already subscribed` };
    await db.newsletterSubscriber.update({ where: { id: existing.id }, data: { unsubscribedAt: null, phone: phone ?? existing.phone, source: "admin" } });
    await logAudit({ actor: actorOf(user), action: "newsletter.resubscribed", entity: "NewsletterSubscriber", entityId: existing.id, meta: { email } });
    touch();
    return { ok: true, message: `${email} was resubscribed` };
  }

  const created = await db.newsletterSubscriber.create({ data: { email, phone, source: "admin" } });
  await logAudit({ actor: actorOf(user), action: "newsletter.added", entity: "NewsletterSubscriber", entityId: created.id, meta: { email } });
  touch();
  return { ok: true, message: `${email} added to the newsletter list` };
}

export async function updateSubscriberAction(fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.content);
  const subscriberId = str(fd, "subscriberId");
  const action = str(fd, "action");
  const subscriber = await db.newsletterSubscriber.findUnique({ where: { id: subscriberId }, select: { id: true, email: true, unsubscribedAt: true } });
  if (!subscriber) return { ok: false, message: "Subscriber not found" };

  if (action === "UNSUBSCRIBE" || action === "RESUBSCRIBE") {
    const unsubscribed = action === "UNSUBSCRIBE";
    await db.newsletterSubscriber.update({ where: { id: subscriberId }, data: { unsubscribedAt: unsubscribed ? new Date() : null } });
    await logAudit({
      actor: actorOf(user),
      action: unsubscribed ? "newsletter.unsubscribed" : "newsletter.resubscribed",
      entity: "NewsletterSubscriber",
      entityId: subscriberId,
      meta: { email: subscriber.email },
    });
    touch();
    return { ok: true, message: unsubscribed ? `${subscriber.email} unsubscribed` : `${subscriber.email} resubscribed` };
  }
  if (action === "DELETE") {
    await db.newsletterSubscriber.delete({ where: { id: subscriberId } });
    await logAudit({ actor: actorOf(user), action: "newsletter.deleted", entity: "NewsletterSubscriber", entityId: subscriberId, meta: { email: subscriber.email } });
    touch();
    return { ok: true, message: `Removed ${subscriber.email}` };
  }
  return { ok: false, message: "Unknown subscriber action" };
}

// ─── Store settings ──────────────────────────────────────────────────────────

export async function saveSettingsAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const user = await requireRole(ROLES.admin);
  const current = await getSettings();
  const kes = (k: string, fallback: number) => {
    const v = kesToCents(fd, k);
    return v === null ? fallback : v;
  };
  const n = (k: string, fallback: number) => {
    const v = numOrNull(fd, k);
    return v === null ? fallback : v;
  };

  const next: StoreSettings = {
    whatsappNumber: normalizeWhatsAppNumber(str(fd, "whatsappNumber")) || current.whatsappNumber,
    supportPhone: str(fd, "supportPhone") || current.supportPhone,
    supportEmail: str(fd, "supportEmail").toLowerCase() || current.supportEmail,
    codEnabled: bool(fd, "codEnabled"),
    codMaxCents: Math.max(0, kes("codMaxKes", current.codMaxCents)),
    codHighRiskCents: Math.max(0, kes("codHighRiskKes", current.codHighRiskCents)),
    lipaMdogoEnabled: bool(fd, "lipaMdogoEnabled"),
    lipaMdogoDepositPct: Math.min(90, Math.max(10, Math.round(n("lipaMdogoDepositPct", current.lipaMdogoDepositPct)))),
    lipaMdogoInterestPct: Math.min(100, Math.max(0, Math.round(n("lipaMdogoInterestPct", current.lipaMdogoInterestPct)))),
    lipaMdogoMaxCents: Math.max(0, kes("lipaMdogoMaxKes", current.lipaMdogoMaxCents)),
    returnWindowDays: Math.max(0, Math.floor(n("returnWindowDays", current.returnWindowDays))),
    resellerMinPayoutCents: Math.max(0, kes("resellerMinPayoutKes", current.resellerMinPayoutCents)),
    welcomeDiscountPct: Math.min(90, Math.max(0, n("welcomeDiscountPct", current.welcomeDiscountPct))),
    welcomeMinSubtotalCents: Math.max(0, kes("welcomeMinSubtotalKes", current.welcomeMinSubtotalCents)),
    welcomeMaxDiscountCents: Math.max(0, kes("welcomeMaxDiscountKes", current.welcomeMaxDiscountCents)),
    welcomeCouponDays: Math.max(1, Math.min(365, Math.floor(n("welcomeCouponDays", current.welcomeCouponDays)))),
    referralEnabled: bool(fd, "referralEnabled"),
    referralFriendDiscountPct: Math.min(90, Math.max(0, n("referralFriendDiscountPct", current.referralFriendDiscountPct))),
    referralRewardCents: Math.max(0, kes("referralRewardKes", current.referralRewardCents)),
    referralRewardMinSpendCents: Math.max(0, kes("referralRewardMinSpendKes", current.referralRewardMinSpendCents)),
    referralRewardExpiryDays: Math.max(1, Math.min(365, Math.floor(n("referralRewardExpiryDays", current.referralRewardExpiryDays)))),
    pointsPerKes100: Math.max(0, n("pointsPerKes100", current.pointsPerKes100)),
    loyaltyPointValueCents: Math.max(0, kes("loyaltyPointValueKes", current.loyaltyPointValueCents)),
    loyaltyMaxRedeemPct: Math.min(100, Math.max(0, n("loyaltyMaxRedeemPct", current.loyaltyMaxRedeemPct))),
    tierPlusCents: Math.max(0, kes("tierPlusKes", current.tierPlusCents)),
    tierVipCents: Math.max(0, kes("tierVipKes", current.tierVipCents)),
    plusEarnMultiplier: Math.max(1, n("plusEarnMultiplier", current.plusEarnMultiplier)),
    vipEarnMultiplier: Math.max(1, n("vipEarnMultiplier", current.vipEarnMultiplier)),
    defaultResellerCommissionPct: Math.min(50, Math.max(0, n("defaultResellerCommissionPct", current.defaultResellerCommissionPct))),
    paymentFeePct: Math.min(20, Math.max(0, n("paymentFeePct", current.paymentFeePct))),
    deliverySubsidyCents: Math.max(0, kes("deliverySubsidyKes", current.deliverySubsidyCents)),
    lowMarginPct: Math.min(90, Math.max(0, n("lowMarginPct", current.lowMarginPct))),
    freeDeliveryThresholdCents: Math.max(0, kes("freeDeliveryThresholdKes", current.freeDeliveryThresholdCents)),
    supplierFulfilmentDeadlineHours: Math.max(1, Math.floor(n("supplierFulfilmentDeadlineHours", current.supplierFulfilmentDeadlineHours))),
    autoApproveReviews: bool(fd, "autoApproveReviews"),
    resellerCookieDays: Math.max(1, Math.min(365, Math.floor(n("resellerCookieDays", current.resellerCookieDays)))),
    heroAutoplay: bool(fd, "heroAutoplay"),
  };

  if (next.tierVipCents < next.tierPlusCents) return { ok: false, message: "VIP tier threshold must be greater than or equal to the PLUS tier threshold" };
  if (next.codHighRiskCents > next.codMaxCents) return { ok: false, message: "High-risk COD threshold cannot exceed the maximum COD order value" };

  await updateSettings(next);
  await logAudit({ actor: actorOf(user), action: "settings.updated", entity: "Setting", entityId: "store", meta: { ...next } });
  touch();
  return { ok: true, message: "Store settings saved" };
}

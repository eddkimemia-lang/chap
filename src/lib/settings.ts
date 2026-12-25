import { cache } from "react";
import { db } from "./db";
import { cachedTtl, invalidateTtl } from "./ttl-cache";
import { getMpesaAvailability, getMpesaConfig } from "@/modules/payments/mpesa";

export type StoreSettings = {
  whatsappNumber: string;
  supportPhone: string;
  supportEmail: string;
  codEnabled: boolean;
  codMaxCents: number;
  codHighRiskCents: number;
  /** Lipa Mdogo Mdogo (pay-small-small weekly installments). */
  lipaMdogoEnabled: boolean;
  lipaMdogoDepositPct: number;
  /** Flat interest (%) charged on the financed balance after the deposit. */
  lipaMdogoInterestPct: number;
  lipaMdogoMaxCents: number;
  returnWindowDays: number;
  resellerMinPayoutCents: number;
  /** New-account welcome discount and customer referral rewards. */
  welcomeDiscountPct: number;
  welcomeMinSubtotalCents: number;
  welcomeMaxDiscountCents: number;
  welcomeCouponDays: number;
  referralEnabled: boolean;
  referralFriendDiscountPct: number;
  referralRewardCents: number;
  referralRewardMinSpendCents: number;
  referralRewardExpiryDays: number;
  pointsPerKes100: number;
  loyaltyPointValueCents: number;
  loyaltyMaxRedeemPct: number;
  tierPlusCents: number;
  tierVipCents: number;
  plusEarnMultiplier: number;
  vipEarnMultiplier: number;
  defaultResellerCommissionPct: number;
  paymentFeePct: number;
  deliverySubsidyCents: number;
  lowMarginPct: number;
  freeDeliveryThresholdCents: number;
  supplierFulfilmentDeadlineHours: number;
  autoApproveReviews: boolean;
  resellerCookieDays: number;
  heroAutoplay: boolean;
};

export const DEFAULT_SETTINGS: StoreSettings = {
  whatsappNumber: "254729396174",
  supportPhone: "+254 729 396 174",
  supportEmail: "support@chap.co.ke",
  codEnabled: true,
  codMaxCents: 5_000_000, // KES 50,000
  codHighRiskCents: 1_500_000, // KES 15,000 → phone confirmation required
  lipaMdogoEnabled: true,
  lipaMdogoDepositPct: 30, // 30% deposit today, balance weekly
  lipaMdogoInterestPct: 10, // 10% flat interest on the financed balance
  lipaMdogoMaxCents: 30_000_000, // KES 300,000 max order value on a plan
  returnWindowDays: 7,
  resellerMinPayoutCents: 100_000, // KES 1,000
  welcomeDiscountPct: 10,
  welcomeMinSubtotalCents: 200_000, // KES 2,000 minimum spend
  welcomeMaxDiscountCents: 100_000, // KES 1,000 maximum discount
  welcomeCouponDays: 30,
  referralEnabled: true,
  referralFriendDiscountPct: 15,
  referralRewardCents: 50_000, // KES 500 for the referrer
  referralRewardMinSpendCents: 200_000, // KES 2,000 minimum spend on reward coupon
  referralRewardExpiryDays: 60,
  pointsPerKes100: 1,
  loyaltyPointValueCents: 100, // 1 point = KES 1
  loyaltyMaxRedeemPct: 20,
  tierPlusCents: 5_000_000, // KES 50,000 lifetime spend
  tierVipCents: 20_000_000, // KES 200,000 lifetime spend
  plusEarnMultiplier: 1.25,
  vipEarnMultiplier: 1.5,
  defaultResellerCommissionPct: 4,
  paymentFeePct: 1.5,
  deliverySubsidyCents: 0,
  lowMarginPct: 8,
  freeDeliveryThresholdCents: 0, // disabled when 0
  supplierFulfilmentDeadlineHours: 48,
  autoApproveReviews: false,
  resellerCookieDays: 30,
  heroAutoplay: true,
};

const SETTINGS_KEY = "store";
const SETTINGS_CACHE_KEY = "settings:store";
const SETTINGS_TTL_MS = 30_000;

async function loadSettings(): Promise<StoreSettings> {
  const row = await db.setting.findUnique({ where: { key: SETTINGS_KEY } });
  if (!row) return DEFAULT_SETTINGS;
  return { ...DEFAULT_SETTINGS, ...(row.value as Partial<StoreSettings>) };
}

/**
 * Store settings. Cached for 30s across requests (shared by page, header, footer and floating
 * widgets) and de-duplicated per request via React.cache().
 */
export const getSettings = cache(async (): Promise<StoreSettings> => {
  try {
    return await cachedTtl(SETTINGS_CACHE_KEY, SETTINGS_TTL_MS, loadSettings);
  } catch {
    return DEFAULT_SETTINGS;
  }
});

export async function updateSettings(patch: Partial<StoreSettings>): Promise<StoreSettings> {
  // Read the latest stored value (not a possibly-stale cached copy) before merging the patch.
  const current = await loadSettings().catch(() => DEFAULT_SETTINGS);
  const next = { ...current, ...patch };
  await db.setting.upsert({
    where: { key: SETTINGS_KEY },
    create: { key: SETTINGS_KEY, value: next },
    update: { value: next },
  });
  invalidateTtl("settings:");
  return next;
}

/** Integration configuration status derived from environment variables. */
export function getIntegrationStatus() {
  const e = process.env;
  const mpesaCfg = getMpesaConfig();
  const mpesaAvailability = getMpesaAvailability();
  return {
    mpesa: {
      /** Daraja credentials are present (consumer key/secret, shortcode, passkey). */
      configured: mpesaCfg.configured,
      /** A callback base URL is available (MPESA_CALLBACK_BASE or APP_URL). */
      callbackConfigured: !!mpesaCfg.callbackBase,
      /** Live Daraja is ready to take real payments. */
      live: mpesaAvailability.live,
      /** Local simulator is active — payments work end-to-end without moving money. */
      simulated: mpesaAvailability.simulated,
      /** M-Pesa can be offered to customers (live or simulator). */
      enabled: mpesaAvailability.enabled,
      env: mpesaCfg.env,
      shortcode: mpesaCfg.shortcode ? maskSecret(mpesaCfg.shortcode) : null,
      tillNumber: mpesaCfg.tillNumber ? maskSecret(mpesaCfg.tillNumber) : null,
      /** Buy Goods (Till) when MPESA_TILL_NUMBER is set, otherwise Paybill. */
      mode: mpesaCfg.tillNumber ? ("Buy Goods / Till" as const) : ("Paybill" as const),
    },
    smtp: { configured: !!(e.SMTP_HOST && e.SMTP_USER && e.SMTP_PASSWORD), host: e.SMTP_HOST ?? null },
    sms: { configured: !!(e.AT_USERNAME && e.AT_API_KEY), provider: "Africa's Talking" },
    whatsapp: { configured: !!(e.WHATSAPP_PHONE_NUMBER_ID && e.WHATSAPP_ACCESS_TOKEN), provider: "Meta WhatsApp Cloud API" },
    storage: {
      configured: true,
      provider: e.S3_BUCKET ? `S3 (${e.S3_BUCKET})` : "CHAP media library",
    },
    cron: { configured: !!e.CRON_SECRET },
  };
}

function maskSecret(s: string): string {
  if (s.length <= 4) return "••••";
  return s.slice(0, 2) + "••••" + s.slice(-2);
}

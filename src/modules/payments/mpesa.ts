/**
 * Safaricom Daraja — M-Pesa STK Push (Lipa na M-Pesa Online) client.
 *
 * Credentials come exclusively from environment variables (see .env.example).
 * Nothing here marks an order as paid: payment confirmation only happens in
 * the server-side callback handler after Safaricom confirms the transaction.
 */

import { siteUrl } from "@/lib/seo";

export type MpesaConfig = {
  configured: boolean;
  env: "sandbox" | "production";
  baseUrl: string;
  consumerKey: string;
  consumerSecret: string;
  /** Business shortcode (also used with the passkey to build the STK password). */
  shortcode: string;
  /** Buy Goods till number (PartyB). Empty = Paybill using the shortcode. */
  tillNumber: string;
  passkey: string;
  callbackBase: string;
};

export function getMpesaConfig(): MpesaConfig {
  const env = process.env.MPESA_ENV === "production" ? "production" : "sandbox";
  const consumerKey = (process.env.MPESA_CONSUMER_KEY ?? "").trim();
  const consumerSecret = (process.env.MPESA_CONSUMER_SECRET ?? "").trim();
  const shortcode = (process.env.MPESA_SHORTCODE ?? "").trim();
  const tillNumber = (process.env.MPESA_TILL_NUMBER ?? "").trim();
  const passkey = (process.env.MPESA_PASSKEY ?? "").trim();
  const callbackBase = ((process.env.MPESA_CALLBACK_BASE ?? "").trim() || siteUrl()).replace(/\/$/, "");
  return {
    configured: !!(consumerKey && consumerSecret && shortcode && passkey),
    env,
    baseUrl: env === "production" ? "https://api.safaricom.co.ke" : "https://sandbox.safaricom.co.ke",
    consumerKey,
    consumerSecret,
    shortcode,
    tillNumber,
    passkey,
    callbackBase,
  };
}

export type MpesaTransaction = {
  transactionType: "CustomerBuyGoodsOnline" | "CustomerPayBillOnline";
  partyB: string;
};

/**
 * Daraja STK Push transaction routing:
 * - Buy Goods (Till): `TransactionType = CustomerBuyGoodsOnline`, `PartyB = till`,
 *   while `BusinessShortCode` (and the password) stay on the business shortcode.
 * - Paybill (no till configured): `CustomerPayBillOnline` with `PartyB = shortcode`.
 */
export function getMpesaTransaction(cfg: Pick<MpesaConfig, "shortcode" | "tillNumber">): MpesaTransaction {
  const till = cfg.tillNumber.trim();
  if (till) return { transactionType: "CustomerBuyGoodsOnline", partyB: till };
  return { transactionType: "CustomerPayBillOnline", partyB: cfg.shortcode };
}

export type MpesaAvailability = {
  /** Real Safaricom Daraja credentials (plus a callback base URL) are ready. */
  live: boolean;
  /** Payments are being simulated locally — no real money moves. */
  simulated: boolean;
  /** Either live or simulated: M-Pesa can be offered to customers. */
  enabled: boolean;
  callbackBase: string;
};

/** Prefix used by the local simulator for checkout/merchant request IDs. */
export const MPESA_SIM_PREFIX = "SIM-";

export function isSimulatedCheckoutId(id: string | null | undefined): boolean {
  return !!id && id.startsWith(MPESA_SIM_PREFIX);
}

/**
 * Whether the local M-Pesa simulator should handle payments.
 * - `MPESA_SIMULATOR=1` forces it on (useful for testing/demos).
 * - `MPESA_SIMULATOR=0` forces it off.
 * - Unset: enabled automatically in development when Daraja is not configured,
 *   so the full checkout → STK prompt → confirmation flow works out of the box.
 *   Production never simulates unless explicitly switched on.
 */
export function isMpesaSimulatorOn(): boolean {
  const flag = (process.env.MPESA_SIMULATOR ?? "").trim().toLowerCase();
  if (["1", "true", "on", "yes"].includes(flag)) return true;
  if (["0", "false", "off", "no"].includes(flag)) return false;
  return process.env.NODE_ENV !== "production" && !getMpesaConfig().configured;
}

export function getMpesaAvailability(): MpesaAvailability {
  const cfg = getMpesaConfig();
  const simulated = isMpesaSimulatorOn();
  const live = !simulated && cfg.configured && !!cfg.callbackBase;
  return { live, simulated, enabled: live || simulated, callbackBase: cfg.callbackBase };
}

/** Daraja timestamp: YYYYMMDDHHMMSS (East Africa Time = UTC+3). */
export function mpesaTimestamp(date: Date = new Date()): string {
  const eat = new Date(date.getTime() + 3 * 60 * 60 * 1000);
  const p = (n: number) => String(n).padStart(2, "0");
  return `${eat.getUTCFullYear()}${p(eat.getUTCMonth() + 1)}${p(eat.getUTCDate())}${p(eat.getUTCHours())}${p(eat.getUTCMinutes())}${p(eat.getUTCSeconds())}`;
}

/** STK password = Base64(Shortcode + Passkey + Timestamp). */
export function mpesaPassword(shortcode: string, passkey: string, timestamp: string): string {
  return Buffer.from(`${shortcode}${passkey}${timestamp}`).toString("base64");
}

/** Normalise a Kenyan phone number to the 2547XXXXXXXX / 2541XXXXXXXX format Daraja requires. */
export function normalizeMpesaPhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  if (/^0[17]\d{8}$/.test(digits)) return "254" + digits.slice(1);
  if (/^254[17]\d{8}$/.test(digits)) return digits;
  if (/^[17]\d{8}$/.test(digits)) return "254" + digits;
  return null;
}

// ─── OAuth ───────────────────────────────────────────────────────────────────

let tokenCache: { token: string; expiresAt: number; key: string } | null = null;

export async function getMpesaToken(force = false): Promise<{ ok: true; token: string } | { ok: false; error: string }> {
  const cfg = getMpesaConfig();
  if (!cfg.configured) return { ok: false, error: "M-Pesa credentials are not configured" };
  const cacheKey = `${cfg.env}:${cfg.consumerKey}`;
  if (!force && tokenCache && tokenCache.key === cacheKey && tokenCache.expiresAt > Date.now() + 30_000) {
    return { ok: true, token: tokenCache.token };
  }
  try {
    const auth = Buffer.from(`${cfg.consumerKey}:${cfg.consumerSecret}`).toString("base64");
    const res = await fetch(`${cfg.baseUrl}/oauth/v1/generate?grant_type=client_credentials`, {
      headers: { Authorization: `Basic ${auth}` },
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as { access_token?: string; errorMessage?: string; error?: string };
    if (!res.ok || !data.access_token) {
      return { ok: false, error: data.errorMessage || data.error || `Daraja OAuth failed (HTTP ${res.status})` };
    }
    tokenCache = { token: data.access_token, expiresAt: Date.now() + 55 * 60 * 1000, key: cacheKey };
    return { ok: true, token: data.access_token };
  } catch (err) {
    return { ok: false, error: `Could not reach Safaricom Daraja: ${(err as Error).message}` };
  }
}

// ─── STK Push ────────────────────────────────────────────────────────────────

export type StkPushResult =
  | { ok: true; merchantRequestId: string; checkoutRequestId: string; customerMessage: string }
  | { ok: false; error: string };

export async function stkPush(params: {
  amountKes: number;
  phone: string;
  accountReference: string;
  description: string;
  callbackUrl?: string;
}): Promise<StkPushResult> {
  const cfg = getMpesaConfig();
  if (!cfg.configured) return { ok: false, error: "M-Pesa credentials are not configured" };
  const phone = normalizeMpesaPhone(params.phone);
  if (!phone) return { ok: false, error: "Enter a valid Safaricom number (07XX XXX XXX or 01XX XXX XXX)" };
  if (!cfg.callbackBase) return { ok: false, error: "MPESA_CALLBACK_BASE (public HTTPS URL) is not configured" };

  const tokenRes = await getMpesaToken();
  if (!tokenRes.ok) return tokenRes;

  const timestamp = mpesaTimestamp();
  const password = mpesaPassword(cfg.shortcode, cfg.passkey, timestamp);
  const callbackUrl = params.callbackUrl ?? `${cfg.callbackBase}/api/mpesa/callback`;
  const tx = getMpesaTransaction(cfg);

  try {
    const res = await fetch(`${cfg.baseUrl}/mpesa/stkpush/v1/processrequest`, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${tokenRes.token}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        BusinessShortCode: cfg.shortcode,
        Password: password,
        Timestamp: timestamp,
        TransactionType: tx.transactionType,
        Amount: Math.round(params.amountKes),
        PartyA: phone,
        PartyB: tx.partyB,
        PhoneNumber: phone,
        CallBackURL: callbackUrl,
        AccountReference: params.accountReference.slice(0, 12),
        TransactionDesc: params.description.slice(0, 13),
      }),
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as {
      MerchantRequestID?: string;
      CheckoutRequestID?: string;
      ResponseCode?: string;
      ResponseDescription?: string;
      CustomerMessage?: string;
      errorMessage?: string;
      errorCode?: string;
      requestId?: string;
    };
    if (data.ResponseCode === "0" && data.CheckoutRequestID && data.MerchantRequestID) {
      return {
        ok: true,
        merchantRequestId: data.MerchantRequestID,
        checkoutRequestId: data.CheckoutRequestID,
        customerMessage: data.CustomerMessage ?? "STK push sent — enter your M-Pesa PIN to complete payment",
      };
    }
    return {
      ok: false,
      error: data.errorMessage || data.ResponseDescription || data.CustomerMessage || `STK Push failed (HTTP ${res.status})`,
    };
  } catch (err) {
    return { ok: false, error: `Could not reach Safaricom Daraja: ${(err as Error).message}` };
  }
}

// ─── STK Query (reconciliation helper) ───────────────────────────────────────

export async function stkQuery(checkoutRequestId: string): Promise<{ ok: true; resultCode: number; resultDesc: string } | { ok: false; error: string }> {
  const cfg = getMpesaConfig();
  if (!cfg.configured) return { ok: false, error: "M-Pesa credentials are not configured" };
  const tokenRes = await getMpesaToken();
  if (!tokenRes.ok) return tokenRes;
  const timestamp = mpesaTimestamp();
  const password = mpesaPassword(cfg.shortcode, cfg.passkey, timestamp);
  try {
    const res = await fetch(`${cfg.baseUrl}/mpesa/stkpushquery/v1/query`, {
      method: "POST",
      headers: { Authorization: `Bearer ${tokenRes.token}`, "Content-Type": "application/json" },
      body: JSON.stringify({
        BusinessShortCode: cfg.shortcode,
        Password: password,
        Timestamp: timestamp,
        CheckoutRequestID: checkoutRequestId,
      }),
      cache: "no-store",
    });
    const data = (await res.json().catch(() => ({}))) as { ResultCode?: string | number; ResultDesc?: string; errorMessage?: string };
    if (data.ResultCode === undefined || data.ResultCode === null) {
      return { ok: false, error: data.errorMessage || "No result returned by Daraja" };
    }
    return { ok: true, resultCode: Number(data.ResultCode), resultDesc: data.ResultDesc ?? "" };
  } catch (err) {
    return { ok: false, error: `Could not reach Safaricom Daraja: ${(err as Error).message}` };
  }
}

// ─── Callback parsing ────────────────────────────────────────────────────────

export type ParsedStkCallback = {
  merchantRequestId: string;
  checkoutRequestId: string;
  resultCode: number;
  resultDesc: string;
  amount: number | null;
  receipt: string | null;
  phone: string | null;
  transactionDate: string | null;
};

type CallbackItem = { Name?: string; Value?: string | number };

/** Parse the Daraja STK callback payload into a flat structure. Returns null if malformed. */
export function parseStkCallback(payload: unknown): ParsedStkCallback | null {
  const cb = (payload as { Body?: { stkCallback?: Record<string, unknown> } })?.Body?.stkCallback;
  if (!cb || typeof cb !== "object") return null;
  const checkoutRequestId = cb.CheckoutRequestID;
  const merchantRequestId = cb.MerchantRequestID;
  const resultCode = cb.ResultCode;
  if (typeof checkoutRequestId !== "string" || typeof merchantRequestId !== "string" || typeof resultCode !== "number") {
    return null;
  }
  const meta = (cb.CallbackMetadata as { Item?: CallbackItem[] } | undefined)?.Item ?? [];
  const get = (name: string) => meta.find((i) => i.Name === name)?.Value;
  const amountRaw = get("Amount");
  return {
    merchantRequestId,
    checkoutRequestId,
    resultCode,
    resultDesc: typeof cb.ResultDesc === "string" ? cb.ResultDesc : "",
    amount: amountRaw !== undefined && amountRaw !== null ? Number(amountRaw) : null,
    receipt: get("MpesaReceiptNumber") !== undefined ? String(get("MpesaReceiptNumber")) : null,
    phone: get("PhoneNumber") !== undefined ? String(get("PhoneNumber")) : null,
    transactionDate: get("TransactionDate") !== undefined ? String(get("TransactionDate")) : null,
  };
}

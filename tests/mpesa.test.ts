import { afterEach, describe, expect, it } from "vitest";
import {
  getMpesaAvailability,
  getMpesaConfig,
  getMpesaTransaction,
  mpesaPassword,
  mpesaTimestamp,
  normalizeMpesaPhone,
  parseStkCallback,
} from "@/modules/payments/mpesa";

const ENV_KEYS = [
  "MPESA_ENV",
  "MPESA_CONSUMER_KEY",
  "MPESA_CONSUMER_SECRET",
  "MPESA_SHORTCODE",
  "MPESA_TILL_NUMBER",
  "MPESA_PASSKEY",
  "MPESA_CALLBACK_BASE",
  "MPESA_SIMULATOR",
  "APP_URL",
] as const;

const originalEnv = Object.fromEntries(ENV_KEYS.map((key) => [key, process.env[key]]));

afterEach(() => {
  for (const key of ENV_KEYS) {
    if (originalEnv[key] === undefined) delete process.env[key];
    else process.env[key] = originalEnv[key];
  }
});

describe("M-Pesa configuration", () => {
  it("reads production Daraja and Buy Goods (Till) settings from env", () => {
    process.env.MPESA_ENV = "production";
    process.env.MPESA_CONSUMER_KEY = " key ";
    process.env.MPESA_CONSUMER_SECRET = " secret ";
    process.env.MPESA_SHORTCODE = "7837109";
    process.env.MPESA_TILL_NUMBER = "1781595";
    process.env.MPESA_PASSKEY = " passkey ";
    process.env.MPESA_CALLBACK_BASE = "https://chap.example.ke/";
    delete process.env.MPESA_SIMULATOR;

    const cfg = getMpesaConfig();
    expect(cfg.configured).toBe(true);
    expect(cfg.env).toBe("production");
    expect(cfg.baseUrl).toBe("https://api.safaricom.co.ke");
    expect(cfg.consumerKey).toBe("key");
    expect(cfg.consumerSecret).toBe("secret");
    expect(cfg.shortcode).toBe("7837109");
    expect(cfg.tillNumber).toBe("1781595");
    expect(cfg.passkey).toBe("passkey");
    expect(cfg.callbackBase).toBe("https://chap.example.ke");

    const availability = getMpesaAvailability();
    expect(availability.live).toBe(true);
    expect(availability.simulated).toBe(false);
    expect(availability.enabled).toBe(true);

    const tx = getMpesaTransaction(cfg);
    expect(tx).toEqual({ transactionType: "CustomerBuyGoodsOnline", partyB: "1781595" });
    // The password must be built from the business shortcode, not the till number.
    const ts = mpesaTimestamp(new Date("2026-01-01T09:00:00Z"));
    expect(ts).toBe("20260101120000");
    expect(mpesaPassword(cfg.shortcode, cfg.passkey, ts)).toBe(Buffer.from("7837109passkey20260101120000").toString("base64"));
  });

  it("falls back to Paybill when no till number is configured", () => {
    const tx = getMpesaTransaction({ shortcode: "7837109", tillNumber: "" });
    expect(tx).toEqual({ transactionType: "CustomerPayBillOnline", partyB: "7837109" });
    expect(getMpesaTransaction({ shortcode: "7837109", tillNumber: " 1781595 " })).toEqual({
      transactionType: "CustomerBuyGoodsOnline",
      partyB: "1781595",
    });
  });

  it("treats missing credentials as unavailable for live payments", () => {
    process.env.MPESA_CONSUMER_KEY = "";
    process.env.MPESA_CONSUMER_SECRET = "";
    process.env.MPESA_SHORTCODE = "";
    process.env.MPESA_PASSKEY = "";
    process.env.MPESA_CALLBACK_BASE = "";
    delete process.env.MPESA_SIMULATOR;
    const cfg = getMpesaConfig();
    expect(cfg.configured).toBe(false);
    const availability = getMpesaAvailability();
    expect(availability.live).toBe(false);
  });
});

describe("M-Pesa helpers", () => {
  it("normalises Safaricom numbers for Daraja", () => {
    expect(normalizeMpesaPhone("0712 345 678")).toBe("254712345678");
    expect(normalizeMpesaPhone("0110 123 456")).toBe("254110123456");
    expect(normalizeMpesaPhone("+254 712 345 678")).toBe("254712345678");
    expect(normalizeMpesaPhone("712345678")).toBe("254712345678");
    expect(normalizeMpesaPhone("0812 345 678")).toBeNull();
    expect(normalizeMpesaPhone("")).toBeNull();
  });

  it("parses successful and declined STK callbacks", () => {
    const ok = parseStkCallback({
      Body: {
        stkCallback: {
          MerchantRequestID: "m-1",
          CheckoutRequestID: "c-1",
          ResultCode: 0,
          ResultDesc: "The service request is processed successfully.",
          CallbackMetadata: {
            Item: [
              { Name: "Amount", Value: 1250 },
              { Name: "MpesaReceiptNumber", Value: "SJK1AB2CD3" },
              { Name: "TransactionDate", Value: 20261222153000 },
              { Name: "PhoneNumber", Value: 254712345678 },
            ],
          },
        },
      },
    });
    expect(ok).toMatchObject({
      merchantRequestId: "m-1",
      checkoutRequestId: "c-1",
      resultCode: 0,
      amount: 1250,
      receipt: "SJK1AB2CD3",
      phone: "254712345678",
    });

    const declined = parseStkCallback({
      Body: { stkCallback: { MerchantRequestID: "m-2", CheckoutRequestID: "c-2", ResultCode: 1032, ResultDesc: "Request cancelled by user" } },
    });
    expect(declined).toMatchObject({ checkoutRequestId: "c-2", resultCode: 1032, amount: null, receipt: null });
    expect(parseStkCallback({})).toBeNull();
  });
});

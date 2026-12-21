"use server";

import { cookies, headers } from "next/headers";
import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { getClientIp, requireUser } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { normalizeKenyanPhone } from "@/lib/utils";
import type { ActionState } from "@/lib/form";
import { registerReseller } from "@/modules/resellers/service";
import { registerSupplier } from "@/modules/suppliers/service";
import { createQuoteRequest, type QuoteItemInput } from "@/modules/b2b/service";
import { QUOTE_COOKIE } from "@/lib/quote-access";

// ─── Reseller application ────────────────────────────────────────────────────

export async function resellerApplyAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser("/resellers/register");
  const fullName = String(formData.get("fullName") ?? "").trim();
  const county = String(formData.get("county") ?? "").trim();
  const phone = normalizeKenyanPhone(String(formData.get("phone") ?? ""));
  const payoutPhone = normalizeKenyanPhone(String(formData.get("payoutPhone") ?? ""));
  const referralSource = String(formData.get("referralSource") ?? "").trim() || undefined;

  if (fullName.length < 2) return { ok: false, message: "Enter your full name" };
  if (!county) return { ok: false, message: "Select your county" };
  if (!phone) return { ok: false, message: "Enter a valid Kenyan phone number" };
  if (!payoutPhone) return { ok: false, message: "Enter a valid M-Pesa number for payouts" };

  const res = await registerReseller(user.id, { fullName, phone, county, payoutPhone, referralSource });
  if (!res.ok) return { ok: false, message: res.error ?? "Could not submit application" };

  if (user.role === "CUSTOMER") {
    await db.user.update({ where: { id: user.id }, data: { role: "RESELLER", phone: user.phone ?? phone } });
  }
  revalidatePath("/reseller", "layout");
  revalidatePath("/account", "layout");
  return { ok: true, message: "Application received! Your reseller dashboard is ready — your account is pending approval, and you can start sharing your link right away." };
}

// ─── Supplier application ────────────────────────────────────────────────────

export async function supplierApplyAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const user = await requireUser("/suppliers/register");
  const businessName = String(formData.get("businessName") ?? "").trim();
  const contactPerson = String(formData.get("contactPerson") ?? "").trim();
  const phoneRaw = String(formData.get("phone") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim().toLowerCase();
  const location = String(formData.get("location") ?? "").trim();
  const regNumber = String(formData.get("regNumber") ?? "").trim() || undefined;
  const kraPin = String(formData.get("kraPin") ?? "").trim() || undefined;
  const categories = String(formData.get("categories") ?? "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);
  const capacity = Number(formData.get("capacity") ?? 0) || undefined;
  const returnPolicyDays = Number(formData.get("returnPolicyDays") ?? 7) || 7;
  const payoutMethod = formData.get("payoutMethod") === "BANK" ? "BANK" : "MPESA";
  const payoutDetails = String(formData.get("payoutDetails") ?? "").trim();
  const notes = String(formData.get("notes") ?? "").trim() || undefined;

  if (businessName.length < 2) return { ok: false, message: "Enter your registered business name" };
  if (contactPerson.length < 2) return { ok: false, message: "Enter the contact person's full name" };
  const phone = normalizeKenyanPhone(phoneRaw) ?? phoneRaw;
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return { ok: false, message: "Enter a valid business email address" };
  if (!location) return { ok: false, message: "Enter your business location (town/county)" };
  if (categories.length === 0) return { ok: false, message: "List at least one product category you supply" };
  if (payoutDetails.length < 4) return { ok: false, message: "Enter your payout details (M-Pesa number or bank account)" };

  const res = await registerSupplier(user.id, {
    businessName,
    contactPerson,
    phone,
    email,
    location,
    regNumber,
    kraPin,
    categories,
    fulfilmentCapacityPerDay: capacity,
    returnPolicyDays,
    payoutMethod,
    payoutDetails,
    notes,
  });
  if (!res.ok) return { ok: false, message: res.error ?? "Could not submit application" };

  if (user.role === "CUSTOMER") {
    await db.user.update({ where: { id: user.id }, data: { role: "SUPPLIER" } });
  }
  revalidatePath("/supplier", "layout");
  revalidatePath("/account", "layout");
  return { ok: true, message: "Application received! Your supplier portal is ready — our partnerships team will review your application and verify your account." };
}

// ─── B2B quote request ───────────────────────────────────────────────────────

export async function b2bQuoteAction(_prev: ActionState, formData: FormData): Promise<ActionState> {
  const ip = getClientIp(await headers());
  const limit = rateLimit(`b2b:${ip}`, 5, 30 * 60_000);
  if (!limit.ok) return { ok: false, message: "Too many quote requests. Please wait a few minutes and try again." };

  const businessName = String(formData.get("businessName") ?? "").trim();
  const contactName = String(formData.get("contactName") ?? "").trim();
  const email = String(formData.get("email") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const county = String(formData.get("county") ?? "").trim();
  const deliveryTown = String(formData.get("deliveryTown") ?? "").trim() || undefined;
  const notes = String(formData.get("notes") ?? "").trim() || undefined;
  const itemsRaw = String(formData.get("items") ?? "[]");

  let items: QuoteItemInput[] = [];
  try {
    const parsed = JSON.parse(itemsRaw) as unknown;
    if (Array.isArray(parsed)) {
      items = parsed
        .map((x) => x as Record<string, unknown>)
        .map((x) => ({
          productId: typeof x.productId === "string" ? x.productId : null,
          name: String(x.name ?? "").trim(),
          quantity: Math.max(1, Math.floor(Number(x.quantity ?? 1) || 1)),
          notes: typeof x.notes === "string" ? x.notes : undefined,
        }))
        .filter((x) => x.name.length > 0)
        .slice(0, 30);
    }
  } catch {
    return { ok: false, message: "Invalid item list. Please refresh the page and try again." };
  }
  if (!county) return { ok: false, message: "Select your delivery county" };

  const res = await createQuoteRequest({ businessName, contactName, email, phone, county, deliveryTown, items, notes });
  if (!res.ok || !res.quoteNumber) return { ok: false, message: res.error ?? "Could not submit quote request" };

  const store = await cookies();
  const existing = store.get(QUOTE_COOKIE)?.value?.split(",").filter(Boolean) ?? [];
  const next = [res.quoteNumber, ...existing.filter((n) => n !== res.quoteNumber)].slice(0, 10);
  store.set(QUOTE_COOKIE, next.join(","), { httpOnly: true, sameSite: "lax", secure: process.env.NODE_ENV === "production", path: "/", maxAge: 60 * 60 * 24 * 30 });

  return {
    ok: true,
    message: `Quote request ${res.quoteNumber} received! Our business team will send you a formal quotation within 1 business day. You can view and print it anytime at /b2b/quote/${res.quoteNumber}`,
  };
}

"use server";

import { headers } from "next/headers";
import { getClientIp } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { subscribeNewsletter } from "@/modules/marketing/service";

export type NewsletterState = { ok: boolean; message: string } | null;

export async function subscribeNewsletterAction(_prev: NewsletterState, formData: FormData): Promise<NewsletterState> {
  const ip = getClientIp(await headers());
  const limit = rateLimit(`newsletter:${ip}`, 5, 10 * 60_000);
  if (!limit.ok) return { ok: false, message: "Too many attempts. Please try again shortly." };
  const email = String(formData.get("email") ?? "");
  const phone = String(formData.get("phone") ?? "");
  const source = String(formData.get("source") ?? "website");
  return subscribeNewsletter({ email, phone, source });
}

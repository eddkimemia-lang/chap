"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { requireRole } from "@/lib/auth";
import { logAudit } from "@/lib/audit";
import type { ActionState } from "@/lib/form";
import { requestResellerPayout } from "@/modules/commissions/service";

async function requireReseller(nextPath = "/reseller") {
  const user = await requireRole(["RESELLER"], nextPath);
  const reseller = await db.reseller.findUnique({ where: { userId: user.id } });
  if (!reseller) redirect("/resellers/register");
  return { user, reseller };
}

export async function resellerRequestPayoutAction(_prev: ActionState, fd: FormData): Promise<ActionState> {
  const { user, reseller } = await requireReseller("/reseller/payouts");
  if (reseller.status !== "APPROVED") return { ok: false, message: "Your reseller account is pending approval. Payouts unlock once approved." };
  const raw = String(fd.get("amountKes") ?? "").trim().replace(/[, ]/g, "");
  const amount = Number(raw);
  if (!raw || !Number.isFinite(amount) || amount <= 0) return { ok: false, message: "Enter a valid payout amount in KES" };
  const amountCents = Math.round(amount * 100);
  const res = await requestResellerPayout(reseller.id, amountCents);
  if (!res.ok) return { ok: false, message: res.error ?? "Could not request payout" };
  await logAudit({ actor: user, action: "reseller.payout_requested", entity: "Payout", entityId: res.payoutId ?? null, meta: { amountCents } });
  revalidatePath("/reseller", "layout");
  return { ok: true, message: "Payout requested. Our finance team will process it to your M-Pesa number." };
}

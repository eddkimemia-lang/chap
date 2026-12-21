import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BadgeCheck, Banknote, Link2, Wallet } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { ResellerApplyForm } from "@/components/shop/PartnerForms";
import { PhotoBackdrop } from "@/components/shop/PhotoBackdrop";

export const metadata: Metadata = {
  title: "Join the CHAP Reseller Programme",
  description: "Apply to become a CHAP reseller and start earning commission sharing genuine deals across Kenya.",
  alternates: { canonical: "/resellers/register" },
};

export default async function ResellerRegisterPage() {
  const user = await requireUser("/resellers/register");
  const existing = await db.reseller.findUnique({ where: { userId: user.id }, select: { id: true } });
  if (existing) redirect("/reseller");

  const zones = await db.deliveryZone.findMany({ where: { active: true }, orderBy: { county: "asc" }, select: { county: true } });
  const counties = zones.map((z) => z.county);
  const fallbackCounties = counties.length > 0 ? counties : ["Nairobi", "Mombasa", "Kisumu", "Nakuru", "Uasin Gishu"];

  return (
    <div className="container-chap py-8 sm:py-12">
      <Link href="/resellers" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to reseller programme
      </Link>

      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_380px]">
        <div className="rounded-3xl border border-ink-100 bg-white p-6 shadow-card sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-brand-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-brand-700">
            <Link2 className="h-3.5 w-3.5" /> Reseller application
          </span>
          <h1 className="mt-3 text-2xl font-black tracking-tight text-ink-900 sm:text-3xl">Start earning with CHAP</h1>
          <p className="mt-1.5 text-sm text-ink-500">
            Signed in as <strong className="text-ink-800">{user.email}</strong>. Your application is linked to this account.
          </p>
          <div className="mt-6">
            <ResellerApplyForm counties={fallbackCounties} defaults={{ fullName: user.name, phone: user.phone ?? "" }} />
          </div>
        </div>

        <aside className="space-y-4">
          <div className="relative overflow-hidden rounded-3xl bg-ink-950 p-6 text-white shadow-pop">
            <PhotoBackdrop image="/banners/card-reseller.jpg" variant="vertical" position="object-right" />
            <div className="relative">
            <h2 className="text-base font-extrabold">What you get as a reseller</h2>
            <ul className="mt-4 space-y-3.5 text-sm text-ink-200">
              <li className="flex gap-2.5">
                <Banknote className="mt-0.5 h-4 w-4 shrink-0 text-sun-400" />
                <span>
                  <strong className="text-white">Commission on every delivered sale</strong> made through your unique link.
                </span>
              </li>
              <li className="flex gap-2.5">
                <Wallet className="mt-0.5 h-4 w-4 shrink-0 text-sun-400" />
                <span>
                  <strong className="text-white">M-Pesa payouts</strong> once your available balance meets the minimum threshold.
                </span>
              </li>
              <li className="flex gap-2.5">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-sun-400" />
                <span>
                  <strong className="text-white">Ready-made share tools</strong> — product links, deal links and your dashboard with live stats.
                </span>
              </li>
            </ul>
            </div>
          </div>
          <div className="rounded-2xl border border-ink-100 bg-white p-5 text-xs leading-relaxed text-ink-500 shadow-card">
            By joining you agree to promote CHAP honestly — no spam, no misleading claims, no self-referrals and no bidding on CHAP branded search
            terms. We may suspend accounts that break these rules. See our{" "}
            <Link href="/terms" className="font-bold text-brand-600 hover:underline">
              terms of service
            </Link>
            .
          </div>
        </aside>
      </div>
    </div>
  );
}

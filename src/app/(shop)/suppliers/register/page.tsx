import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { ArrowLeft, BadgeCheck, HandCoins, ShieldCheck } from "lucide-react";
import { requireUser } from "@/lib/auth";
import { db } from "@/lib/db";
import { SupplierApplyForm } from "@/components/shop/PartnerForms";
import { PhotoBackdrop } from "@/components/shop/PhotoBackdrop";

export const metadata: Metadata = {
  title: "Apply to Sell on CHAP — Supplier Registration",
  description: "Register your business as a CHAP marketplace supplier and start selling to customers across Kenya.",
  alternates: { canonical: "/suppliers/register" },
};

export default async function SupplierRegisterPage() {
  const user = await requireUser("/suppliers/register");
  const existing = await db.supplier.findUnique({ where: { userId: user.id }, select: { id: true } });
  if (existing) redirect("/supplier");

  return (
    <div className="container-chap py-8 sm:py-12">
      <Link href="/suppliers" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to supplier programme
      </Link>

      <div className="mt-4 grid gap-8 lg:grid-cols-[1fr_360px]">
        <div className="rounded-3xl border border-ink-100 bg-white p-6 shadow-card sm:p-8">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-3 py-1 text-[11px] font-extrabold uppercase tracking-widest text-emerald-700">
            <BadgeCheck className="h-3.5 w-3.5" /> Supplier application
          </span>
          <h1 className="mt-3 text-2xl font-black tracking-tight text-ink-900 sm:text-3xl">Apply to sell on CHAP</h1>
          <p className="mt-1.5 text-sm text-ink-500">
            Signed in as <strong className="text-ink-800">{user.email}</strong>. Your application is linked to this account.
          </p>
          <div className="mt-6">
            <SupplierApplyForm
              defaults={{
                contactPerson: user.name,
                email: user.email,
                phone: user.phone ?? "",
              }}
            />
          </div>
        </div>

        <aside className="space-y-4">
          <div className="relative overflow-hidden rounded-3xl bg-ink-950 p-6 text-white shadow-pop">
            <PhotoBackdrop image="/banners/card-supplier.jpg" variant="vertical" position="object-right" />
            <div className="relative">
            <h2 className="text-base font-extrabold">Why partner with CHAP?</h2>
            <ul className="mt-4 space-y-3.5 text-sm text-ink-200">
              <li className="flex gap-2.5">
                <HandCoins className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                <span>
                  <strong className="text-white">No listing fees.</strong> You only pay the agreed marketplace fee when an order is delivered.
                </span>
              </li>
              <li className="flex gap-2.5">
                <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                <span>
                  <strong className="text-white">Wholesale prices stay private.</strong> Customers only see the retail price set by CHAP.
                </span>
              </li>
              <li className="flex gap-2.5">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-emerald-300" />
                <span>
                  <strong className="text-white">You stay in control.</strong> Approve stock levels and fulfil orders from your own dashboard.
                </span>
              </li>
            </ul>
            </div>
          </div>
          <div className="rounded-2xl border border-ink-100 bg-white p-5 text-xs leading-relaxed text-ink-500 shadow-card">
            By applying you confirm the information provided is accurate and agree to CHAP&apos;s marketplace terms, including product authenticity,
            fulfilment deadlines and returns handling. See our{" "}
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

import Link from "next/link";
import { ArrowLeft, Info } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { getSettings } from "@/lib/settings";
import { saveProductAction } from "@/app/actions/admin";
import { productFormFields } from "@/lib/admin-forms";
import { PageHeader, Notice } from "@/components/ui/Misc";
import { SchemaForm } from "@/components/ui/SchemaForm";

export const metadata = { title: "New product" };

export default async function NewProductPage() {
  await requireRole(STAFF_ROLES, "/admin/products/new");
  const [categories, suppliers, settings] = await Promise.all([
    db.category.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { parent: { select: { name: true } } } }),
    db.supplier.findMany({ where: { status: "APPROVED" }, orderBy: { businessName: "asc" }, select: { id: true, businessName: true } }),
    getSettings(),
  ]);

  const fields = productFormFields({
    categories: categories.map((c) => ({ id: c.id, name: c.parent ? `${c.parent.name} / ${c.name}` : c.name })),
    suppliers,
  });

  return (
    <div className="space-y-5">
      <Link href="/admin/products" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> All products
      </Link>
      <PageHeader title="New product" description="Create a product for CHAP-owned stock or supplier dropshipping. Pricing below the profit floor is blocked unless a Super Admin explicitly approves it." />

      <div className="grid gap-6 xl:grid-cols-[1fr_320px]">
        <section className="card p-5 sm:p-6">
          <SchemaForm action={saveProductAction} fields={fields} submitLabel="Create product" pendingText="Saving…" refreshOnSuccess={false} />
        </section>

        <aside className="space-y-4">
          <Notice tone="info" title="Pricing guardrails">
            Every product is checked by the profitability engine on save. It accounts for payment fees ({settings.paymentFeePct}%), the reseller commission (default{" "}
            {settings.defaultResellerCommissionPct}% or product override), delivery subsidy ({`KES ${(settings.deliverySubsidyCents / 100).toLocaleString()}`}) and the category&apos;s
            minimum margin. Enter a cost and selling price — if the price is below the floor you&apos;ll get the recommended minimum so you can correct it.
          </Notice>
          <Notice tone="info" title="After creating">
            You&apos;ll be taken to the product&apos;s edit page where you can review its profitability breakdown, quickly adjust price or stock, and manage variants and supplier
            offers.
          </Notice>
          <div className="rounded-2xl bg-ink-950 p-5 text-xs leading-relaxed text-ink-300">
            <p className="flex items-center gap-1.5 font-extrabold text-white">
              <Info className="h-4 w-4" /> Private data reminder
            </p>
            <p className="mt-1.5">
              Cost price, margins and supplier wholesale prices are stored privately and are never returned by customer-facing product queries, the public API or the sitemap.
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}

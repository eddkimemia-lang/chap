import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { saveCampaignAction } from "@/app/actions/admin-marketing";
import { campaignFields } from "@/lib/campaign-fields";
import { PageHeader, Notice } from "@/components/ui/Misc";
import { SchemaForm } from "@/components/ui/SchemaForm";

export const metadata = { title: "New campaign" };

export default async function NewCampaignPage() {
  await requireRole(STAFF_ROLES, "/admin/campaigns/new");

  return (
    <div className="space-y-5">
      <Link href="/admin/campaigns" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> All campaigns
      </Link>
      <PageHeader
        title="New campaign"
        description="Create a timed Super Deals campaign. After saving you'll choose the products and deal prices in the campaign manager."
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_340px]">
        <section className="card min-w-0 p-5 sm:p-6">
          <SchemaForm
            action={saveCampaignAction}
            fields={campaignFields()}
            submitLabel="Create campaign"
            pendingText="Creating…"
            refreshOnSuccess={false}
          />
        </section>

        <aside className="min-w-0 space-y-4">
          <Notice tone="info" title="How campaigns go live">
            A campaign is visible on the storefront only while it is active and the current time is between its start and end dates. Add products and deal prices after
            creating it.
          </Notice>
          <Notice tone="info" title="Deal price checks">
            Every deal price is checked against the product&apos;s minimum profitable price. A deal below that floor needs explicit Super Admin approval.
          </Notice>
          <Notice tone="info" title="Banner image">
            Use a wide image (1600 × 600 works best). It appears on the homepage hero, the deals page and the campaign landing page.
          </Notice>
        </aside>
      </div>
    </div>
  );
}

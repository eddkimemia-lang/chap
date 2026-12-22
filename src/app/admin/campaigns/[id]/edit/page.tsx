import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Megaphone } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, cn } from "@/lib/utils";
import { saveCampaignAction } from "@/app/actions/admin-marketing";
import { campaignFields } from "@/lib/campaign-fields";
import { PageHeader } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { SchemaForm } from "@/components/ui/SchemaForm";

export const metadata = { title: "Edit campaign" };

type Props = { params: Promise<{ id: string }> };

export default async function EditCampaignPage({ params }: Props) {
  await requireRole(STAFF_ROLES, "/admin/campaigns");
  const { id } = await params;
  const campaign = await db.campaign.findUnique({
    where: { id },
    include: { _count: { select: { products: true, banners: true } } },
  });
  if (!campaign) notFound();

  const now = Date.now();
  const live = campaign.active && campaign.startsAt.getTime() <= now && campaign.endsAt.getTime() >= now;
  const state = !campaign.active ? "Inactive" : live ? "Live" : campaign.startsAt.getTime() > now ? "Scheduled" : "Ended";

  return (
    <div className="space-y-5">
      <Link href={`/admin/campaigns/${campaign.id}`} className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> Back to campaign
      </Link>
      <PageHeader
        title={`Edit ${campaign.name}`}
        description={`${campaign.type} campaign · ${formatDate(campaign.startsAt, true)} → ${formatDate(campaign.endsAt, true)}`}
        actions={
          <>
            <Badge tone={state === "Live" ? "success" : state === "Scheduled" ? "info" : state === "Ended" ? "neutral" : "warning"}>{state}</Badge>
            <Link href={`/deals/${campaign.slug}`} target="_blank" className={buttonClasses("outline", "sm")}>
              <ExternalLink className="h-3.5 w-3.5" /> View deal page
            </Link>
          </>
        }
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_320px]">
        <section className="card min-w-0 p-5 sm:p-6">
          <h2 className="mb-4 flex items-center gap-2 text-base font-extrabold text-ink-900">
            <Megaphone className="h-4 w-4 text-brand-600" /> Campaign details
          </h2>
          <SchemaForm action={saveCampaignAction} fields={campaignFields(campaign)} submitLabel="Save campaign" pendingText="Saving…" />
        </section>

        <aside className="min-w-0 space-y-4">
          <section className="card p-5 text-xs text-ink-500">
            <h2 className="text-sm font-extrabold text-ink-900">Campaign snapshot</h2>
            <ul className="mt-2 space-y-1.5">
              <li className="flex justify-between">
                <span>Deal products</span>
                <span className="font-bold text-ink-800">{campaign._count.products}</span>
              </li>
              <li className="flex justify-between">
                <span>Linked banners</span>
                <span className="font-bold text-ink-800">{campaign._count.banners}</span>
              </li>
              <li className="flex justify-between">
                <span>Created</span>
                <span className="font-bold text-ink-800">{formatDate(campaign.createdAt)}</span>
              </li>
              <li className="flex justify-between">
                <span>Public URL</span>
                <span className={cn("break-all text-right font-bold", "text-ink-800")}>/deals/{campaign.slug}</span>
              </li>
            </ul>
          </section>
          <p className="px-1 text-[11px] leading-relaxed text-ink-400">
            Need to add or remove deal products?{" "}
            <Link href={`/admin/campaigns/${campaign.id}`} className="font-bold text-brand-600 hover:underline">
              Open the campaign manager
            </Link>
            .
          </p>
        </aside>
      </div>
    </div>
  );
}

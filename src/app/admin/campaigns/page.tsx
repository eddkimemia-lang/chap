import Link from "next/link";
import { Megaphone, Plus } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate } from "@/lib/utils";
import { deleteCampaignAction } from "@/app/actions/admin-marketing";
import { PageHeader, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Campaigns" };

export default async function AdminCampaignsPage() {
  await requireRole(STAFF_ROLES, "/admin/campaigns");
  const campaigns = await db.campaign.findMany({
    orderBy: [{ startsAt: "desc" }],
    take: 100,
    include: { _count: { select: { products: true } } },
  });
  const now = Date.now();

  return (
    <div className="space-y-5">
      <PageHeader
        title="Campaigns & flash sales"
        description="Run Super Deals campaigns with their own landing page, countdown, banner and discounted deal prices."
        actions={
          <Link href="/admin/campaigns/new" className={buttonClasses("primary", "sm")}>
            <Plus className="h-4 w-4" /> New campaign
          </Link>
        }
      />

      <section className="card overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-ink-100 px-4 py-4 sm:px-5">
          <div>
            <h2 className="text-base font-extrabold text-ink-900">All campaigns ({campaigns.length})</h2>
            <p className="text-xs text-ink-500">Live, upcoming and past promotional campaigns</p>
          </div>
        </div>
        {campaigns.length === 0 ? (
          <div className="p-4 sm:p-5">
            <EmptyState
              icon={<Megaphone className="h-5 w-5" />}
              title="No campaigns yet"
              description="Create your first campaign, then add products and deal prices. It goes live automatically at the start time."
              action={
                <Link href="/admin/campaigns/new" className={buttonClasses("primary", "sm")}>
                  <Plus className="h-4 w-4" /> New campaign
                </Link>
              }
            />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[520px] text-sm md:min-w-[760px]">
              <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-4 py-3 sm:px-5">Campaign</th>
                  <th className="hidden px-3 py-3 sm:table-cell">Type</th>
                  <th className="hidden px-3 py-3 md:table-cell">Runs</th>
                  <th className="hidden px-3 py-3 text-center sm:table-cell">Deals</th>
                  <th className="px-3 py-3">Status</th>
                  <th className="px-4 py-3 text-right sm:px-5">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {campaigns.map((c) => {
                  const live = c.active && c.startsAt.getTime() <= now && c.endsAt.getTime() >= now;
                  const upcoming = c.startsAt.getTime() > now;
                  const ended = c.endsAt.getTime() < now;
                  const state = !c.active ? "Inactive" : live ? "Live" : upcoming ? "Scheduled" : "Ended";
                  return (
                    <tr key={c.id} className="hover:bg-ink-50/40">
                      <td className="px-4 py-3 sm:px-5">
                        <Link href={`/admin/campaigns/${c.id}`} className="font-bold text-ink-900 hover:text-brand-600">
                          {c.name}
                        </Link>
                        <p className="text-xs text-ink-500">{c.headline}</p>
                      </td>
                      <td className="hidden px-3 py-3 sm:table-cell">
                        <Badge tone="neutral">{c.type}</Badge>
                      </td>
                      <td className="hidden px-3 py-3 text-xs text-ink-600 md:table-cell">
                        {formatDate(c.startsAt, true)}
                        <span className="block text-ink-400">→ {formatDate(c.endsAt, true)}</span>
                      </td>
                      <td className="hidden px-3 py-3 text-center font-bold text-ink-900 sm:table-cell">{c._count.products}</td>
                      <td className="px-3 py-3">
                        <Badge tone={state === "Live" ? "success" : state === "Scheduled" ? "info" : state === "Ended" ? "neutral" : "warning"}>{state}</Badge>
                      </td>
                      <td className="px-4 py-3 sm:px-5">
                        <div className="flex flex-wrap justify-end gap-1.5">
                          <Link href={`/admin/campaigns/${c.id}`} className={buttonClasses("outline", "xs")}>
                            Manage deals
                          </Link>
                          <Link href={`/admin/campaigns/${c.id}/edit`} className={buttonClasses("outline", "xs")}>
                            Edit
                          </Link>
                          {live && (
                            <Link href={`/deals/${c.slug}`} target="_blank" className={buttonClasses("ghost", "xs")}>
                              View
                            </Link>
                          )}
                          <ActionButton
                            action={deleteCampaignAction}
                            payload={{ campaignId: c.id }}
                            label="Delete"
                            variant="ghost"
                            size="xs"
                            confirm={`Delete campaign "${c.name}"? Its deal prices will stop applying immediately.`}
                          />
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}

import Link from "next/link";
import { CalendarClock, Flame, Megaphone, PlusCircle } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, cn } from "@/lib/utils";
import { saveCampaignAction, deleteCampaignAction } from "@/app/actions/admin-marketing";
import { PageHeader, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { SchemaForm } from "@/components/ui/SchemaForm";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Campaigns" };

const TYPES = ["FLASH", "DAILY", "WEEKLY", "WEEKEND", "SEASONAL", "CATEGORY", "GENERAL"] as const;

function toLocalInput(d: Date): string {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

export default async function AdminCampaignsPage() {
  await requireRole(STAFF_ROLES, "/admin/campaigns");
  const campaigns = await db.campaign.findMany({
    orderBy: [{ startsAt: "desc" }],
    take: 100,
    include: { _count: { select: { products: true } } },
  });
  const now = Date.now();

  const start = new Date(now + 60 * 60 * 1000);
  const end = new Date(now + 3 * 24 * 60 * 60 * 1000);

  return (
    <div className="space-y-6">
      <PageHeader
        title="Campaigns & flash sales"
        description="Run Super Deals campaigns: timed sales with their own landing page, countdown, banners and discounted deal prices checked against the profit floor."
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <section className="card overflow-hidden">
          <div className="border-b border-ink-100 px-5 py-4">
            <h2 className="text-base font-extrabold text-ink-900">All campaigns ({campaigns.length})</h2>
            <p className="text-xs text-ink-500">Live, upcoming and past promotional campaigns</p>
          </div>
          {campaigns.length === 0 ? (
            <div className="p-5">
              <EmptyState icon={<Megaphone className="h-5 w-5" />} title="No campaigns yet" description="Create your first campaign on the right — add products and deal prices, then it goes live automatically at the start time." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[760px] text-sm">
                <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                  <tr>
                    <th className="px-5 py-3">Campaign</th>
                    <th className="px-3 py-3">Type</th>
                    <th className="px-3 py-3">Runs</th>
                    <th className="px-3 py-3 text-center">Deals</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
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
                        <td className="px-5 py-3">
                          <Link href={`/admin/campaigns/${c.id}`} className="font-bold text-ink-900 hover:text-brand-600">
                            {c.name}
                          </Link>
                          <p className="text-xs text-ink-500">{c.headline}</p>
                          <p className="font-mono text-[10px] text-ink-400">/deals/{c.slug}</p>
                        </td>
                        <td className="px-3 py-3">
                          <Badge tone="neutral">{c.type}</Badge>
                        </td>
                        <td className="px-3 py-3 text-xs text-ink-600">
                          {formatDate(c.startsAt, true)}
                          <span className="block text-ink-400">→ {formatDate(c.endsAt, true)}</span>
                        </td>
                        <td className="px-3 py-3 text-center font-bold text-ink-900">{c._count.products}</td>
                        <td className="px-3 py-3">
                          <Badge tone={state === "Live" ? "success" : state === "Scheduled" ? "info" : state === "Ended" ? "neutral" : "warning"}>{state}</Badge>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <Link href={`/admin/campaigns/${c.id}`} className={buttonClasses("outline", "xs")}>
                              Manage
                            </Link>
                            {live && (
                              <Link href={`/deals/${c.slug}`} target="_blank" className={buttonClasses("ghost", "xs")}>
                                View
                              </Link>
                            )}
                            <ActionButton action={deleteCampaignAction} payload={{ campaignId: c.id }} label="Delete" variant="ghost" size="xs" confirm={`Delete campaign "${c.name}"? Its deal prices will stop applying immediately.`} />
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

        <aside className="card h-fit p-5">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
            <PlusCircle className="h-4 w-4 text-brand-600" /> New campaign
          </h2>
          <p className="mb-4 mt-0.5 text-xs text-ink-500">Create the campaign shell first — you&apos;ll add products and deal prices on the next screen.</p>
          <SchemaForm
            action={saveCampaignAction}
            columns={1}
            size="sm"
            refreshOnSuccess={false}
            fields={[
              { name: "name", label: "Campaign name", type: "text", required: true, placeholder: "e.g. Weekend Flash Sale" },
              { name: "headline", label: "Headline", type: "text", required: true, placeholder: "e.g. Up to 40% off laptops & phones" },
              { name: "subheading", label: "Subheading", type: "text", placeholder: "Short supporting line" },
              {
                name: "type",
                label: "Campaign type",
                type: "select",
                defaultValue: "GENERAL",
                options: TYPES.map((t) => ({ value: t, label: t.charAt(0) + t.slice(1).toLowerCase() })),
              },
              { name: "slug", label: "URL slug (optional)", type: "text", placeholder: "auto-generated from the name" },
              { name: "startsAt", label: "Starts at", type: "datetime-local", required: true, defaultValue: toLocalInput(start) },
              { name: "endsAt", label: "Ends at", type: "datetime-local", required: true, defaultValue: toLocalInput(end) },
              { name: "bannerUrl", label: "Banner image URL", type: "text", placeholder: "/banners/… or https://…" },
              { name: "ctaText", label: "Button text", type: "text", placeholder: "Shop the sale" },
              { name: "ctaUrl", label: "Button link", type: "text", placeholder: "/deals" },
              { name: "homepagePriority", label: "Homepage priority", type: "number", defaultValue: 0, hint: "Higher numbers are featured first on the homepage" },
              { name: "showCountdown", label: "Show countdown timer", type: "checkbox", defaultValue: true },
              { name: "active", label: "Active", type: "checkbox", defaultValue: true },
            ]}
            submitLabel="Create campaign"
            pendingText="Creating…"
            variant="primary"
          />
        </aside>
      </div>

      <p className="flex items-center gap-1.5 text-[11px] text-ink-400">
        <Flame className="h-3.5 w-3.5" /> Deal prices are validated by the pricing engine: a deal that falls below the product&apos;s profitability floor needs explicit Super Admin approval.
        <CalendarClock className="ml-2 h-3.5 w-3.5" /> Campaigns go live automatically within their start and end window.
      </p>
    </div>
  );
}

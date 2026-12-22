import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, CheckCircle2, ExternalLink, Flame, Pencil, PlusCircle, Trash2 } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { getSettings } from "@/lib/settings";
import { formatDate, cn } from "@/lib/utils";
import { computePricing } from "@/modules/pricing/engine";
import { addCampaignProductAction, deleteCampaignAction, removeCampaignProductAction } from "@/app/actions/admin-marketing";
import { PageHeader, Notice, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { SchemaForm } from "@/components/ui/SchemaForm";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Manage campaign" };

type Props = { params: Promise<{ id: string }>; searchParams: Promise<{ created?: string }> };

export default async function AdminCampaignDetailPage({ params, searchParams }: Props) {
  const user = await requireRole(STAFF_ROLES, "/admin/campaigns");
  const { id } = await params;
  const sp = await searchParams;

  const [campaign, allProducts, settings] = await Promise.all([
    db.campaign.findUnique({
      where: { id },
      include: {
        products: {
          orderBy: { sortOrder: "asc" },
          include: {
            product: {
              select: {
                id: true,
                name: true,
                slug: true,
                priceCents: true,
                costCents: true,
                stock: true,
                status: true,
                resellerCommissionPct: true,
                minMarginPct: true,
                category: { select: { name: true, minMarginPct: true } },
                images: { orderBy: { sortOrder: "asc" }, take: 1, select: { url: true } },
              },
            },
          },
        },
        _count: { select: { banners: true } },
      },
    }),
    db.product.findMany({
      where: { status: { in: ["ACTIVE", "DRAFT", "PENDING_REVIEW"] } },
      orderBy: { name: "asc" },
      take: 300,
      select: { id: true, name: true, priceCents: true, status: true },
    }),
    getSettings(),
  ]);
  if (!campaign) notFound();

  const now = Date.now();
  const live = campaign.active && campaign.startsAt.getTime() <= now && campaign.endsAt.getTime() >= now;
  const state = !campaign.active ? "Inactive" : live ? "Live" : campaign.startsAt.getTime() > now ? "Scheduled" : "Ended";
  const existingIds = new Set(campaign.products.map((cp) => cp.productId));

  const rows = campaign.products.map((cp) => {
    const p = cp.product;
    const r = computePricing({
      costCents: p.costCents ?? 0,
      sellingPriceCents: cp.dealPriceCents,
      paymentFeePct: settings.paymentFeePct,
      resellerCommissionPct: p.resellerCommissionPct ?? settings.defaultResellerCommissionPct,
      deliverySubsidyCents: settings.deliverySubsidyCents,
      minMarginPct: p.minMarginPct ?? p.category.minMarginPct,
    });
    const discount = p.priceCents > 0 ? Math.round((1 - cp.dealPriceCents / p.priceCents) * 100) : 0;
    const belowFloor = r.flags.hasCost && (r.flags.lossMaking || r.flags.belowMinMargin);
    return { cp, p, r, discount, belowFloor };
  });

  return (
    <div className="space-y-6">
      <Link href="/admin/campaigns" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> All campaigns
      </Link>

      <PageHeader
        title={campaign.name}
        description={`${campaign.type} campaign · ${formatDate(campaign.startsAt, true)} → ${formatDate(campaign.endsAt, true)} · /deals/${campaign.slug}`}
        actions={
          <>
            <Badge tone={state === "Live" ? "success" : state === "Scheduled" ? "info" : state === "Ended" ? "neutral" : "warning"}>{state}</Badge>
            <Link href={`/admin/campaigns/${campaign.id}/edit`} className={buttonClasses("primary", "sm")}>
              <Pencil className="h-3.5 w-3.5" /> Edit campaign
            </Link>
            <Link href={`/deals/${campaign.slug}`} target="_blank" className={buttonClasses("outline", "sm")}>
              <ExternalLink className="h-3.5 w-3.5" /> View deal page
            </Link>
          </>
        }
      />

      {sp.created === "1" && (
        <Notice tone="success" title="Campaign created">
          <span className="inline-flex items-center gap-1.5">
            <CheckCircle2 className="h-4 w-4" /> Now add products and deal prices below. Deals only show on the store while the campaign is active and inside its date window.
          </span>
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_380px]">
        {/* Add products */}
        <section className="card overflow-hidden">
          <div className="border-b border-ink-100 px-5 py-4">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <Flame className="h-4 w-4 text-brand-600" /> Deal products ({rows.length})
            </h2>
            <p className="text-xs text-ink-500">Each product gets a campaign deal price. The discount is shown to customers with a countdown while the campaign runs.</p>
          </div>
          {rows.length === 0 ? (
            <div className="p-5">
              <EmptyState icon={<Flame className="h-5 w-5" />} title="No deal products yet" description="Add products from the panel on the right. Campaigns with no products show an empty deal page." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[860px] text-sm">
                <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                  <tr>
                    <th className="px-5 py-3">Product</th>
                    <th className="px-3 py-3 text-right">Normal price</th>
                    <th className="px-3 py-3 text-right">Deal price</th>
                    <th className="px-3 py-3 text-right">Discount</th>
                    <th className="px-3 py-3 text-right">Unit contribution</th>
                    <th className="px-3 py-3">Floor check</th>
                    <th className="px-5 py-3 text-right"></th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {rows.map(({ cp, p, r, discount, belowFloor }) => (
                    <tr key={cp.id} className="hover:bg-ink-50/40">
                      <td className="px-5 py-3">
                        <div className="flex items-center gap-3">
                          <span className="h-11 w-11 shrink-0 overflow-hidden rounded-lg border border-ink-100 bg-ink-50">
                            {/* eslint-disable-next-line @next/next/no-img-element */}
                            <img src={p.images[0]?.url ?? "/products/placeholder.svg"} alt="" className="h-full w-full object-cover" />
                          </span>
                          <div className="min-w-0">
                            <Link href={`/admin/products/${p.id}`} className="line-clamp-1 font-bold text-ink-900 hover:text-brand-600">
                              {p.name}
                            </Link>
                            <p className="text-[11px] text-ink-500">
                              {p.category.name} · stock {p.stock} · {p.status.toLowerCase()}
                            </p>
                          </div>
                        </div>
                      </td>
                      <td className="px-3 py-3 text-right text-ink-500 line-through">{formatKES(p.priceCents)}</td>
                      <td className="px-3 py-3 text-right font-extrabold text-brand-600">{formatKES(cp.dealPriceCents)}</td>
                      <td className="px-3 py-3 text-right">
                        <span className={cn("rounded-md px-1.5 py-0.5 text-[11px] font-bold", discount > 0 ? "bg-brand-50 text-brand-700" : "bg-ink-50 text-ink-400")}>-{Math.max(0, discount)}%</span>
                      </td>
                      <td className={cn("px-3 py-3 text-right font-bold", r.contributionProfitCents >= 0 ? "text-emerald-700" : "text-red-600")}>
                        {r.flags.hasCost ? formatKES(r.contributionProfitCents) : "—"}
                      </td>
                      <td className="px-3 py-3">
                        {!r.flags.hasCost ? (
                          <Badge tone="neutral">No cost set</Badge>
                        ) : belowFloor ? (
                          <Badge tone={r.flags.lossMaking ? "danger" : "warning"}>{r.flags.lossMaking ? "Loss-making" : "Below floor"}</Badge>
                        ) : (
                          <Badge tone="success">Healthy</Badge>
                        )}
                      </td>
                      <td className="px-5 py-3 text-right">
                        <ActionButton action={removeCampaignProductAction} payload={{ id: cp.id }} label="Remove" variant="ghost" size="xs" confirm={`Remove ${p.name} from this campaign?`} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
          <p className="border-t border-ink-100 px-5 py-2.5 text-[11px] text-ink-400">
            Deals below the floor were approved with an explicit Super Admin override. Re-check them if supplier costs change.
          </p>
        </section>

        <aside className="min-w-0 space-y-4">
          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <PlusCircle className="h-4 w-4 text-brand-600" /> Add a deal product
            </h2>
            <p className="mb-4 mt-0.5 text-xs text-ink-500">
              The deal price must clear the product&apos;s minimum profitable price unless a Super Admin explicitly approves the override.
            </p>
            <SchemaForm
              action={addCampaignProductAction}
              columns={1}
              size="sm"
              fields={[
                { name: "campaignId", type: "hidden", defaultValue: campaign.id },
                {
                  name: "productId",
                  label: "Product",
                  type: "select",
                  required: true,
                  options: [
                    { value: "", label: "Choose a product…" },
                    ...allProducts.map((p) => ({ value: p.id, label: `${p.name} — ${formatKES(p.priceCents)}${existingIds.has(p.id) ? " (in campaign)" : ""}` })),
                  ],
                },
                { name: "dealPriceKes", label: "Deal price (KES)", type: "number", required: true, step: "0.01", min: 1, placeholder: "e.g. 54999" },
                ...(user.role === "SUPER_ADMIN" ? [{ name: "approveBelowFloor", label: "Approve a below-floor deal price", type: "checkbox" as const, defaultValue: false }] : []),
              ]}
              submitLabel="Add to campaign"
              pendingText="Adding…"
              variant="primary"
              resetOnSuccess
            />
          </section>

          <section className="card p-5 text-xs text-ink-500">
            <h2 className="text-sm font-extrabold text-ink-900">Campaign snapshot</h2>
            <ul className="mt-2 space-y-1.5">
              <li className="flex justify-between">
                <span>Deal products</span>
                <span className="font-bold text-ink-800">{rows.length}</span>
              </li>
              <li className="flex justify-between">
                <span>Below-floor deals</span>
                <span className={cn("font-bold", rows.some((x) => x.belowFloor) ? "text-amber-700" : "text-ink-800")}>{rows.filter((x) => x.belowFloor).length}</span>
              </li>
              <li className="flex justify-between">
                <span>Avg discount</span>
                <span className="font-bold text-ink-800">{rows.length ? `${Math.round(rows.reduce((s, x) => s + Math.max(0, x.discount), 0) / rows.length)}%` : "—"}</span>
              </li>
              <li className="flex justify-between">
                <span>Linked banners</span>
                <span className="font-bold text-ink-800">{campaign._count.banners}</span>
              </li>
              <li className="flex justify-between">
                <span>Created</span>
                <span className="font-bold text-ink-800">{formatDate(campaign.createdAt)}</span>
              </li>
            </ul>
          </section>

          <section className="card border-red-100 p-5">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-ink-900">
              <Trash2 className="h-4 w-4 text-red-500" /> Danger zone
            </h2>
            <p className="mt-1 text-[11px] text-ink-500">Deleting a campaign removes its deal prices and releases any linked banners (banners stay active but become unlinked).</p>
            <div className="mt-3">
              <ActionButton action={deleteCampaignAction} payload={{ campaignId: campaign.id }} label="Delete campaign" variant="outline" size="sm" confirm={`Permanently delete "${campaign.name}" and its ${rows.length} deal product(s)?`} />
            </div>
          </section>
        </aside>
      </div>
    </div>
  );
}

import Link from "next/link";
import { Image as ImageIcon, Pencil, PlusCircle, X } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, cn } from "@/lib/utils";
import { deleteBannerAction, saveBannerAction, toggleBannerAction } from "@/app/actions/admin-marketing";
import { PageHeader, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { SchemaForm, type SchemaField } from "@/components/ui/SchemaForm";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Banners" };

const PLACEMENTS = [
  { value: "HERO", label: "Hero (homepage carousel)" },
  { value: "STRIP", label: "Promo strip" },
  { value: "CATEGORY", label: "Category banner" },
] as const;

function toLocalInput(d: Date): string {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

type Props = { searchParams: Promise<{ edit?: string }> };

export default async function AdminBannersPage({ searchParams }: Props) {
  await requireRole(STAFF_ROLES, "/admin/banners");
  const sp = await searchParams;
  const editId = typeof sp.edit === "string" ? sp.edit : "";
  const now = Date.now();

  const [banners, editing] = await Promise.all([
    db.banner.findMany({ orderBy: [{ placement: "asc" }, { sortOrder: "asc" }, { id: "desc" }], take: 100 }),
    editId ? db.banner.findUnique({ where: { id: editId } }) : Promise.resolve(null),
  ]);

  const fields: SchemaField[] = [
    ...(editing ? [{ name: "id", type: "hidden" as const, defaultValue: editing.id }] : []),
    { name: "title", label: "Banner title", type: "text", required: true, defaultValue: editing?.title ?? "", placeholder: "e.g. CHAP Super Deals" },
    { name: "subtitle", label: "Subtitle", type: "text", defaultValue: editing?.subtitle ?? "", placeholder: "Short supporting copy" },
    { name: "imageUrl", label: "Image URL", type: "text", required: true, defaultValue: editing?.imageUrl ?? "", placeholder: "/banners/… or https://…", hint: "Use a local path (e.g. /banners/hero.jpg) or a full https:// URL." },
    { name: "linkUrl", label: "Destination URL", type: "text", defaultValue: editing?.linkUrl ?? "", placeholder: "/deals or /category/laptops" },
    { name: "ctaText", label: "Button text", type: "text", defaultValue: editing?.ctaText ?? "", placeholder: "Shop now" },
    { name: "placement", label: "Placement", type: "select", required: true, defaultValue: editing?.placement ?? "HERO", options: PLACEMENTS.map((p) => ({ value: p.value, label: p.label })) },
    { name: "sortOrder", label: "Sort order", type: "number", step: 1, defaultValue: editing?.sortOrder ?? 0, hint: "Lower numbers show first" },
    { name: "startsAt", label: "Starts at (optional)", type: "datetime-local", defaultValue: editing?.startsAt ? toLocalInput(editing.startsAt) : "" },
    { name: "endsAt", label: "Ends at (optional)", type: "datetime-local", defaultValue: editing?.endsAt ? toLocalInput(editing.endsAt) : "" },
    { name: "active", label: "Active", type: "checkbox", defaultValue: editing?.active ?? true },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Banners & homepage placements"
        description="Control the hero carousel, promo strips and category banners. Every banner has an editable destination URL, schedule and call-to-action — no developer needed for merchandising."
      />

      <div className="grid gap-6 xl:grid-cols-[1fr_380px]">
        <section className="space-y-4">
          {banners.length === 0 ? (
            <div className="card p-5">
              <EmptyState icon={<ImageIcon className="h-5 w-5" />} title="No banners yet" description="Add a hero banner on the right to feature a campaign, deal or category at the top of the homepage." />
            </div>
          ) : (
            banners.map((b) => {
              const live = b.active && (!b.startsAt || b.startsAt.getTime() <= now) && (!b.endsAt || b.endsAt.getTime() >= now);
              const upcoming = b.active && b.startsAt && b.startsAt.getTime() > now;
              const ended = b.endsAt && b.endsAt.getTime() < now;
              const state = !b.active ? "Inactive" : live ? "Live" : upcoming ? "Scheduled" : ended ? "Expired" : "Inactive";
              return (
                <article key={b.id} className={cn("card overflow-hidden", !b.active && "opacity-80", editing?.id === b.id && "ring-2 ring-brand-500/40")}>
                  <div className="grid gap-0 sm:grid-cols-[180px_1fr]">
                    <div className="relative aspect-[16/9] bg-ink-100 sm:aspect-auto sm:min-h-[120px]">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={b.imageUrl} alt={b.title} className="absolute inset-0 h-full w-full object-cover" />
                      <span className="absolute left-2 top-2">
                        <Badge tone={b.placement === "HERO" ? "brand" : b.placement === "STRIP" ? "accent" : "info"}>{b.placement}</Badge>
                      </span>
                    </div>
                    <div className="flex flex-col justify-between gap-3 p-4">
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h2 className="text-base font-extrabold text-ink-900">{b.title}</h2>
                          <Badge tone={state === "Live" ? "success" : state === "Scheduled" ? "info" : state === "Expired" ? "neutral" : "warning"}>{state}</Badge>
                          <span className="text-[11px] text-ink-400">order #{b.sortOrder}</span>
                        </div>
                        {b.subtitle && <p className="mt-0.5 text-xs text-ink-600">{b.subtitle}</p>}
                        <p className="mt-1.5 text-[11px] text-ink-500">
                          Link: <span className="font-mono text-ink-700">{b.linkUrl ?? "—"}</span>
                          {b.ctaText ? ` · CTA “${b.ctaText}”` : ""}
                        </p>
                        <p className="mt-0.5 text-[11px] text-ink-400">
                          {b.startsAt ? formatDate(b.startsAt, true) : "Always on"} → {b.endsAt ? formatDate(b.endsAt, true) : "No end"}
                        </p>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        <Link href={`/admin/banners?edit=${b.id}#banner-form`} className={buttonClasses("outline", "xs")}>
                          <Pencil className="h-3 w-3" /> Edit
                        </Link>
                        <ActionButton action={toggleBannerAction} payload={{ bannerId: b.id, active: !b.active }} label={b.active ? "Deactivate" : "Activate"} variant={b.active ? "outline" : "primary"} size="xs" />
                        <ActionButton action={deleteBannerAction} payload={{ bannerId: b.id }} label="Delete" variant="ghost" size="xs" confirm={`Delete banner "${b.title}"?`} />
                      </div>
                    </div>
                  </div>
                </article>
              );
            })
          )}
        </section>

        <aside id="banner-form" className="card h-fit scroll-mt-24 p-5">
          <div className="flex items-start justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              {editing ? <Pencil className="h-4 w-4 text-brand-600" /> : <PlusCircle className="h-4 w-4 text-brand-600" />}
              {editing ? "Edit banner" : "New banner"}
            </h2>
            {editing && (
              <Link href="/admin/banners" className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-ink-500 hover:text-ink-800">
                <X className="h-3.5 w-3.5" /> Cancel
              </Link>
            )}
          </div>
          <p className="mb-4 mt-0.5 text-xs text-ink-500">
            {editing
              ? "Update the artwork, destination, placement or schedule. Save to refresh the storefront placements."
              : "Hero banners appear in the homepage carousel in sort order. Leave the schedule blank to keep a banner live permanently."}
          </p>
          <SchemaForm
            key={editing?.id ?? "new-banner"}
            action={saveBannerAction}
            columns={1}
            size="sm"
            fields={fields}
            submitLabel={editing ? "Save banner" : "Add banner"}
            pendingText="Saving…"
            variant="primary"
            resetOnSuccess={!editing}
          />
          <p className="mt-3 text-[11px] text-ink-400">Tip: schedule a banner to start at {toLocalInput(new Date(now)).replace("T", " ")} or later to prep a campaign in advance.</p>
        </aside>
      </div>
    </div>
  );
}

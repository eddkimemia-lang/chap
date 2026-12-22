import Link from "next/link";
import { CheckCircle2, MapPin, Pencil, PlusCircle, Truck, X } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { cn } from "@/lib/utils";
import { deleteDeliveryZoneAction, deletePickupPointAction, saveDeliveryZoneAction, savePickupPointAction } from "@/app/actions/admin-marketing";
import { PageHeader, Notice } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { SchemaForm } from "@/components/ui/SchemaForm";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Delivery & zones" };

type Props = { searchParams: Promise<{ zone?: string; point?: string }> };

export default async function AdminDeliveryPage({ searchParams }: Props) {
  await requireRole(STAFF_ROLES, "/admin/delivery");
  const sp = await searchParams;
  const zoneId = typeof sp.zone === "string" ? sp.zone : "";
  const pointId = typeof sp.point === "string" ? sp.point : "";

  const zones = await db.deliveryZone.findMany({
    orderBy: [{ sortOrder: "asc" }, { county: "asc" }],
    include: { pickupPoints: { orderBy: { name: "asc" } }, _count: { select: { pickupPoints: true } } },
  });

  const creatingZone = zoneId === "new";
  const editingZone = zoneId && !creatingZone ? zones.find((z) => z.id === zoneId) : undefined;
  const allPoints = zones.flatMap((z) => z.pickupPoints.map((p) => ({ ...p, zoneCounty: z.county, zoneId: z.id })));
  const editingPoint = pointId ? allPoints.find((p) => p.id === pointId) : undefined;
  const townsOf = (z: (typeof zones)[number]) => (Array.isArray(z.towns) ? (z.towns as unknown[]).filter((t): t is string => typeof t === "string").join(", ") : "");
  const activeZones = zones.filter((z) => z.active).length;
  const codZones = zones.filter((z) => z.codAllowed).length;

  return (
    <div className="space-y-6">
      <PageHeader
        title="Delivery zones & pickup points"
        description="Configure delivery fees, per-kg charges, ETA windows and cash-on-delivery rules for Kenyan counties. Pickup points let customers collect from partner locations."
        actions={
          <Link href="/admin/delivery?zone=new#zone-form" className={buttonClasses("primary", "sm")}>
            <PlusCircle className="h-4 w-4" /> New delivery zone
          </Link>
        }
      />

      {zones.length === 0 && (
        <Notice tone="warning" title="No delivery zones configured yet">
          Add your first county zone on the right. Shoppers can only check out to counties with an active delivery zone.
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Zones configured</p>
          <p className="mt-1 text-2xl font-extrabold text-ink-900">{zones.length}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Active zones</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700">{activeZones}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Cash on delivery enabled</p>
          <p className="mt-1 text-2xl font-extrabold text-ink-900">{codZones}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Pickup points</p>
          <p className="mt-1 text-2xl font-extrabold text-ink-900">{allPoints.length}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_380px]">
        {/* Zones table */}
        <section className="card overflow-hidden">
          <div className="border-b border-ink-100 px-5 py-4">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <Truck className="h-4 w-4 text-brand-600" /> Delivery zones ({zones.length})
            </h2>
            <p className="text-xs text-ink-500">Base fee + per-kg fee × billable weight gives the delivery quote at checkout.</p>
          </div>
          {zones.length > 0 && (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[900px] text-sm">
                <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                  <tr>
                    <th className="px-5 py-3">County</th>
                    <th className="px-3 py-3">Towns served</th>
                    <th className="px-3 py-3 text-right">Base fee</th>
                    <th className="px-3 py-3 text-right">Per kg</th>
                    <th className="px-3 py-3">ETA</th>
                    <th className="px-3 py-3">COD</th>
                    <th className="px-3 py-3 text-center">Pickup</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {zones.map((z) => (
                    <tr key={z.id} className={cn("align-top hover:bg-ink-50/40", editingZone?.id === z.id && "bg-brand-50/40")}>
                      <td className="px-5 py-3">
                        <p className="font-bold text-ink-900">{z.county}</p>
                        <Badge tone={z.active ? "success" : "neutral"}>{z.active ? "Active" : "Inactive"}</Badge>
                      </td>
                      <td className="max-w-[260px] px-3 py-3 text-xs text-ink-600">
                        <span className="line-clamp-2">{townsOf(z) || "—"}</span>
                      </td>
                      <td className="px-3 py-3 text-right font-bold text-ink-900">{formatKES(z.baseFeeCents)}</td>
                      <td className="px-3 py-3 text-right text-ink-600">{formatKES(z.perKgFeeCents)}</td>
                      <td className="px-3 py-3 text-xs text-ink-600">
                        {z.etaMinHours}–{z.etaMaxHours}h
                      </td>
                      <td className="px-3 py-3 text-xs">
                        {z.codAllowed ? (
                          <>
                            <Badge tone="success">Allowed</Badge>
                            {z.codMaxCents != null && <span className="mt-1 block text-[10px] text-ink-500">max {formatKES(z.codMaxCents)}</span>}
                          </>
                        ) : (
                          <Badge tone="neutral">No</Badge>
                        )}
                      </td>
                      <td className="px-3 py-3 text-center">
                        <span className="inline-flex min-w-7 justify-center rounded-lg bg-ink-50 px-2 py-0.5 text-xs font-extrabold text-ink-700">{z._count.pickupPoints}</span>
                      </td>
                      <td className="px-5 py-3 text-right">
                        <Link href={`/admin/delivery?zone=${z.id}#zone-form`} className={buttonClasses("outline", "xs")}>
                          <Pencil className="h-3 w-3" /> Edit
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>

        {/* Zone edit form */}
        <aside id="zone-form" className="card h-fit scroll-mt-24 p-5">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
            {creatingZone ? <PlusCircle className="h-4 w-4 text-brand-600" /> : editingZone ? <Pencil className="h-4 w-4 text-brand-600" /> : <Truck className="h-4 w-4 text-brand-600" />}
            {creatingZone ? "New delivery zone" : editingZone ? `Edit ${editingZone.county} zone` : "Select a zone to edit"}
          </h2>
          {creatingZone || editingZone ? (
            <>
              <p className="mb-4 mt-0.5 text-xs text-ink-500">
                {editingZone
                  ? "Changes apply to new delivery quotes immediately. Existing orders keep the fee they were placed with."
                  : "Add a county you deliver to. Shoppers in this county will see the fee, ETA and COD rules you set here at checkout."}
              </p>
              <SchemaForm
                key={editingZone?.id ?? "new-zone"}
                action={saveDeliveryZoneAction}
                columns={1}
                size="sm"
                fields={[
                  ...(editingZone ? [{ name: "zoneId", type: "hidden" as const, defaultValue: editingZone.id }] : []),
                  { name: "county", label: "County", type: "text", required: true, defaultValue: editingZone?.county ?? "", placeholder: "e.g. Nairobi" },
                  { name: "towns", label: "Towns served", type: "text", defaultValue: editingZone ? townsOf(editingZone) : "", hint: "Comma-separated, e.g. Nairobi CBD, Westlands, Karen" },
                  { name: "baseFeeKes", label: "Base fee (KES)", type: "number", required: true, min: 0, step: "0.01", defaultValue: editingZone ? editingZone.baseFeeCents / 100 : 250 },
                  { name: "perKgFeeKes", label: "Per-kg fee (KES)", type: "number", min: 0, step: "0.01", defaultValue: editingZone ? editingZone.perKgFeeCents / 100 : 0, hint: "Charged for each additional kilogram after the first" },
                  { name: "etaMinHours", label: "Fastest ETA (hours)", type: "number", min: 1, step: 1, defaultValue: editingZone?.etaMinHours ?? 24 },
                  { name: "etaMaxHours", label: "Slowest ETA (hours)", type: "number", min: 1, step: 1, defaultValue: editingZone?.etaMaxHours ?? 72 },
                  { name: "codAllowed", label: "Cash on delivery allowed", type: "checkbox", defaultValue: editingZone?.codAllowed ?? false },
                  { name: "codMaxKes", label: "Max COD order value (KES)", type: "number", min: 0, step: "0.01", defaultValue: editingZone?.codMaxCents != null ? editingZone.codMaxCents / 100 : "", hint: "Leave blank to use the store-wide COD limit" },
                  { name: "sortOrder", label: "Sort order", type: "number", step: 1, defaultValue: editingZone?.sortOrder ?? 0 },
                  { name: "active", label: "Zone active (accepting orders)", type: "checkbox", defaultValue: editingZone?.active ?? true },
                ]}
                submitLabel={editingZone ? "Save zone" : "Create zone"}
                pendingText="Saving…"
                variant="primary"
              />
              <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                <Link href="/admin/delivery" className="inline-flex items-center gap-1 text-xs font-bold text-ink-500 hover:text-ink-800">
                  <X className="h-3.5 w-3.5" /> {editingZone ? "Close" : "Cancel"}
                </Link>
                {editingZone && (
                  <ActionButton
                    action={deleteDeliveryZoneAction}
                    payload={{ zoneId: editingZone.id }}
                    label="Delete zone"
                    variant="ghost"
                    size="xs"
                    confirm={`Delete the ${editingZone.county} delivery zone? Zones with pickup points cannot be deleted.`}
                  />
                )}
              </div>
            </>
          ) : (
            <p className="mt-2 text-sm text-ink-500">
              Choose <strong>Edit</strong> on any county to adjust its delivery fee, ETA, COD rules or towns, or use <strong>New delivery zone</strong> above to add a county that isn&apos;t listed yet.
            </p>
          )}
        </aside>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_380px]">
        {/* Pickup points list */}
        <section className="card overflow-hidden">
          <div className="border-b border-ink-100 px-5 py-4">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <MapPin className="h-4 w-4 text-brand-600" /> Pickup points ({allPoints.length})
            </h2>
            <p className="text-xs text-ink-500">Collection locations customers can pick at checkout (click &amp; collect).</p>
          </div>
          {allPoints.length === 0 ? (
            <p className="px-5 py-4 text-sm text-ink-500">No pickup points yet. Add one on the right against any active county zone.</p>
          ) : (
            <ul className="divide-y divide-ink-100">
              {allPoints.map((p) => (
                <li key={p.id} className={cn("flex flex-wrap items-center justify-between gap-3 px-5 py-3", editingPoint?.id === p.id && "bg-brand-50/40")}>
                  <div className="min-w-0">
                    <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink-900">
                      {p.name}
                      <Badge tone={p.active ? "success" : "neutral"}>{p.active ? "Active" : "Inactive"}</Badge>
                      <Badge tone="neutral">{p.zoneCounty}</Badge>
                    </p>
                    <p className="text-[11px] text-ink-500">
                      {p.town}
                      {p.address ? ` · ${p.address}` : ""}
                    </p>
                  </div>
                  <div className="flex gap-1.5">
                    <Link href={`/admin/delivery?point=${p.id}#point-form`} className={buttonClasses("outline", "xs")}>
                      <Pencil className="h-3 w-3" /> Edit
                    </Link>
                    <ActionButton action={deletePickupPointAction} payload={{ id: p.id }} label="Delete" variant="ghost" size="xs" confirm={`Delete pickup point "${p.name}"?`} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        {/* Pickup point form */}
        <aside id="point-form" className="card h-fit scroll-mt-24 p-5">
          <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
            {editingPoint ? <Pencil className="h-4 w-4 text-brand-600" /> : <PlusCircle className="h-4 w-4 text-brand-600" />}
            {editingPoint ? `Edit ${editingPoint.name}` : "Add pickup point"}
          </h2>
          {zones.length === 0 ? (
            <p className="mt-2 text-sm text-ink-500">Add delivery zones first.</p>
          ) : (
            <div className="mt-4">
              <SchemaForm
                key={editingPoint?.id ?? "new-point"}
                action={savePickupPointAction}
                columns={1}
                size="sm"
                fields={[
                  ...(editingPoint ? [{ name: "id", type: "hidden" as const, defaultValue: editingPoint.id }] : []),
                  {
                    name: "zoneId",
                    label: "County zone",
                    type: "select",
                    required: true,
                    defaultValue: editingPoint?.zoneId ?? zones[0]?.id ?? "",
                    options: zones.map((z) => ({ value: z.id, label: `${z.county}${z.active ? "" : " (inactive)"}` })),
                  },
                  { name: "name", label: "Pickup point name", type: "text", required: true, defaultValue: editingPoint?.name ?? "", placeholder: "e.g. CHAP Pickup — Bazaar Plaza" },
                  { name: "town", label: "Town", type: "text", required: true, defaultValue: editingPoint?.town ?? "", placeholder: "e.g. Nairobi CBD" },
                  { name: "address", label: "Address / directions", type: "text", defaultValue: editingPoint?.address ?? "", placeholder: "Building, floor, shop number" },
                  { name: "active", label: "Active (selectable at checkout)", type: "checkbox", defaultValue: editingPoint?.active ?? true },
                ]}
                submitLabel={editingPoint ? "Save pickup point" : "Add pickup point"}
                pendingText="Saving…"
                variant="primary"
              />
              {editingPoint && (
                <Link href="/admin/delivery" className="mt-3 inline-flex items-center gap-1 text-xs font-bold text-ink-500 hover:text-ink-800">
                  <X className="h-3.5 w-3.5" /> Cancel edit
                </Link>
              )}
            </div>
          )}
        </aside>
      </div>

      <p className="flex items-center gap-1.5 text-[11px] text-ink-400">
        <CheckCircle2 className="h-3.5 w-3.5" /> Free delivery threshold and store-wide COD limits are configured in Settings.
      </p>
    </div>
  );
}

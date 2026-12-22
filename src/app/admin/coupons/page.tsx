import Link from "next/link";
import { Pencil, PlusCircle, Ticket, X } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { formatDate, cn } from "@/lib/utils";
import { saveCouponAction, deleteCouponAction } from "@/app/actions/admin-marketing";
import { PageHeader, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { SchemaForm } from "@/components/ui/SchemaForm";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Coupons" };

function toLocalInput(d: Date): string {
  return new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
}

function valueText(c: { type: string; value: number }): string {
  if (c.type === "PERCENT") return `${c.value}% off`;
  if (c.type === "FIXED") return `${formatKES(c.value)} off`;
  return "Free delivery";
}

type Props = { searchParams: Promise<{ edit?: string }> };

export default async function AdminCouponsPage({ searchParams }: Props) {
  await requireRole(STAFF_ROLES, "/admin/coupons");
  const sp = await searchParams;
  const editId = typeof sp.edit === "string" ? sp.edit : "";

  const [coupons, categories, editing] = await Promise.all([
    db.coupon.findMany({
      orderBy: { createdAt: "desc" },
      take: 100,
      include: { _count: { select: { redemptions: true } } },
    }),
    db.category.findMany({ where: { active: true }, orderBy: [{ sortOrder: "asc" }, { name: "asc" }], include: { parent: { select: { name: true } } } }),
    editId ? db.coupon.findUnique({ where: { id: editId } }) : Promise.resolve(null),
  ]);
  const now = Date.now();
  const categoryName = (id: string | null) => {
    if (!id) return null;
    const c = categories.find((x) => x.id === id);
    return c ? (c.parent ? `${c.parent.name} / ${c.name}` : c.name) : "Category";
  };
  const defaultStarts = editing?.startsAt ?? new Date();
  const defaultEnds = editing?.endsAt ?? new Date(now + 14 * 24 * 60 * 60 * 1000);
  const valueDefault = editing ? (editing.type === "PERCENT" ? editing.value : editing.type === "FIXED" ? editing.value / 100 : "") : "";

  return (
    <div className="space-y-6">
      <PageHeader
        title="Coupons & vouchers"
        description="Promo codes for first orders, category sales, free delivery and seasonal campaigns. Usage limits and validity windows are enforced at cart & checkout."
      />

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_380px]">
        <section className="card overflow-hidden">
          <div className="border-b border-ink-100 px-5 py-4">
            <h2 className="text-base font-extrabold text-ink-900">Coupons ({coupons.length})</h2>
            <p className="text-xs text-ink-500">Deleting a coupon that has been redeemed deactivates it instead, preserving redemption history.</p>
          </div>
          {coupons.length === 0 ? (
            <div className="p-5">
              <EmptyState icon={<Ticket className="h-5 w-5" />} title="No coupons yet" description="Create a promo code on the right — e.g. WELCOME10 for 10% off a first order." />
            </div>
          ) : (
            <div className="overflow-x-auto">
              <table className="w-full min-w-[880px] text-sm">
                <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                  <tr>
                    <th className="px-5 py-3">Code</th>
                    <th className="px-3 py-3">Discount</th>
                    <th className="px-3 py-3">Rules</th>
                    <th className="px-3 py-3 text-center">Used</th>
                    <th className="px-3 py-3">Valid window</th>
                    <th className="px-3 py-3">Status</th>
                    <th className="px-5 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-ink-100">
                  {coupons.map((c) => {
                    const live = c.active && (!c.startsAt || c.startsAt.getTime() <= now) && (!c.endsAt || c.endsAt.getTime() >= now);
                    const scheduled = c.active && c.startsAt && c.startsAt.getTime() > now;
                    const expired = c.endsAt && c.endsAt.getTime() < now;
                    const exhausted = c.usageLimit != null && c.usedCount >= c.usageLimit;
                    const state = !c.active ? "Inactive" : live ? (exhausted ? "Used up" : "Live") : scheduled ? "Scheduled" : expired ? "Expired" : "Inactive";
                    const catName = categoryName(c.categoryId);
                    return (
                      <tr key={c.id} className={cn("hover:bg-ink-50/40", editing?.id === c.id && "bg-brand-50/50")}>
                        <td className="px-5 py-3">
                          <span className="rounded-lg bg-ink-900 px-2 py-1 font-mono text-xs font-extrabold tracking-wider text-white">{c.code}</span>
                          {c.description && <p className="mt-1 line-clamp-1 text-[11px] text-ink-500">{c.description}</p>}
                        </td>
                        <td className="px-3 py-3 font-bold text-ink-900">{valueText(c)}</td>
                        <td className="px-3 py-3 text-[11px] leading-relaxed text-ink-600">
                          {c.minSubtotalCents ? <span className="block">Min spend {formatKES(c.minSubtotalCents)}</span> : null}
                          {c.maxDiscountCents ? <span className="block">Max discount {formatKES(c.maxDiscountCents)}</span> : null}
                          {c.firstOrderOnly ? <span className="block">First order only</span> : null}
                          {c.perCustomerLimit != null ? <span className="block">Max {c.perCustomerLimit}/customer</span> : null}
                          {catName ? <span className="block">Category: {catName}</span> : null}
                          {!c.minSubtotalCents && !c.maxDiscountCents && !c.firstOrderOnly && c.perCustomerLimit == null && !catName ? "—" : null}
                        </td>
                        <td className="px-3 py-3 text-center">
                          <span className="font-extrabold text-ink-900">{c.usedCount}</span>
                          <span className="text-ink-400">{c.usageLimit != null ? ` / ${c.usageLimit}` : " / ∞"}</span>
                          <span className="block text-[10px] text-ink-400">{c._count.redemptions} redemption{c._count.redemptions === 1 ? "" : "s"}</span>
                        </td>
                        <td className="px-3 py-3 text-[11px] text-ink-600">
                          {c.startsAt ? formatDate(c.startsAt) : "Always"}
                          <span className="block text-ink-400">→ {c.endsAt ? formatDate(c.endsAt) : "No end"}</span>
                        </td>
                        <td className="px-3 py-3">
                          <Badge tone={state === "Live" ? "success" : state === "Scheduled" ? "info" : state === "Expired" || state === "Used up" ? "neutral" : "warning"}>{state}</Badge>
                        </td>
                        <td className="px-5 py-3">
                          <div className="flex flex-wrap justify-end gap-1.5">
                            <Link href={`/admin/coupons?edit=${c.id}`} className={buttonClasses("outline", "xs")}>
                              <Pencil className="h-3 w-3" /> Edit
                            </Link>
                            <ActionButton action={deleteCouponAction} payload={{ couponId: c.id }} label="Delete" variant="ghost" size="xs" confirm={`Delete coupon ${c.code}?`} />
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
          <div className="flex items-start justify-between gap-2">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              {editing ? <Pencil className="h-4 w-4 text-brand-600" /> : <PlusCircle className="h-4 w-4 text-brand-600" />}
              {editing ? `Edit ${editing.code}` : "New coupon"}
            </h2>
            {editing && (
              <Link href="/admin/coupons" className="inline-flex items-center gap-1 text-xs font-bold text-ink-500 hover:text-ink-800">
                <X className="h-3.5 w-3.5" /> Cancel
              </Link>
            )}
          </div>
          <p className="mb-4 mt-0.5 text-xs text-ink-500">
            {editing ? "Changes apply to future checkouts immediately." : "For percentage coupons enter 1–90. For fixed coupons enter the KES amount. Free-delivery coupons ignore the value."}
          </p>
          <SchemaForm
            key={editing?.id ?? "new"}
            action={saveCouponAction}
            columns={1}
            size="sm"
            fields={[
              ...(editing ? [{ name: "id", type: "hidden" as const, defaultValue: editing.id }] : []),
              { name: "code", label: "Coupon code", type: "text", required: true, defaultValue: editing?.code ?? "", placeholder: "e.g. WELCOME10" },
              {
                name: "type",
                label: "Discount type",
                type: "select",
                required: true,
                defaultValue: editing?.type ?? "PERCENT",
                options: [
                  { value: "PERCENT", label: "Percentage off" },
                  { value: "FIXED", label: "Fixed KES amount off" },
                  { value: "FREE_SHIPPING", label: "Free delivery" },
                ],
              },
              { name: "value", label: "Value (% or KES)", type: "number", step: "0.01", min: 0, defaultValue: valueDefault, placeholder: "10 for 10% off, or 500 for KES 500 off" },
              { name: "description", label: "Internal description", type: "text", defaultValue: editing?.description ?? "", placeholder: "e.g. Newsletter welcome offer" },
              {
                name: "categoryId",
                label: "Restrict to category (optional)",
                type: "select",
                defaultValue: editing?.categoryId ?? "",
                options: [{ value: "", label: "All categories" }, ...categories.map((c) => ({ value: c.id, label: c.parent ? `${c.parent.name} / ${c.name}` : c.name }))],
              },
              { name: "minSubtotalKes", label: "Minimum subtotal (KES)", type: "number", step: "0.01", min: 0, defaultValue: editing?.minSubtotalCents != null ? editing.minSubtotalCents / 100 : "" },
              { name: "maxDiscountKes", label: "Maximum discount cap (KES)", type: "number", step: "0.01", min: 0, defaultValue: editing?.maxDiscountCents != null ? editing.maxDiscountCents / 100 : "", hint: "Caps percentage discounts" },
              { name: "usageLimit", label: "Total usage limit", type: "number", min: 1, step: 1, defaultValue: editing?.usageLimit ?? "", placeholder: "Unlimited if blank" },
              { name: "perCustomerLimit", label: "Per-customer limit", type: "number", min: 1, step: 1, defaultValue: editing?.perCustomerLimit ?? "", placeholder: "Unlimited if blank" },
              { name: "startsAt", label: "Starts at", type: "datetime-local", defaultValue: editing?.startsAt ? toLocalInput(editing.startsAt) : toLocalInput(defaultStarts) },
              { name: "endsAt", label: "Ends at", type: "datetime-local", defaultValue: editing?.endsAt ? toLocalInput(editing.endsAt) : toLocalInput(defaultEnds) },
              { name: "firstOrderOnly", label: "First order only", type: "checkbox", defaultValue: editing?.firstOrderOnly ?? false },
              { name: "active", label: "Active", type: "checkbox", defaultValue: editing?.active ?? true },
            ]}
            submitLabel={editing ? "Save coupon" : "Create coupon"}
            pendingText="Saving…"
            variant="primary"
          />
        </aside>
      </div>
    </div>
  );
}

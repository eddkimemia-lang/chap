import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { Download, Mail, Search, UserPlus } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, cn } from "@/lib/utils";
import { addSubscriberAction, updateSubscriberAction } from "@/app/actions/admin-marketing";
import { PageHeader, StatCard, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { SchemaForm } from "@/components/ui/SchemaForm";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Newsletter" };

const STATUS_TABS = [
  { value: "", label: "All subscribers" },
  { value: "active", label: "Subscribed" },
  { value: "unsubscribed", label: "Unsubscribed" },
] as const;

type Props = { searchParams: Promise<{ q?: string; status?: string }> };

export default async function AdminNewsletterPage({ searchParams }: Props) {
  await requireRole(STAFF_ROLES, "/admin/newsletter");
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 80);
  const status = STATUS_TABS.some((t) => t.value === sp.status) ? (sp.status as string) : "";
  const since30 = new Date(Date.now() - 30 * 24 * 60 * 60 * 1000);

  const where: Prisma.NewsletterSubscriberWhereInput = {
    ...(status === "active" ? { unsubscribedAt: null } : status === "unsubscribed" ? { unsubscribedAt: { not: null } } : {}),
    ...(q
      ? {
          OR: [
            { email: { contains: q, mode: "insensitive" } },
            { phone: { contains: q } },
            { source: { contains: q, mode: "insensitive" } },
          ],
        }
      : {}),
  };

  const [subscribers, matched, total, activeCount, unsubscribedCount, newLast30, sources] = await Promise.all([
    db.newsletterSubscriber.findMany({ where, orderBy: { consentedAt: "desc" }, take: 200 }),
    db.newsletterSubscriber.count({ where }),
    db.newsletterSubscriber.count(),
    db.newsletterSubscriber.count({ where: { unsubscribedAt: null } }),
    db.newsletterSubscriber.count({ where: { unsubscribedAt: { not: null } } }),
    db.newsletterSubscriber.count({ where: { consentedAt: { gte: since30 } } }),
    db.newsletterSubscriber.groupBy({ by: ["source"], _count: { _all: true }, orderBy: { _count: { source: "desc" } }, take: 6 }),
  ]);

  const tabHref = (s: string) => {
    const p = new URLSearchParams();
    if (s) p.set("status", s);
    if (q) p.set("q", q);
    return `/admin/newsletter${p.toString() ? `?${p.toString()}` : ""}`;
  };

  return (
    <div className="space-y-6">
      <PageHeader
        title="Newsletter audience"
        description="Everyone who opted in to CHAP updates from the storefront, checkout, account pages and registration. Export the list for your email tool or remove people who ask to be forgotten."
        actions={
          <a href="/api/admin/export?type=subscribers" className={buttonClasses("outline", "sm")}>
            <Download className="h-3.5 w-3.5" /> Export subscribers CSV
          </a>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Subscribed" value={activeCount} hint={`${total} total record${total === 1 ? "" : "s"} · ${Math.round((activeCount / Math.max(1, total)) * 100)}% active`} icon={<Mail className="h-5 w-5" />} tone="success" />
        <StatCard label="Unsubscribed" value={unsubscribedCount} hint="Opted out — excluded from marketing sends" icon={<Mail className="h-5 w-5" />} tone={unsubscribedCount > 0 ? "warning" : "default"} />
        <StatCard label="New in last 30 days" value={newLast30} hint="Fresh opt-ins from all storefront sources" icon={<UserPlus className="h-5 w-5" />} tone="brand" />
        <StatCard
          label="Top signup source"
          value={sources[0]?.source ?? "—"}
          hint={sources[0] ? `${sources[0]._count._all} subscriber${sources[0]._count._all === 1 ? "" : "s"}` : "No signups recorded yet"}
          icon={<Mail className="h-5 w-5" />}
          tone="info"
        />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-4">
          <div className="card p-4">
            <div className="flex flex-wrap gap-1.5">
              {STATUS_TABS.map((t) => (
                <Link
                  key={t.value || "all"}
                  href={tabHref(t.value)}
                  className={cn("rounded-full px-3 py-1.5 text-xs font-bold transition", status === t.value ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}
                >
                  {t.label}{" "}
                  <span className={status === t.value ? "text-white/70" : "text-ink-400"}>
                    {t.value === "active" ? activeCount : t.value === "unsubscribed" ? unsubscribedCount : total}
                  </span>
                </Link>
              ))}
            </div>
            <form method="get" className="mt-3 flex flex-col gap-2 sm:flex-row">
              {status && <input type="hidden" name="status" value={status} />}
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                <input name="q" defaultValue={q} placeholder="Search email, phone or source" className="input pl-9" aria-label="Search subscribers" />
              </div>
              <button type="submit" className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-ink-900 px-4 text-sm font-bold text-white hover:bg-ink-800">
                <Search className="h-4 w-4" /> Search
              </button>
              {(q || status) && (
                <Link href="/admin/newsletter" className="inline-flex h-11 items-center justify-center rounded-xl border border-ink-200 px-4 text-sm font-bold text-ink-700 hover:bg-ink-50">
                  Reset
                </Link>
              )}
            </form>
          </div>

          <section className="card overflow-hidden">
            <div className="border-b border-ink-100 px-5 py-4">
              <h2 className="text-base font-extrabold text-ink-900">Subscribers ({matched})</h2>
              <p className="text-xs text-ink-500">Showing the {subscribers.length === 1 ? "most recent" : `${subscribers.length} most recent`} matching record{subscribers.length === 1 ? "" : "s"}, newest first.</p>
            </div>
            {subscribers.length === 0 ? (
              <div className="p-5">
                <EmptyState
                  icon={<Mail className="h-5 w-5" />}
                  title={q || status ? "No subscribers match these filters" : "No newsletter subscribers yet"}
                  description={q || status ? "Try clearing the search or switching status." : "Opt-ins from the storefront footer, checkout, registration and account pages will appear here."}
                />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[760px] text-sm">
                  <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                    <tr>
                      <th className="px-5 py-3">Email</th>
                      <th className="px-3 py-3">Phone</th>
                      <th className="px-3 py-3">Source</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3">Subscribed</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {subscribers.map((s) => {
                      const active = !s.unsubscribedAt;
                      return (
                        <tr key={s.id} className="hover:bg-ink-50/40">
                          <td className="px-5 py-3">
                            <a href={`mailto:${s.email}`} className="font-semibold text-ink-900 hover:text-brand-600">
                              {s.email}
                            </a>
                          </td>
                          <td className="px-3 py-3 text-xs text-ink-600">{s.phone ?? <span className="text-ink-400">—</span>}</td>
                          <td className="px-3 py-3">
                            <Badge tone="neutral">{s.source ?? "unknown"}</Badge>
                          </td>
                          <td className="px-3 py-3">
                            <Badge tone={active ? "success" : "warning"}>{active ? "Subscribed" : "Unsubscribed"}</Badge>
                          </td>
                          <td className="px-3 py-3 text-xs text-ink-600">
                            {formatDate(s.consentedAt, true)}
                            {s.unsubscribedAt && <span className="block text-[10px] text-ink-400">left {formatDate(s.unsubscribedAt)}</span>}
                          </td>
                          <td className="px-5 py-3">
                            <div className="flex flex-wrap justify-end gap-1.5">
                              <ActionButton
                                action={updateSubscriberAction}
                                payload={{ subscriberId: s.id, action: active ? "UNSUBSCRIBE" : "RESUBSCRIBE" }}
                                label={active ? "Unsubscribe" : "Resubscribe"}
                                variant="outline"
                                size="xs"
                                confirm={active ? `Unsubscribe ${s.email} from marketing emails?` : undefined}
                              />
                              <ActionButton
                                action={updateSubscriberAction}
                                payload={{ subscriberId: s.id, action: "DELETE" }}
                                label="Delete"
                                variant="ghost"
                                size="xs"
                                confirm={`Permanently delete ${s.email} from the newsletter list?`}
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

        <aside className="space-y-5">
          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <UserPlus className="h-4 w-4 text-brand-600" /> Add subscriber manually
            </h2>
            <p className="mb-4 mt-0.5 text-xs text-ink-500">
              For opt-ins collected in-store, at events or via customer care. Only add people who have clearly agreed to receive CHAP marketing.
            </p>
            <SchemaForm
              action={addSubscriberAction}
              columns={1}
              size="sm"
              fields={[
                { name: "email", label: "Email address", type: "email", required: true, placeholder: "name@example.com" },
                { name: "phone", label: "Phone number (optional)", type: "tel", placeholder: "07XX XXX XXX" },
              ]}
              submitLabel="Add subscriber"
              pendingText="Adding…"
              variant="primary"
              resetOnSuccess
            />
          </section>

          <section className="card overflow-hidden">
            <div className="border-b border-ink-100 px-5 py-4">
              <h2 className="text-sm font-extrabold text-ink-900">Signups by source</h2>
              <p className="text-xs text-ink-500">Where subscribers join from</p>
            </div>
            {sources.length === 0 ? (
              <p className="px-5 py-4 text-xs text-ink-500">No signup sources recorded yet.</p>
            ) : (
              <ul className="divide-y divide-ink-100">
                {sources.map((s) => (
                  <li key={s.source ?? "unknown"} className="flex items-center justify-between gap-3 px-5 py-2.5 text-sm">
                    <span className="font-semibold text-ink-700">{s.source ?? "unknown"}</span>
                    <span className="font-bold text-ink-900">{s._count._all}</span>
                  </li>
                ))}
              </ul>
            )}
          </section>

          <section className="card p-5 text-[11px] leading-relaxed text-ink-500">
            <h2 className="text-sm font-extrabold text-ink-900">Data care</h2>
            <p className="mt-1.5">
              Unsubscribing keeps the record so the address is suppressed from future imports; deleting removes it completely. Honouring opt-out requests promptly keeps CHAP compliant with Kenya&apos;s Data
              Protection Act.
            </p>
            <Link href="/admin/audit?entity=NewsletterSubscriber" className="mt-2 inline-block font-bold text-brand-600 hover:underline">
              View newsletter audit trail →
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}

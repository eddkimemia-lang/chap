import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { ScrollText, Search } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatDate, cn, truncate } from "@/lib/utils";
import { roleLabel } from "@/lib/status";
import { PageHeader, EmptyState, Pagination } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";

export const metadata = { title: "Audit log" };

const PER_PAGE = 50;
const ACTION_TONE: Record<string, "neutral" | "info" | "warning" | "success" | "danger" | "brand"> = {
  approved: "success",
  paid: "success",
  confirmed: "success",
  created: "info",
  updated: "info",
  adjusted: "info",
  shipped: "info",
  delivered: "success",
  floor_override: "warning",
  cancelled: "danger",
  rejected: "danger",
  deleted: "danger",
  suspended: "danger",
  reversed: "danger",
  failed: "danger",
};

function toneFor(action: string): "neutral" | "info" | "warning" | "success" | "danger" | "brand" {
  const tail = action.split(".").pop() ?? action;
  for (const [k, v] of Object.entries(ACTION_TONE)) {
    if (tail.includes(k)) return v;
  }
  return "neutral";
}

type Props = { searchParams: Promise<{ q?: string; entity?: string; page?: string }> };

export default async function AdminAuditPage({ searchParams }: Props) {
  await requireRole(STAFF_ROLES, "/admin/audit");
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 80);
  const entity = typeof sp.entity === "string" ? sp.entity.slice(0, 40) : "";
  const pageParam = Number(sp.page ?? "1");
  const page = Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;

  const where: Prisma.AuditLogWhereInput = {
    ...(entity ? { entity } : {}),
    ...(q
      ? {
          OR: [
            { action: { contains: q, mode: "insensitive" } },
            { actorName: { contains: q, mode: "insensitive" } },
            { entityId: { contains: q, mode: "insensitive" } },
            { actor: { name: { contains: q, mode: "insensitive" } } },
          ],
        }
      : {}),
  };

  const [total, logs, entities] = await Promise.all([
    db.auditLog.count({ where }),
    db.auditLog.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: { actor: { select: { name: true, role: true } } },
    }),
    db.auditLog.groupBy({ by: ["entity"], _count: { _all: true }, orderBy: { _count: { entity: "desc" } } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const entityHref = (e: string) => {
    const p = new URLSearchParams();
    if (e) p.set("entity", e);
    if (q) p.set("q", q);
    return `/admin/audit${p.toString() ? `?${p.toString()}` : ""}`;
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title="Audit log"
        description="Immutable trail of every important staff, supplier and system action — pricing overrides, order changes, payouts, content edits and settings updates."
      />

      <div className="card p-4">
        <div className="flex flex-wrap gap-1.5">
          <Link href={entityHref("")} className={cn("rounded-full px-3 py-1.5 text-xs font-bold transition", !entity ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}>
            All entities
          </Link>
          {entities.map((e) => (
            <Link key={e.entity} href={entityHref(e.entity)} className={cn("rounded-full px-3 py-1.5 text-xs font-bold transition", entity === e.entity ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}>
              {e.entity} <span className={entity === e.entity ? "text-white/70" : "text-ink-400"}>{e._count._all}</span>
            </Link>
          ))}
        </div>
        <form method="get" className="mt-3 flex gap-2">
          {entity && <input type="hidden" name="entity" value={entity} />}
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
            <input name="q" defaultValue={q} placeholder="Search action, actor or entity id (e.g. pricing.floor_override, product id)" className="input pl-9" aria-label="Search audit log" />
          </div>
          <button type="submit" className="inline-flex h-11 items-center justify-center rounded-xl bg-ink-900 px-4 text-sm font-bold text-white hover:bg-ink-800">
            Search
          </button>
          {q && (
            <Link href={entityHref(entity)} className="inline-flex h-11 items-center justify-center rounded-xl border border-ink-200 px-4 text-sm font-bold text-ink-700 hover:bg-ink-50">
              Clear
            </Link>
          )}
        </form>
      </div>

      <section className="card overflow-hidden">
        {logs.length === 0 ? (
          <div className="p-5">
            <EmptyState icon={<ScrollText className="h-5 w-5" />} title="No audit entries match" description="Staff actions, pricing overrides and system transitions are recorded here automatically." />
          </div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[960px] text-sm">
              <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                <tr>
                  <th className="px-5 py-3">When</th>
                  <th className="px-3 py-3">Actor</th>
                  <th className="px-3 py-3">Action</th>
                  <th className="px-3 py-3">Entity</th>
                  <th className="px-5 py-3">Details</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-ink-100">
                {logs.map((l) => (
                  <tr key={l.id} className="align-top hover:bg-ink-50/40">
                    <td className="whitespace-nowrap px-5 py-3 text-xs text-ink-600">{formatDate(l.createdAt, true)}</td>
                    <td className="px-3 py-3">
                      <p className="text-xs font-bold text-ink-900">{l.actor?.name ?? l.actorName ?? "System"}</p>
                      <p className="text-[11px] text-ink-500">{l.actor ? (roleLabel[l.actor.role] ?? l.actor.role) : l.actorRole ? (roleLabel[l.actorRole] ?? l.actorRole) : "automated"}</p>
                    </td>
                    <td className="px-3 py-3">
                      <Badge tone={toneFor(l.action)}>
                        <span className="font-mono">{l.action}</span>
                      </Badge>
                    </td>
                    <td className="px-3 py-3 text-xs">
                      <span className="font-bold text-ink-800">{l.entity}</span>
                      {l.entityId && <span className="block max-w-[160px] truncate font-mono text-[10px] text-ink-400" title={l.entityId}>{l.entityId}</span>}
                    </td>
                    <td className="px-5 py-3 font-mono text-[11px] leading-relaxed text-ink-600">
                      {l.meta ? <span className="line-clamp-2 break-all" title={JSON.stringify(l.meta, null, 2)}>{truncate(JSON.stringify(l.meta), 220)}</span> : <span className="text-ink-400">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {pages > 1 && (
          <div className="border-t border-ink-100 px-5 py-2">
            <Pagination page={page} pages={pages} basePath="/admin/audit" query={{ q: q || undefined, entity: entity || undefined }} />
          </div>
        )}
      </section>
      <p className="text-xs text-ink-400">
        Showing {logs.length} of {total} entr{total === 1 ? "y" : "ies"}, newest first. Audit entries are append-only.
      </p>
    </div>
  );
}

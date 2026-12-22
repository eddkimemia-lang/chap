import Link from "next/link";
import type { Prisma, Role } from "@prisma/client";
import { Download, Search, ShieldCheck, UserCog, Users } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { formatDate, cn } from "@/lib/utils";
import { roleLabel } from "@/lib/status";
import { createStaffUserAction, setUserStatusAction, updateUserRoleFormAction } from "@/app/actions/admin-marketing";
import { PageHeader, EmptyState, Pagination, Notice } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { SchemaForm } from "@/components/ui/SchemaForm";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "Users & staff" };

const PER_PAGE = 25;
const ALL_ROLES: Role[] = ["CUSTOMER", "RESELLER", "SUPPLIER", "SUPPORT", "PRODUCT_MANAGER", "FINANCE_MANAGER", "OPS_MANAGER", "SUPER_ADMIN"];
const ROLE_TABS: { value: string; label: string }[] = [
  { value: "", label: "All users" },
  { value: "CUSTOMER", label: "Customers" },
  { value: "RESELLER", label: "Resellers" },
  { value: "SUPPLIER", label: "Suppliers" },
  { value: "STAFF", label: "Staff" },
];

type Props = { searchParams: Promise<{ role?: string; q?: string; page?: string }> };

export default async function AdminUsersPage({ searchParams }: Props) {
  const user = await requireRole(STAFF_ROLES, "/admin/users");
  const sp = await searchParams;
  const roleTab = ROLE_TABS.find((t) => t.value === sp.role)?.value ?? "";
  const q = (typeof sp.q === "string" ? sp.q : "").trim().slice(0, 80);
  const pageParam = Number(sp.page ?? "1");
  const page = Number.isFinite(pageParam) && pageParam >= 1 ? Math.floor(pageParam) : 1;

  const where: Prisma.UserWhereInput = {
    ...(roleTab === "STAFF" ? { role: { in: STAFF_ROLES } } : roleTab ? { role: roleTab as Role } : {}),
    ...(q
      ? {
          OR: [
            { name: { contains: q, mode: "insensitive" } },
            { email: { contains: q, mode: "insensitive" } },
            { phone: { contains: q } },
          ],
        }
      : {}),
  };

  const [total, users, roleCounts, staffCount, customerRevenue] = await Promise.all([
    db.user.count({ where }),
    db.user.findMany({
      where,
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * PER_PAGE,
      take: PER_PAGE,
      include: {
        _count: { select: { orders: true, tickets: true } },
        supplier: { select: { id: true, businessName: true, status: true } },
        reseller: { select: { id: true, code: true, status: true } },
      },
    }),
    db.user.groupBy({ by: ["role"], _count: { _all: true } }),
    db.user.count({ where: { role: { in: STAFF_ROLES } } }),
    db.order.aggregate({ where: { paymentStatus: "PAID" }, _sum: { totalCents: true } }),
  ]);
  const pages = Math.max(1, Math.ceil(total / PER_PAGE));
  const countTab = (v: string) => {
    if (!v) return roleCounts.reduce((s, r) => s + r._count._all, 0);
    if (v === "STAFF") return staffCount;
    return roleCounts.find((r) => r.role === v)?._count._all ?? 0;
  };
  const tabHref = (v: string) => {
    const params = new URLSearchParams();
    if (v) params.set("role", v);
    if (q) params.set("q", q);
    return `/admin/users${params.toString() ? `?${params.toString()}` : ""}`;
  };
  const isSuper = user.role === "SUPER_ADMIN";

  return (
    <div className="space-y-5">
      <PageHeader
        title="Users & staff"
        description="Manage customers, resellers, suppliers and staff accounts. Suspending a user signs them out of every device immediately."
        actions={
          <a href="/api/admin/export?type=customers" className={buttonClasses("outline", "sm")}>
            <Download className="h-3.5 w-3.5" /> Export customers CSV
          </a>
        }
      />

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">All accounts</p>
          <p className="mt-1 text-2xl font-extrabold text-ink-900">{countTab("")}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Customers</p>
          <p className="mt-1 text-2xl font-extrabold text-ink-900">{countTab("CUSTOMER")}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Staff members</p>
          <p className="mt-1 text-2xl font-extrabold text-ink-900">{staffCount}</p>
        </div>
        <div className="card p-4">
          <p className="text-xs font-semibold uppercase tracking-wide text-ink-500">Lifetime paid revenue</p>
          <p className="mt-1 text-2xl font-extrabold text-emerald-700">{formatKES(customerRevenue._sum.totalCents ?? 0)}</p>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1fr_340px]">
        <div className="min-w-0 space-y-4">
          <div className="card p-4">
            <div className="flex flex-wrap gap-1.5">
              {ROLE_TABS.map((t) => (
                <Link
                  key={t.value || "all"}
                  href={tabHref(t.value)}
                  className={cn("rounded-full px-3 py-1.5 text-xs font-bold transition", roleTab === t.value ? "bg-ink-900 text-white" : "bg-ink-50 text-ink-600 hover:bg-ink-100")}
                >
                  {t.label} <span className={roleTab === t.value ? "text-white/70" : "text-ink-400"}>{countTab(t.value)}</span>
                </Link>
              ))}
            </div>
            <form method="get" className="mt-3 flex flex-wrap gap-2">
              {roleTab && <input type="hidden" name="role" value={roleTab} />}
              <div className="relative min-w-0 flex-1">
                <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-ink-400" />
                <input name="q" defaultValue={q} placeholder="Search name, email or phone" className="input pl-9" aria-label="Search users" />
              </div>
              <button type="submit" className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl bg-ink-900 px-4 text-sm font-bold text-white hover:bg-ink-800">
                Search
              </button>
              {q && (
                <Link href={tabHref(roleTab)} className="inline-flex h-11 shrink-0 items-center justify-center rounded-xl border border-ink-200 px-4 text-sm font-bold text-ink-700 hover:bg-ink-50">
                  Clear
                </Link>
              )}
            </form>
          </div>

          <section className="card overflow-hidden">
            {users.length === 0 ? (
              <div className="p-5">
                <EmptyState icon={<Users className="h-5 w-5" />} title="No users found" description="Try a different search term or role filter." />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[920px] text-sm">
                  <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                    <tr>
                      <th className="px-5 py-3">User</th>
                      <th className="px-3 py-3">Role</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-3 py-3 text-center">Orders</th>
                      <th className="px-3 py-3">Joined / last login</th>
                      <th className="px-5 py-3 text-right">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {users.map((u) => {
                      const isSelf = u.id === user.id;
                      const staff = (STAFF_ROLES as string[]).includes(u.role);
                      return (
                        <tr key={u.id} className="align-top hover:bg-ink-50/40">
                          <td className="px-5 py-3">
                            <p className="font-bold text-ink-900">
                              <Link href={`/admin/users/${u.id}`} className="hover:text-brand-600">
                                {u.name}
                              </Link>{" "}
                              {isSelf && <span className="text-[10px] font-bold text-brand-600">(you)</span>}
                            </p>
                            <p className="text-[11px] text-ink-500">{u.email}</p>
                            {u.phone && <p className="text-[11px] text-ink-400">{u.phone}</p>}
                            {u.supplier && (
                              <Link href="/admin/suppliers" className="mt-1 inline-block text-[11px] font-bold text-brand-600 hover:underline">
                                Supplier: {u.supplier.businessName} ({u.supplier.status.toLowerCase()}) →
                              </Link>
                            )}
                            {u.reseller && (
                              <Link href="/admin/resellers" className="mt-1 inline-block text-[11px] font-bold text-brand-600 hover:underline">
                                Reseller {u.reseller.code} ({u.reseller.status.toLowerCase()}) →
                              </Link>
                            )}
                          </td>
                          <td className="px-3 py-3">
                            <Badge tone={staff ? "accent" : u.role === "CUSTOMER" ? "neutral" : "brand"}>{roleLabel[u.role] ?? u.role}</Badge>
                          </td>
                          <td className="px-3 py-3">
                            <Badge tone={u.status === "ACTIVE" ? "success" : "danger"}>{u.status === "ACTIVE" ? "Active" : "Suspended"}</Badge>
                          </td>
                          <td className="px-3 py-3 text-center text-ink-700">{u._count.orders}</td>
                          <td className="px-3 py-3 text-[11px] text-ink-500">
                            {formatDate(u.createdAt)}
                            <span className="block text-ink-400">{u.lastLoginAt ? `last login ${formatDate(u.lastLoginAt, true)}` : "never signed in"}</span>
                          </td>
                          <td className="px-5 py-3">
                            <div className="flex flex-col items-end gap-2">
                              <Link href={`/admin/users/${u.id}`} className={buttonClasses("outline", "xs")}>
                                View profile
                              </Link>
                              {!isSelf && (
                                <ActionButton
                                  action={setUserStatusAction}
                                  payload={{ userId: u.id, status: u.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" }}
                                  label={u.status === "ACTIVE" ? "Suspend" : "Reactivate"}
                                  variant={u.status === "ACTIVE" ? "outline" : "primary"}
                                  size="xs"
                                  confirm={u.status === "ACTIVE" ? `Suspend ${u.email}? They will be signed out immediately.` : undefined}
                                />
                              )}
                              {isSuper && !isSelf && (
                                <details className="w-56 rounded-xl border border-ink-100 bg-ink-50/50 p-2.5 text-left">
                                  <summary className="cursor-pointer text-[11px] font-bold text-ink-600 hover:text-ink-900">Change role</summary>
                                  <div className="mt-2">
                                    <SchemaForm
                                      action={updateUserRoleFormAction}
                                      columns={1}
                                      size="sm"
                                      fields={[
                                        { name: "userId", type: "hidden", defaultValue: u.id },
                                        { name: "role", label: "New role", type: "select", defaultValue: u.role, options: ALL_ROLES.map((r) => ({ value: r, label: roleLabel[r] ?? r })) },
                                      ]}
                                      submitLabel="Update role"
                                      pendingText="Saving…"
                                    />
                                  </div>
                                </details>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            {pages > 1 && (
              <div className="border-t border-ink-100 px-5 py-2">
                <Pagination page={page} pages={pages} basePath="/admin/users" query={{ role: roleTab || undefined, q: q || undefined }} />
              </div>
            )}
          </section>
          <p className="text-xs text-ink-400">
            Showing {users.length} of {total} account{total === 1 ? "" : "s"}.
          </p>
        </div>

        <aside className="space-y-5">
          {isSuper ? (
            <section className="card p-5">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
                <UserCog className="h-4 w-4 text-brand-600" /> Create staff account
              </h2>
              <p className="mb-4 mt-0.5 text-xs text-ink-500">
                Staff accounts can sign in to this admin portal immediately with the role you choose. Share the initial password securely and ask them to change it.
              </p>
              <SchemaForm
                action={createStaffUserAction}
                columns={1}
                size="sm"
                fields={[
                  { name: "name", label: "Full name", type: "text", required: true, placeholder: "e.g. Amina Wanjiku" },
                  { name: "email", label: "Work email", type: "email", required: true, placeholder: "amina@chap.co.ke" },
                  { name: "phone", label: "Phone (optional)", type: "tel", placeholder: "07XX XXX XXX" },
                  {
                    name: "role",
                    label: "Staff role",
                    type: "select",
                    required: true,
                    defaultValue: "SUPPORT",
                    options: ["SUPPORT", "PRODUCT_MANAGER", "FINANCE_MANAGER", "OPS_MANAGER", "SUPER_ADMIN"].map((r) => ({ value: r, label: roleLabel[r] ?? r })),
                  },
                  { name: "password", label: "Temporary password", type: "password", required: true, hint: "At least 8 characters with letters and numbers" },
                ]}
                submitLabel="Create staff account"
                pendingText="Creating…"
                variant="primary"
                resetOnSuccess
              />
            </section>
          ) : (
            <Notice tone="info" title="Staff management is Super Admin only">
              You can view accounts and suspend / reactivate customers, but creating staff or changing roles requires a Super Administrator.
            </Notice>
          )}

          <section className="card p-5 text-xs leading-relaxed text-ink-500">
            <h2 className="flex items-center gap-2 text-sm font-extrabold text-ink-900">
              <ShieldCheck className="h-4 w-4 text-emerald-600" /> Role permissions
            </h2>
            <ul className="mt-2 space-y-1.5">
              <li><strong className="text-ink-800">Super Admin</strong> — everything, including staff, roles, store settings and below-floor price overrides.</li>
              <li><strong className="text-ink-800">Operations Manager</strong> — orders, fulfilment, suppliers, resellers, delivery zones, campaigns.</li>
              <li><strong className="text-ink-800">Product Manager</strong> — products, pricing within floors, submissions, bundles, content.</li>
              <li><strong className="text-ink-800">Finance Manager</strong> — payments, refunds, payouts, settlements and finance exports.</li>
              <li><strong className="text-ink-800">Support</strong> — orders view/notes, support tickets, reviews, quotes and customer accounts.</li>
            </ul>
            <p className="mt-3 text-[11px] text-ink-400">Each team member only sees the tools and data their role allows.</p>
          </section>
        </aside>
      </div>
    </div>
  );
}

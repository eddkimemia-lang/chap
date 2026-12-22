import Link from "next/link";
import { notFound } from "next/navigation";
import {
  ArrowLeft,
  ArrowRight,
  BadgeCheck,
  Banknote,
  Gift,
  LifeBuoy,
  Mail,
  MapPin,
  Phone,
  ShieldCheck,
  ShoppingCart,
  Store,
  Users,
  Wallet,
} from "lucide-react";
import type { Role } from "@prisma/client";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { db } from "@/lib/db";
import { formatKES } from "@/lib/money";
import { formatDate } from "@/lib/utils";
import {
  orderStatusLabel,
  orderStatusTone,
  paymentStatusLabel,
  paymentStatusTone,
  roleLabel,
  supplierStatusLabel,
  supplierStatusTone,
  resellerStatusLabel,
  ticketStatusLabel,
  ticketStatusTone,
} from "@/lib/status";
import { setUserStatusAction, updateUserRoleFormAction } from "@/app/actions/admin-marketing";
import { PageHeader, StatCard, Notice, EmptyState } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { buttonClasses } from "@/components/ui/Button";
import { SchemaForm } from "@/components/ui/SchemaForm";
import { ActionButton } from "@/components/ui/ActionButton";

export const metadata = { title: "User profile" };

const ALL_ROLES: Role[] = ["CUSTOMER", "RESELLER", "SUPPLIER", "SUPPORT", "PRODUCT_MANAGER", "FINANCE_MANAGER", "OPS_MANAGER", "SUPER_ADMIN"];
const PRIORITY_TONE: Record<string, "neutral" | "info" | "warning" | "danger"> = { LOW: "neutral", NORMAL: "info", HIGH: "warning", URGENT: "danger" };
const TIER_LABEL: Record<string, string> = { STARTER: "Starter", PLUS: "CHAP Plus", VIP: "CHAP VIP" };

type Props = { params: Promise<{ id: string }> };

export default async function AdminUserDetailPage({ params }: Props) {
  const currentUser = await requireRole(STAFF_ROLES, "/admin/users");
  const { id } = await params;

  const [user, paidAgg, recentOrders, tickets] = await Promise.all([
    db.user.findUnique({
      where: { id },
      include: {
        addresses: { orderBy: [{ isDefault: "desc" }, { createdAt: "desc" }] },
        supplier: { select: { id: true, businessName: true, status: true, createdAt: true, _count: { select: { products: true, subOrders: true } } } },
        reseller: { select: { id: true, code: true, status: true, totalClicks: true, totalSales: true, createdAt: true } },
        loyaltyAccount: {
          include: { transactions: { orderBy: { createdAt: "desc" }, take: 8 } },
        },
        _count: { select: { orders: true, tickets: true, reviews: true, wishlistItems: true, sessions: true } },
      },
    }),
    db.order.aggregate({ where: { userId: id, paymentStatus: "PAID" }, _sum: { totalCents: true }, _count: { _all: true } }),
    db.order.findMany({
      where: { userId: id },
      orderBy: { placedAt: "desc" },
      take: 8,
      select: { id: true, orderNumber: true, status: true, paymentStatus: true, totalCents: true, placedAt: true, _count: { select: { items: true } } },
    }),
    db.supportTicket.findMany({
      where: { userId: id },
      orderBy: { createdAt: "desc" },
      take: 6,
      select: { id: true, number: true, subject: true, status: true, priority: true, createdAt: true },
    }),
  ]);
  if (!user) notFound();

  const isSelf = user.id === currentUser.id;
  const isSuper = currentUser.role === "SUPER_ADMIN";
  const staff = (STAFF_ROLES as string[]).includes(user.role);
  const loyalty = user.loyaltyAccount;
  const tier = loyalty ? TIER_LABEL[loyalty.tier] ?? loyalty.tier : null;
  const paidOrders = paidAgg._count._all;
  const paidRevenue = paidAgg._sum.totalCents ?? 0;
  const avgOrder = paidOrders > 0 ? Math.round(paidRevenue / paidOrders) : 0;

  return (
    <div className="space-y-6">
      <Link href="/admin/users" className="inline-flex items-center gap-1.5 text-xs font-bold text-ink-500 hover:text-brand-600">
        <ArrowLeft className="h-3.5 w-3.5" /> All users &amp; staff
      </Link>

      <PageHeader
        title={user.name}
        description={`${staff ? "Staff account" : "Customer account"} · joined ${formatDate(user.createdAt, true)} · ${user.email}`}
        actions={
          <>
            <Badge tone={staff ? "accent" : user.role === "CUSTOMER" ? "neutral" : "brand"}>{roleLabel[user.role] ?? user.role}</Badge>
            <Badge tone={user.status === "ACTIVE" ? "success" : "danger"}>{user.status === "ACTIVE" ? "Active" : "Suspended"}</Badge>
            <Link href={`/admin/orders?q=${encodeURIComponent(user.email)}`} className={buttonClasses("outline", "sm")}>
              <ShoppingCart className="h-3.5 w-3.5" /> Orders by email
            </Link>
          </>
        }
      />

      {user.status === "SUSPENDED" && (
        <Notice tone="danger" title="Account suspended">
          {user.name} cannot sign in and all active sessions have been revoked. Reactivate the account from the controls on the right.
        </Notice>
      )}

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Orders placed" value={user._count.orders} hint={`${paidOrders} paid order${paidOrders === 1 ? "" : "s"} · avg ${formatKES(avgOrder)}`} icon={<ShoppingCart className="h-5 w-5" />} tone="brand" />
        <StatCard label="Lifetime paid revenue" value={formatKES(paidRevenue)} hint={`${user._count.orders - paidOrders} unpaid / cancelled`} icon={<Banknote className="h-5 w-5" />} tone="success" />
        <StatCard
          label="Loyalty"
          value={loyalty ? `${loyalty.points.toLocaleString()} pts` : "Not enrolled"}
          hint={loyalty ? `${tier} · lifetime spend ${formatKES(loyalty.lifetimeSpentCents)}` : "Loyalty account is created after first activity"}
          icon={<Gift className="h-5 w-5" />}
          tone="info"
        />
        <StatCard label="Support tickets" value={user._count.tickets} hint={`${user._count.reviews} review${user._count.reviews === 1 ? "" : "s"} · ${user._count.wishlistItems} wishlist save${user._count.wishlistItems === 1 ? "" : "s"}`} icon={<LifeBuoy className="h-5 w-5" />} tone={user._count.tickets > 0 ? "warning" : "default"} />
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-[1.55fr_1fr]">
        <div className="space-y-6">
          {/* Recent orders */}
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-ink-100 px-5 py-4">
              <div>
                <h2 className="text-base font-extrabold text-ink-900">Recent orders</h2>
                <p className="text-xs text-ink-500">Latest {recentOrders.length} of {user._count.orders} order{user._count.orders === 1 ? "" : "s"} placed with this account</p>
              </div>
              {user._count.orders > 0 && (
                <Link href={`/admin/orders?q=${encodeURIComponent(user.email)}`} className="inline-flex shrink-0 items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700">
                  View all <ArrowRight className="h-3.5 w-3.5" />
                </Link>
              )}
            </div>
            {recentOrders.length === 0 ? (
              <div className="p-5">
                <EmptyState icon={<ShoppingCart className="h-5 w-5" />} title="No orders yet" description="Orders placed with this email, signed in or as a guest, will be searchable from the orders page." />
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[620px] text-sm">
                  <thead className="bg-ink-50/70 text-left text-[11px] font-extrabold uppercase tracking-wider text-ink-500">
                    <tr>
                      <th className="px-5 py-3">Order</th>
                      <th className="px-3 py-3 text-center">Items</th>
                      <th className="px-3 py-3 text-right">Total</th>
                      <th className="px-3 py-3">Payment</th>
                      <th className="px-3 py-3">Status</th>
                      <th className="px-5 py-3 text-right">Placed</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-ink-100">
                    {recentOrders.map((o) => (
                      <tr key={o.id} className="hover:bg-ink-50/40">
                        <td className="px-5 py-3">
                          <Link href={`/admin/orders/${o.id}`} className="font-mono text-xs font-extrabold text-brand-600 hover:underline">
                            {o.orderNumber}
                          </Link>
                        </td>
                        <td className="px-3 py-3 text-center text-ink-600">{o._count.items}</td>
                        <td className="px-3 py-3 text-right font-bold text-ink-900">{formatKES(o.totalCents)}</td>
                        <td className="px-3 py-3">
                          <Badge tone={paymentStatusTone[o.paymentStatus]}>{paymentStatusLabel[o.paymentStatus]}</Badge>
                        </td>
                        <td className="px-3 py-3">
                          <Badge tone={orderStatusTone[o.status]}>{orderStatusLabel[o.status]}</Badge>
                        </td>
                        <td className="px-5 py-3 text-right text-xs text-ink-500">{formatDate(o.placedAt)}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          {/* Saved addresses */}
          <section className="card overflow-hidden">
            <div className="border-b border-ink-100 px-5 py-4">
              <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
                <MapPin className="h-4 w-4 text-brand-600" /> Saved addresses ({user.addresses.length})
              </h2>
              <p className="text-xs text-ink-500">Delivery addresses stored in the customer&apos;s address book</p>
            </div>
            {user.addresses.length === 0 ? (
              <p className="px-5 py-4 text-sm text-ink-500">No saved addresses. Past delivery addresses are always available on the order records.</p>
            ) : (
              <ul className="grid grid-cols-1 gap-0 divide-y divide-ink-100 sm:grid-cols-2 sm:divide-y-0">
                {user.addresses.map((a, i) => (
                  <li key={a.id} className={`p-5 ${i % 2 === 0 ? "sm:border-r sm:border-ink-100" : ""} ${i >= 2 ? "sm:border-t sm:border-ink-100" : ""}`}>
                    <p className="flex flex-wrap items-center gap-2 text-sm font-bold text-ink-900">
                      {a.label}
                      {a.isDefault && <Badge tone="brand">Default</Badge>}
                    </p>
                    <p className="mt-1 text-xs text-ink-600">
                      {a.building ? `${a.building}, ` : ""}
                      {a.estate ? `${a.estate}, ` : ""}
                      {a.town}, {a.county} County
                    </p>
                    {a.directions && <p className="mt-0.5 text-[11px] text-ink-500">Directions: {a.directions}</p>}
                    <p className="mt-1 flex items-center gap-1 text-[11px] text-ink-500">
                      <Phone className="h-3 w-3" /> {a.phone}
                    </p>
                  </li>
                ))}
              </ul>
            )}
          </section>

          {/* Support tickets */}
          <section className="card overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-ink-100 px-5 py-4">
              <div>
                <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
                  <LifeBuoy className="h-4 w-4 text-brand-600" /> Support tickets
                </h2>
                <p className="text-xs text-ink-500">Latest conversations linked to this account</p>
              </div>
              <Link href={`/admin/support?q=${encodeURIComponent(user.email)}`} className="shrink-0 text-xs font-bold text-brand-600 hover:text-brand-700">
                Open inbox →
              </Link>
            </div>
            {tickets.length === 0 ? (
              <p className="px-5 py-4 text-sm text-ink-500">No support tickets linked to this account.</p>
            ) : (
              <ul className="divide-y divide-ink-100">
                {tickets.map((t) => (
                  <li key={t.id}>
                    <Link href={`/admin/support/${t.id}`} className="flex flex-wrap items-center justify-between gap-2 px-5 py-3 transition hover:bg-ink-50/50">
                      <div className="min-w-0">
                        <p className="line-clamp-1 text-sm font-bold text-ink-900">{t.subject}</p>
                        <p className="font-mono text-[11px] text-ink-400">
                          {t.number} · opened {formatDate(t.createdAt, true)}
                        </p>
                      </div>
                      <div className="flex shrink-0 items-center gap-1.5">
                        <Badge tone={PRIORITY_TONE[t.priority] ?? "neutral"}>{t.priority}</Badge>
                        <Badge tone={ticketStatusTone[t.status]}>{ticketStatusLabel[t.status]}</Badge>
                      </div>
                    </Link>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>

        {/* Right column */}
        <div className="space-y-6">
          {/* Profile */}
          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <Users className="h-4 w-4 text-brand-600" /> Profile &amp; contact
            </h2>
            <dl className="mt-3 space-y-3 text-sm">
              <div className="flex items-start gap-2.5">
                <Mail className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
                <div className="min-w-0">
                  <dt className="text-[10px] font-bold uppercase tracking-wide text-ink-400">Email</dt>
                  <dd className="break-all font-semibold text-ink-800">{user.email}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <Phone className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
                <div>
                  <dt className="text-[10px] font-bold uppercase tracking-wide text-ink-400">Phone</dt>
                  <dd className="font-semibold text-ink-800">{user.phone ?? "—"}</dd>
                </div>
              </div>
              <div className="flex items-start gap-2.5">
                <BadgeCheck className="mt-0.5 h-4 w-4 shrink-0 text-ink-400" />
                <div>
                  <dt className="text-[10px] font-bold uppercase tracking-wide text-ink-400">Verification</dt>
                  <dd className="text-xs font-semibold text-ink-700">{user.emailVerifiedAt ? `Email verified ${formatDate(user.emailVerifiedAt)}` : "Email not verified"}</dd>
                </div>
              </div>
            </dl>
            <dl className="mt-4 grid grid-cols-2 gap-3 border-t border-ink-100 pt-3 text-xs">
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-wide text-ink-400">Joined</dt>
                <dd className="mt-0.5 font-semibold text-ink-700">{formatDate(user.createdAt)}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-wide text-ink-400">Last login</dt>
                <dd className="mt-0.5 font-semibold text-ink-700">{user.lastLoginAt ? formatDate(user.lastLoginAt, true) : "Never"}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-wide text-ink-400">Active sessions</dt>
                <dd className="mt-0.5 font-semibold text-ink-700">{user._count.sessions}</dd>
              </div>
              <div>
                <dt className="text-[10px] font-bold uppercase tracking-wide text-ink-400">User ID</dt>
                <dd className="mt-0.5 truncate font-mono text-[10px] text-ink-500" title={user.id}>
                  {user.id}
                </dd>
              </div>
            </dl>
          </section>

          {/* Account controls */}
          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <ShieldCheck className="h-4 w-4 text-emerald-600" /> Account controls
            </h2>
            {isSelf ? (
              <p className="mt-2 rounded-xl bg-ink-50 px-3 py-2.5 text-xs text-ink-500">This is your own account. Ask another Super Admin to change your role or status.</p>
            ) : (
              <>
                <p className="mt-1 text-xs leading-relaxed text-ink-500">
                  Suspending signs the user out of every device immediately. Reactivating lets them sign in again with their existing password.
                </p>
                <div className="mt-3">
                  <ActionButton
                    action={setUserStatusAction}
                    payload={{ userId: user.id, status: user.status === "ACTIVE" ? "SUSPENDED" : "ACTIVE" }}
                    label={user.status === "ACTIVE" ? "Suspend account" : "Reactivate account"}
                    variant={user.status === "ACTIVE" ? "outline" : "primary"}
                    size="sm"
                    confirm={user.status === "ACTIVE" ? `Suspend ${user.email}? They will be signed out immediately.` : undefined}
                  />
                </div>
                {isSuper ? (
                  <div className="mt-4 border-t border-ink-100 pt-4">
                    <SchemaForm
                      action={updateUserRoleFormAction}
                      columns={1}
                      size="sm"
                      fields={[
                        { name: "userId", type: "hidden", defaultValue: user.id },
                        {
                          name: "role",
                          label: "Account role",
                          type: "select",
                          defaultValue: user.role,
                          options: ALL_ROLES.map((r) => ({ value: r, label: roleLabel[r] ?? r })),
                          hint: "Staff roles grant admin portal access. Customers, resellers and suppliers use the storefront portals.",
                        },
                      ]}
                      submitLabel="Update role"
                      pendingText="Saving…"
                    />
                  </div>
                ) : (
                  <p className="mt-4 border-t border-ink-100 pt-3 text-[11px] text-ink-500">
                    Only a Super Admin can change account roles. You can still suspend or reactivate non-admin accounts.
                  </p>
                )}
              </>
            )}
          </section>

          {/* Linked partner accounts */}
          {(user.supplier || user.reseller) && (
            <section className="card p-5">
              <h2 className="text-base font-extrabold text-ink-900">Linked partner accounts</h2>
              <div className="mt-3 space-y-3">
                {user.supplier && (
                  <Link href="/admin/suppliers" className="block rounded-xl border border-ink-100 p-3 transition hover:border-brand-200 hover:bg-brand-50/40">
                    <p className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-widest text-ink-400">
                      <Store className="h-3.5 w-3.5" /> Supplier
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-sm font-bold text-ink-900">
                      {user.supplier.businessName} <Badge tone={supplierStatusTone[user.supplier.status]}>{supplierStatusLabel[user.supplier.status]}</Badge>
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-500">
                      {user.supplier._count.products} product{user.supplier._count.products === 1 ? "" : "s"} · {user.supplier._count.subOrders} sub-order{user.supplier._count.subOrders === 1 ? "" : "s"} · joined{" "}
                      {formatDate(user.supplier.createdAt)}
                    </p>
                  </Link>
                )}
                {user.reseller && (
                  <Link href="/admin/resellers" className="block rounded-xl border border-ink-100 p-3 transition hover:border-brand-200 hover:bg-brand-50/40">
                    <p className="flex items-center gap-2 text-[10px] font-extrabold uppercase tracking-widest text-ink-400">
                      <Users className="h-3.5 w-3.5" /> Reseller
                    </p>
                    <p className="mt-1 flex flex-wrap items-center gap-2 text-sm font-bold text-ink-900">
                      <span className="rounded-md bg-ink-900 px-1.5 py-0.5 font-mono text-[10px] text-white">{user.reseller.code}</span>
                      <Badge tone={user.reseller.status === "APPROVED" ? "success" : user.reseller.status === "PENDING" ? "warning" : "danger"}>{resellerStatusLabel[user.reseller.status] ?? user.reseller.status}</Badge>
                    </p>
                    <p className="mt-0.5 text-[11px] text-ink-500">
                      {user.reseller.totalClicks} clicks · {user.reseller.totalSales} cleared sale{user.reseller.totalSales === 1 ? "" : "s"} · joined {formatDate(user.reseller.createdAt)}
                    </p>
                  </Link>
                )}
              </div>
            </section>
          )}

          {/* Loyalty */}
          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <Wallet className="h-4 w-4 text-emerald-600" /> Loyalty activity
            </h2>
            {!loyalty ? (
              <p className="mt-2 text-xs text-ink-500">No loyalty account yet. Accounts are created when a customer first earns or redeems points.</p>
            ) : (
              <>
                <div className="mt-3 grid grid-cols-2 gap-2 text-center">
                  <div className="rounded-xl bg-ink-50 p-2.5">
                    <p className="text-lg font-black text-ink-900">{loyalty.points.toLocaleString()}</p>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-ink-400">Points balance</p>
                  </div>
                  <div className="rounded-xl bg-brand-50 p-2.5">
                    <p className="text-lg font-black text-brand-700">{tier}</p>
                    <p className="text-[10px] font-bold uppercase tracking-wide text-brand-700/60">Current tier</p>
                  </div>
                </div>
                <p className="mt-2 text-[11px] text-ink-500">Lifetime spend counted for tier progression: {formatKES(loyalty.lifetimeSpentCents)}</p>
                {loyalty.transactions.length === 0 ? (
                  <p className="mt-3 border-t border-ink-100 pt-3 text-xs text-ink-500">No points transactions yet.</p>
                ) : (
                  <ul className="mt-3 divide-y divide-ink-100 border-t border-ink-100 text-xs">
                    {loyalty.transactions.map((tx) => (
                      <li key={tx.id} className="flex items-start justify-between gap-2 py-2">
                        <div className="min-w-0">
                          <p className="font-semibold text-ink-800">
                            {tx.type.charAt(0) + tx.type.slice(1).toLowerCase()} · <span className={tx.points >= 0 ? "text-emerald-700" : "text-red-600"}>{tx.points > 0 ? "+" : ""}{tx.points} pts</span>
                          </p>
                          {tx.note && <p className="line-clamp-1 text-[11px] text-ink-500">{tx.note}</p>}
                        </div>
                        <span className="shrink-0 text-[10px] text-ink-400">{formatDate(tx.createdAt)}</span>
                      </li>
                    ))}
                  </ul>
                )}
              </>
            )}
          </section>
        </div>
      </div>
    </div>
  );
}

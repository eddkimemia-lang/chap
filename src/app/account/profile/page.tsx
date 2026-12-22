import { requireUser } from "@/lib/auth";
import { roleLabel } from "@/lib/status";
import { PasswordForm, ProfileForm } from "@/components/account/AccountForms";

export default async function AccountProfilePage() {
  const user = await requireUser("/account/profile");

  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <div>
        <h1 className="text-2xl font-black tracking-tight text-ink-900">Profile &amp; security</h1>
        <p className="mt-1 text-sm text-ink-500">Manage your personal details and keep your account secure.</p>
      </div>

      <div className="grid gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-400">Email</p>
          <p className="mt-1 truncate text-sm font-extrabold text-ink-900">{user.email}</p>
          <p className={`mt-1 text-[11px] font-bold ${user.emailVerifiedAt ? "text-emerald-700" : "text-amber-700"}`}>
            {user.emailVerifiedAt ? "✓ Verified" : "Not verified yet"}
          </p>
        </div>
        <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-400">Account type</p>
          <p className="mt-1 text-sm font-extrabold text-ink-900">{roleLabel[user.role] ?? user.role}</p>
        </div>
        <div className="rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
          <p className="text-[11px] font-bold uppercase tracking-wider text-ink-400">Account status</p>
          <p className="mt-1 text-sm font-extrabold text-emerald-700">{user.status === "ACTIVE" ? "Active" : user.status}</p>
        </div>
      </div>

      <section className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
        <h2 className="text-base font-extrabold text-ink-900">Profile name &amp; contact</h2>
        <p className="mb-4 mt-0.5 text-xs text-ink-500">Your profile name appears in your account, reviews and order updates. Your email address is used to sign in and cannot be changed online.</p>
        <ProfileForm defaults={{ name: user.name, phone: user.phone ?? "" }} />
      </section>

      <section className="rounded-2xl border border-ink-100 bg-white p-5 shadow-card sm:p-6">
        <h2 className="text-base font-extrabold text-ink-900">Change password</h2>
        <p className="mb-4 mt-0.5 text-xs text-ink-500">Choose a strong password you don&apos;t use on other sites. Tap the eye icon to show or hide each password.</p>
        <PasswordForm />
      </section>
    </div>
  );
}

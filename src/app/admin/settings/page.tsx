import { CheckCircle2, KeyRound, ShieldAlert, Webhook, XCircle } from "lucide-react";
import { requireRole, STAFF_ROLES } from "@/lib/auth";
import { getIntegrationStatus, getSettings } from "@/lib/settings";
import { formatKES } from "@/lib/money";
import { saveSettingsAction } from "@/app/actions/admin-marketing";
import type { SchemaField } from "@/components/ui/SchemaForm";
import { PageHeader, Notice } from "@/components/ui/Misc";
import { Badge } from "@/components/ui/Badge";
import { SchemaForm } from "@/components/ui/SchemaForm";

export const metadata = { title: "Store settings" };

export default async function AdminSettingsPage() {
  const user = await requireRole(STAFF_ROLES, "/admin/settings");
  const s = await getSettings();
  const integrations = getIntegrationStatus();
  const isSuper = user.role === "SUPER_ADMIN";
  const kes = (cents: number) => String(cents / 100);

  const fields: SchemaField[] = [
    // Contact
    { name: "supportEmail", label: "Support email", type: "email", defaultValue: s.supportEmail, hint: "Shown on invoices, emails and help pages" },
    { name: "supportPhone", label: "Support phone", type: "text", defaultValue: s.supportPhone },
    { name: "whatsappNumber", label: "WhatsApp number", type: "text", defaultValue: s.whatsappNumber, placeholder: "254729396174 or 0729396174", hint: "Used for the floating Order on WhatsApp button, product/cart ordering and order help links. Local 07… numbers are converted to 254… automatically.", full: true },
    // COD
    { name: "codEnabled", label: "Enable cash on delivery", type: "checkbox", defaultValue: s.codEnabled, hint: "COD is still limited to counties where the delivery zone allows it" },
    { name: "codMaxKes", label: "Maximum COD order value (KES)", type: "number", step: "0.01", min: 0, defaultValue: kes(s.codMaxCents) },
    { name: "codHighRiskKes", label: "High-risk COD threshold (KES)", type: "number", step: "0.01", min: 0, defaultValue: kes(s.codHighRiskCents), hint: "COD orders above this value require a confirmation call before fulfilment" },
    // Lipa Mdogo Mdogo (installments)
    { name: "lipaMdogoEnabled", label: "Enable Lipa Mdogo Mdogo (weekly installments)", type: "checkbox", defaultValue: s.lipaMdogoEnabled, hint: "Deposit today, then weekly M-Pesa installments. Goods ship once fully paid." },
    { name: "lipaMdogoDepositPct", label: "Lipa Mdogo Mdogo deposit (%)", type: "number", step: 1, min: 10, max: 90, defaultValue: s.lipaMdogoDepositPct, hint: "Percentage of the order total paid today as a deposit (10–90%)." },
    { name: "lipaMdogoInterestPct", label: "Lipa Mdogo Mdogo interest (%)", type: "number", step: 1, min: 0, max: 100, defaultValue: s.lipaMdogoInterestPct, hint: "Flat interest charged on the financed balance (order total minus deposit). Applies to new plans; 0 = interest-free." },
    { name: "lipaMdogoMaxKes", label: "Lipa Mdogo Mdogo maximum order value (KES)", type: "number", step: "0.01", min: 0, defaultValue: kes(s.lipaMdogoMaxCents), hint: "Orders above this value cannot be placed on an installment plan." },
    { name: "freeDeliveryThresholdKes", label: "Free delivery over (KES)", type: "number", step: "0.01", min: 0, defaultValue: kes(s.freeDeliveryThresholdCents), hint: "Set to 0 to disable free-delivery threshold" },
    // Returns & fulfilment
    { name: "returnWindowDays", label: "Return window (days)", type: "number", min: 0, step: 1, defaultValue: s.returnWindowDays, hint: "Commissions and supplier settlements clear after this window" },
    { name: "supplierFulfilmentDeadlineHours", label: "Supplier fulfilment deadline (hours)", type: "number", min: 1, step: 1, defaultValue: s.supplierFulfilmentDeadlineHours, hint: "Time suppliers have to confirm/dispatch before an order is flagged overdue" },
    // Storefront
    { name: "autoApproveReviews", label: "Auto-approve customer reviews", type: "checkbox", defaultValue: s.autoApproveReviews, hint: "Off is recommended — moderate reviews to protect trust" },
    { name: "heroAutoplay", label: "Autoplay hero carousel", type: "checkbox", defaultValue: s.heroAutoplay },
    // Reseller
    { name: "defaultResellerCommissionPct", label: "Default reseller commission (%)", type: "number", step: "0.1", min: 0, max: 50, defaultValue: s.defaultResellerCommissionPct, hint: "Applied when a product has no commission override" },
    { name: "resellerMinPayoutKes", label: "Reseller minimum withdrawal (KES)", type: "number", step: "0.01", min: 0, defaultValue: kes(s.resellerMinPayoutCents) },
    { name: "resellerCookieDays", label: "Referral attribution window (days)", type: "number", min: 1, max: 365, step: 1, defaultValue: s.resellerCookieDays, hint: "How long a reseller's link cookie lasts (last click wins)" },
    // Welcome discount & customer referrals
    { name: "welcomeDiscountPct", label: "New-account welcome discount (%)", type: "number", min: 0, max: 90, step: "0.1", defaultValue: s.welcomeDiscountPct, hint: "Personal one-time coupon emailed to every new customer. Set 0 to disable." },
    { name: "welcomeMinSubtotalKes", label: "Welcome discount minimum spend (KES)", type: "number", min: 0, step: "0.01", defaultValue: kes(s.welcomeMinSubtotalCents) },
    { name: "welcomeMaxDiscountKes", label: "Welcome discount cap (KES)", type: "number", min: 0, step: "0.01", defaultValue: kes(s.welcomeMaxDiscountCents), hint: "Maximum discount on a percentage welcome coupon. Set 0 for no cap." },
    { name: "welcomeCouponDays", label: "Welcome coupon validity (days)", type: "number", min: 1, max: 365, step: 1, defaultValue: s.welcomeCouponDays },
    { name: "referralEnabled", label: "Enable customer referral programme", type: "checkbox", defaultValue: s.referralEnabled, hint: "When on, new sign-ups can use a friend's referral code and referrers earn rewards.", full: true },
    { name: "referralFriendDiscountPct", label: "Referred friend discount (%)", type: "number", min: 0, max: 90, step: "0.1", defaultValue: s.referralFriendDiscountPct, hint: "Boosts the welcome discount for customers who join via a referral link." },
    { name: "referralRewardKes", label: "Referrer reward (KES)", type: "number", min: 0, step: "0.01", defaultValue: kes(s.referralRewardCents), hint: "Fixed-amount coupon issued when the referred friend's first order is delivered." },
    { name: "referralRewardMinSpendKes", label: "Referrer reward minimum spend (KES)", type: "number", min: 0, step: "0.01", defaultValue: kes(s.referralRewardMinSpendCents) },
    { name: "referralRewardExpiryDays", label: "Referrer reward validity (days)", type: "number", min: 1, max: 365, step: 1, defaultValue: s.referralRewardExpiryDays },
    // Loyalty
    { name: "pointsPerKes100", label: "Loyalty points per KES 100 spent", type: "number", min: 0, step: 0.1, defaultValue: s.pointsPerKes100 },
    { name: "loyaltyPointValueKes", label: "Value of 1 loyalty point (KES)", type: "number", min: 0, step: "0.01", defaultValue: kes(s.loyaltyPointValueCents) },
    { name: "loyaltyMaxRedeemPct", label: "Max order value redeemable with points (%)", type: "number", min: 0, max: 100, step: 1, defaultValue: s.loyaltyMaxRedeemPct },
    { name: "plusEarnMultiplier", label: "CHAP Plus earn multiplier (×)", type: "number", min: 1, step: "0.05", defaultValue: s.plusEarnMultiplier },
    { name: "tierPlusKes", label: "CHAP Plus threshold (KES lifetime spend)", type: "number", step: "0.01", min: 0, defaultValue: kes(s.tierPlusCents) },
    { name: "vipEarnMultiplier", label: "CHAP VIP earn multiplier (×)", type: "number", min: 1, step: "0.05", defaultValue: s.vipEarnMultiplier },
    { name: "tierVipKes", label: "CHAP VIP threshold (KES lifetime spend)", type: "number", step: "0.01", min: 0, defaultValue: kes(s.tierVipCents) },
    // Pricing engine
    { name: "paymentFeePct", label: "Payment processing fee (%)", type: "number", step: "0.1", min: 0, max: 20, defaultValue: s.paymentFeePct, hint: "Used by the pricing engine to reserve payment costs from contributions" },
    { name: "deliverySubsidyKes", label: "Delivery subsidy per order (KES)", type: "number", step: "0.01", min: 0, defaultValue: kes(s.deliverySubsidyCents), hint: "Average delivery cost CHAP absorbs per sale — deducted in profit calculations" },
    { name: "lowMarginPct", label: "Low-margin alert threshold (%)", type: "number", step: "0.1", min: 0, max: 90, defaultValue: s.lowMarginPct, hint: "Contribution margin below this is flagged as low margin" },
  ];

  const integrationsList = [
    {
      name: "M-Pesa Daraja (STK Push)",
      configured: integrations.mpesa.enabled,
      detail: integrations.mpesa.simulated
        ? `Simulator mode — demo STK prompts feed the real callback pipeline. No real money moves.${integrations.mpesa.configured ? " (Daraja credentials present but MPESA_SIMULATOR is on)" : ""}`
        : integrations.mpesa.live
          ? `Environment: ${integrations.mpesa.env} · ${integrations.mpesa.mode}${integrations.mpesa.shortcode ? ` · shortcode ${integrations.mpesa.shortcode}` : ""}${integrations.mpesa.tillNumber ? ` · till ${integrations.mpesa.tillNumber}` : ""} · callback configured`
          : `Environment: ${integrations.mpesa.env} · credentials ${integrations.mpesa.configured ? "present" : "missing"} · callback ${integrations.mpesa.callbackConfigured ? "configured" : "not set"}${integrations.mpesa.shortcode ? ` · shortcode ${integrations.mpesa.shortcode}` : ""}${integrations.mpesa.tillNumber ? ` · till ${integrations.mpesa.tillNumber}` : ""}`,
      env: "MPESA_CONSUMER_KEY, MPESA_CONSUMER_SECRET, MPESA_SHORTCODE, MPESA_TILL_NUMBER (Buy Goods), MPESA_PASSKEY, MPESA_CALLBACK_BASE (or MPESA_SIMULATOR=1 for demo mode)",
    },
    { name: "Email (SMTP)", configured: integrations.smtp.configured, detail: integrations.smtp.configured ? `Sending via ${integrations.smtp.host}` : "Falls back to logging emails to the server console", env: "SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASSWORD, SMTP_FROM" },
    { name: "SMS (Africa's Talking)", configured: integrations.sms.configured, detail: integrations.sms.configured ? "Connected to Africa's Talking" : "Not configured — SMS notifications are skipped", env: "AT_USERNAME, AT_API_KEY, AT_SENDER_ID" },
    { name: "WhatsApp Cloud API (Meta)", configured: integrations.whatsapp.configured, detail: integrations.whatsapp.configured ? "Connected to Meta WhatsApp Cloud API" : "Not configured — WhatsApp notifications are skipped", env: "WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_ACCESS_TOKEN" },
    { name: "Object storage", configured: integrations.storage.configured, detail: integrations.storage.provider, env: "S3_ENDPOINT, S3_REGION, S3_BUCKET, S3_ACCESS_KEY_ID, S3_SECRET_ACCESS_KEY, S3_PUBLIC_BASE_URL" },
    { name: "Cron jobs", configured: integrations.cron.configured, detail: integrations.cron.configured ? "Protected by CRON_SECRET" : "CRON_SECRET not set — /api/cron/* requests are refused", env: "CRON_SECRET" },
  ];

  const readOnly: { label: string; value: string }[] = [
    { label: "Support email", value: s.supportEmail },
    { label: "Support phone", value: s.supportPhone },
    { label: "WhatsApp number", value: s.whatsappNumber },
    { label: "Cash on delivery", value: s.codEnabled ? `Enabled up to ${formatKES(s.codMaxCents)} (call above ${formatKES(s.codHighRiskCents)})` : "Disabled" },
    { label: "Lipa Mdogo Mdogo", value: s.lipaMdogoEnabled ? `Enabled · ${s.lipaMdogoDepositPct}% deposit · ${s.lipaMdogoInterestPct}% interest · up to ${formatKES(s.lipaMdogoMaxCents)}` : "Disabled" },
    { label: "Free delivery threshold", value: s.freeDeliveryThresholdCents > 0 ? formatKES(s.freeDeliveryThresholdCents) : "Disabled" },
    { label: "Return window", value: `${s.returnWindowDays} days` },
    { label: "Supplier fulfilment deadline", value: `${s.supplierFulfilmentDeadlineHours} hours` },
    { label: "Auto-approve reviews", value: s.autoApproveReviews ? "On" : "Off" },
    { label: "Default reseller commission", value: `${s.defaultResellerCommissionPct}%` },
    { label: "Reseller minimum withdrawal", value: formatKES(s.resellerMinPayoutCents) },
    { label: "Referral attribution window", value: `${s.resellerCookieDays} days` },
    {
      label: "New-account welcome discount",
      value: s.welcomeDiscountPct > 0 ? `${s.welcomeDiscountPct}% off first order (min. ${formatKES(s.welcomeMinSubtotalCents)}, cap ${formatKES(s.welcomeMaxDiscountCents)}, ${s.welcomeCouponDays} days)` : "Disabled",
    },
    {
      label: "Customer referral programme",
      value: s.referralEnabled
        ? `Friend gets ${s.referralFriendDiscountPct}% · referrer gets ${formatKES(s.referralRewardCents)} (min. spend ${formatKES(s.referralRewardMinSpendCents)}, ${s.referralRewardExpiryDays} days)`
        : "Disabled",
    },
    { label: "Loyalty earn rate", value: `${s.pointsPerKes100} pt per KES 100 · 1 pt = ${formatKES(s.loyaltyPointValueCents)}` },
    { label: "CHAP Plus / VIP thresholds", value: `${formatKES(s.tierPlusCents)} / ${formatKES(s.tierVipCents)}` },
    { label: "Payment fee assumption", value: `${s.paymentFeePct}%` },
    { label: "Delivery subsidy", value: formatKES(s.deliverySubsidyCents) },
    { label: "Low-margin alert threshold", value: `${s.lowMarginPct}%` },
  ];

  return (
    <div className="space-y-6">
      <PageHeader
        title="Store settings"
        description="Commercial controls for the whole platform: contact details, COD risk, returns, loyalty tiers, reseller commissions, payment fee assumptions and pricing guardrails."
      />

      {!isSuper && (
        <Notice tone="warning" title="Read-only — Super Admin required">
          Only a Super Administrator can change store settings. You can review the current configuration below; ask a Super Admin to make changes.
        </Notice>
      )}

      <div className="grid gap-6 xl:grid-cols-[1fr_360px]">
        <div className="space-y-6">
          {isSuper ? (
            <section className="card p-5 sm:p-6">
              <h2 className="mb-1 text-base font-extrabold text-ink-900">Store configuration</h2>
              <p className="mb-5 text-xs text-ink-500">Changes apply immediately across checkout, delivery quotes, loyalty, reseller commissions and the pricing engine.</p>
              <SchemaForm action={saveSettingsAction} fields={fields} submitLabel="Save settings" pendingText="Saving…" />
            </section>
          ) : (
            <section className="card p-5 sm:p-6">
              <h2 className="mb-4 text-base font-extrabold text-ink-900">Current configuration</h2>
              <dl className="grid gap-x-8 gap-y-3 sm:grid-cols-2">
                {readOnly.map((r) => (
                  <div key={r.label} className="border-b border-ink-100 pb-2">
                    <dt className="text-[11px] font-bold uppercase tracking-wide text-ink-400">{r.label}</dt>
                    <dd className="text-sm font-semibold text-ink-800">{r.value}</dd>
                  </div>
                ))}
              </dl>
            </section>
          )}
        </div>

        <aside className="space-y-5">
          <section className="card p-5">
            <h2 className="flex items-center gap-2 text-base font-extrabold text-ink-900">
              <Webhook className="h-4 w-4 text-brand-600" /> Integration status
            </h2>
            <p className="mt-0.5 text-xs text-ink-500">Read from environment variables — configure secrets in .env, never in the database.</p>
            <ul className="mt-4 space-y-3">
              {integrationsList.map((it) => (
                <li key={it.name} className="rounded-xl border border-ink-100 p-3">
                  <p className="flex items-center justify-between gap-2 text-sm font-bold text-ink-900">
                    <span className="flex items-center gap-1.5">
                      {it.configured ? <CheckCircle2 className="h-4 w-4 text-emerald-600" /> : <XCircle className="h-4 w-4 text-ink-300" />}
                      {it.name}
                    </span>
                    <Badge tone={it.configured ? "success" : "neutral"}>{it.configured ? "Configured" : "Not configured"}</Badge>
                  </p>
                  <p className="mt-1 text-[11px] text-ink-500">{it.detail}</p>
                  {!it.configured && (
                    <p className="mt-1 flex items-start gap-1 font-mono text-[10px] leading-relaxed text-ink-400">
                      <KeyRound className="mt-0.5 h-3 w-3 shrink-0" /> {it.env}
                    </p>
                  )}
                </li>
              ))}
            </ul>
          </section>

          <section className="card border-amber-200 p-5 text-xs leading-relaxed text-ink-600">
            <h2 className="flex items-center gap-1.5 text-sm font-extrabold text-ink-900">
              <ShieldAlert className="h-4 w-4 text-amber-500" /> Financial guardrails
            </h2>
            <ul className="mt-2 list-disc space-y-1 pl-4">
              <li>COD orders above the high-risk threshold always require a confirmation call before fulfilment starts.</li>
              <li>Setting COD max below the high-risk threshold blocks high-risk COD entirely — set the high-risk value to at least the max you want to accept without a call (it must not exceed the max).</li>
              <li>Loyalty points cannot be redeemed beyond the max redeem percentage of an order.</li>
              <li>Every settings change is written to the audit log with the previous and new values.</li>
            </ul>
          </section>
        </aside>
      </div>
    </div>
  );
}

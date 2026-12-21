"use client";

import { useActionState, useState } from "react";
import Link from "next/link";
import { CheckCircle2, Plus, Printer, Trash2 } from "lucide-react";
import { b2bQuoteAction, resellerApplyAction, supplierApplyAction } from "@/app/actions/public";
import { Field } from "@/components/ui/Form";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { buttonClasses } from "@/components/ui/Button";
import type { ActionState } from "@/lib/form";
import { formatKES } from "@/lib/money";

function Alert({ state }: { state: ActionState }) {
  if (!state) return null;
  return (
    <div
      role="alert"
      className={
        state.ok
          ? "rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
          : "rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm font-medium text-red-800"
      }
    >
      {state.message}
    </div>
  );
}

// ─── Reseller application ────────────────────────────────────────────────────

export function ResellerApplyForm({ counties, defaults }: { counties: string[]; defaults: { fullName: string; phone: string } }) {
  const [state, formAction] = useActionState<ActionState, FormData>(resellerApplyAction, null);

  if (state?.ok) {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-6 text-center sm:p-8">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
        <h2 className="mt-3 text-xl font-black text-ink-900">You&apos;re in!</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-emerald-900">{state.message}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link href="/reseller" className={buttonClasses("primary", "md")}>
            Go to reseller dashboard
          </Link>
          <Link href="/products" className={buttonClasses("outline", "md")}>
            Browse products to share
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <Alert state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Full name" htmlFor="rs-name" required>
          <input id="rs-name" name="fullName" required defaultValue={defaults.fullName} className="input" />
        </Field>
        <Field label="County" htmlFor="rs-county" required>
          <select id="rs-county" name="county" required defaultValue="" className="input">
            <option value="">Select your county</option>
            {counties.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Phone number" htmlFor="rs-phone" required hint="For account contact">
          <input id="rs-phone" name="phone" type="tel" required defaultValue={defaults.phone} placeholder="0712 345 678" className="input" />
        </Field>
        <Field label="M-Pesa payout number" htmlFor="rs-payout" required hint="Commissions are paid to this number">
          <input id="rs-payout" name="payoutPhone" type="tel" required defaultValue={defaults.phone} placeholder="0712 345 678" className="input" />
        </Field>
        <Field label="How did you hear about us? (optional)" htmlFor="rs-source" className="sm:col-span-2">
          <input id="rs-source" name="referralSource" placeholder="e.g. TikTok, a friend, WhatsApp group" className="input" />
        </Field>
      </div>
      <label className="flex items-start gap-2.5 text-xs text-ink-500">
        <input type="checkbox" required className="mt-0.5 h-4 w-4 rounded border-ink-300 accent-brand-600" />
        <span>
          I agree to the{" "}
          <Link href="/terms" className="font-bold text-brand-600 underline">
            programme terms
          </Link>{" "}
          and confirm I won&apos;t use spam, misleading claims or bid on CHAP branded search terms. Self-referrals don&apos;t earn commission.
        </span>
      </label>
      <SubmitButton className="w-full" size="lg" pendingText="Submitting application…">
        Join the reseller programme — free
      </SubmitButton>
    </form>
  );
}

// ─── Supplier application ────────────────────────────────────────────────────

export function SupplierApplyForm({ defaults }: { defaults: { contactPerson: string; email: string; phone: string } }) {
  const [state, formAction] = useActionState<ActionState, FormData>(supplierApplyAction, null);

  if (state?.ok) {
    return (
      <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-6 text-center sm:p-8">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
        <h2 className="mt-3 text-xl font-black text-ink-900">Application submitted</h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-emerald-900">{state.message}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          <Link href="/supplier" className={buttonClasses("primary", "md")}>
            Open supplier portal
          </Link>
          <Link href="/suppliers" className={buttonClasses("outline", "md")}>
            Back to supplier info
          </Link>
        </div>
      </div>
    );
  }

  return (
    <form action={formAction} className="space-y-4">
      <Alert state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Registered business name" htmlFor="sp-biz" required>
          <input id="sp-biz" name="businessName" required placeholder="e.g. Savvy Electronics Ltd" className="input" />
        </Field>
        <Field label="Contact person" htmlFor="sp-contact" required>
          <input id="sp-contact" name="contactPerson" required defaultValue={defaults.contactPerson} className="input" />
        </Field>
        <Field label="Business phone" htmlFor="sp-phone" required>
          <input id="sp-phone" name="phone" type="tel" required defaultValue={defaults.phone} placeholder="0712 345 678" className="input" />
        </Field>
        <Field label="Business email" htmlFor="sp-email" required>
          <input id="sp-email" name="email" type="email" required defaultValue={defaults.email} className="input" />
        </Field>
        <Field label="Location (town / county)" htmlFor="sp-location" required>
          <input id="sp-location" name="location" required placeholder="e.g. Nairobi CBD, Nairobi" className="input" />
        </Field>
        <Field label="Product categories you supply" htmlFor="sp-cats" required hint="Comma separated, e.g. Electronics, Phone Accessories">
          <input id="sp-cats" name="categories" required placeholder="Electronics, Home Appliances" className="input" />
        </Field>
        <Field label="Business registration no. (optional)" htmlFor="sp-reg">
          <input id="sp-reg" name="regNumber" placeholder="e.g. PVT-XXXXXX" className="input" />
        </Field>
        <Field label="KRA PIN (optional)" htmlFor="sp-kra">
          <input id="sp-kra" name="kraPin" placeholder="P0512XXXXXX" className="input" />
        </Field>
        <Field label="Orders you can fulfil per day" htmlFor="sp-cap">
          <input id="sp-cap" name="capacity" type="number" min={1} placeholder="e.g. 50" className="input" />
        </Field>
        <Field label="Return policy window (days)" htmlFor="sp-returns">
          <input id="sp-returns" name="returnPolicyDays" type="number" min={1} max={30} defaultValue={7} className="input" />
        </Field>
        <Field label="Payout method" htmlFor="sp-method" required>
          <select id="sp-method" name="payoutMethod" required defaultValue="MPESA" className="input">
            <option value="MPESA">M-Pesa</option>
            <option value="BANK">Bank transfer</option>
          </select>
        </Field>
        <Field label="Payout details" htmlFor="sp-payout" required hint="M-Pesa number or bank name, account name & number">
          <input id="sp-payout" name="payoutDetails" required placeholder="e.g. 0712 345 678 (registered name)" className="input" />
        </Field>
        <Field label="Tell us about your business (optional)" htmlFor="sp-notes" className="sm:col-span-2">
          <textarea id="sp-notes" name="notes" rows={3} placeholder="Brands you carry, warehouses, delivery capability…" className="input" />
        </Field>
      </div>
      <label className="flex items-start gap-2.5 text-xs text-ink-500">
        <input type="checkbox" required className="mt-0.5 h-4 w-4 rounded border-ink-300 accent-brand-600" />
        <span>
          I confirm the information is accurate and agree to CHAP&apos;s{" "}
          <Link href="/terms" className="font-bold text-brand-600 underline">
            marketplace terms
          </Link>
          , including product authenticity, fulfilment deadlines and returns handling.
        </span>
      </label>
      <SubmitButton className="w-full" size="lg" pendingText="Submitting application…">
        Apply to sell on CHAP
      </SubmitButton>
    </form>
  );
}

// ─── B2B quote form ──────────────────────────────────────────────────────────

type QuoteRow = { name: string; quantity: number; notes: string };

export function B2BQuoteForm({ counties, defaultCounty }: { counties: string[]; defaultCounty?: string }) {
  const [state, formAction] = useActionState<ActionState, FormData>(b2bQuoteAction, null);
  const [rows, setRows] = useState<QuoteRow[]>([{ name: "", quantity: 1, notes: "" }]);

  const update = (i: number, patch: Partial<QuoteRow>) => setRows((r) => r.map((row, idx) => (idx === i ? { ...row, ...patch } : row)));
  const addRow = () => setRows((r) => (r.length >= 15 ? r : [...r, { name: "", quantity: 1, notes: "" }]));
  const removeRow = (i: number) => setRows((r) => (r.length === 1 ? r : r.filter((_, idx) => idx !== i)));

  if (state?.ok) {
    const match = state.message.match(/\/b2b\/quote\/[A-Z0-9-]+/);
    return (
      <div className="rounded-3xl border border-emerald-200 bg-emerald-50 p-6 text-center sm:p-8">
        <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-600" />
        <h2 className="mt-3 text-xl font-black text-ink-900">Quote request received</h2>
        <p className="mx-auto mt-2 max-w-lg text-sm text-emerald-900">{state.message}</p>
        <div className="mt-5 flex flex-wrap justify-center gap-2">
          {match && (
            <Link href={match[0]} className={buttonClasses("primary", "md")}>
              View my quote request
            </Link>
          )}
          <Link href="/products" className={buttonClasses("outline", "md")}>
            Browse catalogue
          </Link>
        </div>
      </div>
    );
  }

  const itemsJson = JSON.stringify(rows.filter((r) => r.name.trim()).map((r) => ({ name: r.name.trim(), quantity: Math.max(1, Math.floor(r.quantity || 1)), notes: r.notes.trim() || undefined })));

  return (
    <form action={formAction} className="space-y-5">
      <Alert state={state} />
      <input type="hidden" name="items" value={itemsJson} />

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Business / organisation name" htmlFor="b2b-biz" required>
          <input id="b2b-biz" name="businessName" required placeholder="e.g. Acme Solutions Ltd" className="input" />
        </Field>
        <Field label="Contact person" htmlFor="b2b-contact" required>
          <input id="b2b-contact" name="contactName" required className="input" />
        </Field>
        <Field label="Work email" htmlFor="b2b-email" required>
          <input id="b2b-email" name="email" type="email" required placeholder="procurement@company.co.ke" className="input" />
        </Field>
        <Field label="Phone number" htmlFor="b2b-phone" required>
          <input id="b2b-phone" name="phone" type="tel" required placeholder="0712 345 678" className="input" />
        </Field>
        <Field label="Delivery county" htmlFor="b2b-county" required>
          <select id="b2b-county" name="county" required defaultValue={defaultCounty ?? ""} className="input">
            <option value="">Select county</option>
            {counties.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Delivery town / city" htmlFor="b2b-town">
          <input id="b2b-town" name="deliveryTown" placeholder="e.g. Westlands, Nairobi" className="input" />
        </Field>
      </div>

      <div>
        <div className="mb-2 flex items-center justify-between">
          <p className="label !mb-0">Items you need</p>
          <button type="button" onClick={addRow} className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700">
            <Plus className="h-3.5 w-3.5" /> Add item
          </button>
        </div>
        <div className="space-y-2.5">
          {rows.map((row, i) => (
            <div key={i} className="grid gap-2 rounded-xl border border-ink-100 bg-ink-50/50 p-3 sm:grid-cols-[1fr_90px_1fr_auto]">
              <input
                value={row.name}
                onChange={(e) => update(i, { name: e.target.value })}
                placeholder={`Item ${i + 1} — e.g. HP ProBook 450 G9 laptop`}
                aria-label={`Item ${i + 1} name`}
                className="input"
              />
              <input
                type="number"
                min={1}
                value={row.quantity}
                onChange={(e) => update(i, { quantity: Number(e.target.value) })}
                aria-label={`Item ${i + 1} quantity`}
                className="input"
              />
              <input
                value={row.notes}
                onChange={(e) => update(i, { notes: e.target.value })}
                placeholder="Specs / notes (optional)"
                aria-label={`Item ${i + 1} notes`}
                className="input"
              />
              <button
                type="button"
                onClick={() => removeRow(i)}
                disabled={rows.length === 1}
                aria-label={`Remove item ${i + 1}`}
                className="grid h-11 w-11 place-items-center rounded-xl border border-ink-200 bg-white text-ink-400 hover:text-red-600 disabled:opacity-40"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>
          ))}
        </div>
        <p className="mt-2 text-xs text-ink-400">Estimated indicative value: {formatKES(0)} — our team will price each line and send a formal quotation.</p>
      </div>

      <Field label="Additional requirements (optional)" htmlFor="b2b-notes">
        <textarea id="b2b-notes" name="notes" rows={3} placeholder="Delivery timelines, invoicing/LPO requirements, branding, warranty needs…" className="input" />
      </Field>

      <SubmitButton size="lg" className="w-full" pendingText="Sending request…">
        Request a quotation
      </SubmitButton>
      <p className="text-center text-xs text-ink-400">No obligation. We respond with a formal quotation within 1 business day.</p>
    </form>
  );
}

// ─── Print button ────────────────────────────────────────────────────────────

export function PrintButton({ label = "Print / Save as PDF" }: { label?: string }) {
  return (
    <button type="button" onClick={() => window.print()} className={buttonClasses("primary", "md", "no-print")}>
      <Printer className="h-4 w-4" /> {label}
    </button>
  );
}

"use client";

import { useActionState, useEffect, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { CheckCircle2, Heart, Loader2, MapPin, Pencil, Plus, Star, Trash2, X } from "lucide-react";
import {
  cancelMyOrderAction,
  changePasswordAction,
  deleteAddressAction,
  replyTicketAction,
  requestReturnAction,
  saveAddressAction,
  setDefaultAddressAction,
  updateProfileAction,
  createTicketAction,
} from "@/app/actions/account";
import { toggleWishlistAction } from "@/app/actions/wishlist";
import { Field } from "@/components/ui/Form";
import { PasswordInput } from "@/components/ui/PasswordInput";
import { SubmitButton } from "@/components/ui/SubmitButton";
import { buttonClasses } from "@/components/ui/Button";
import type { ActionState } from "@/lib/form";
import { cn } from "@/lib/utils";

function Banner({ state }: { state: ActionState }) {
  if (!state) return null;
  return (
    <div
      role="status"
      className={cn(
        "rounded-xl px-4 py-3 text-sm font-medium",
        state.ok ? "border border-emerald-200 bg-emerald-50 text-emerald-800" : "border border-red-200 bg-red-50 text-red-800",
      )}
    >
      {state.message}
    </div>
  );
}

// ─── Profile ─────────────────────────────────────────────────────────────────

export function ProfileForm({ defaults }: { defaults: { name: string; phone: string } }) {
  const [state, formAction] = useActionState<ActionState, FormData>(updateProfileAction, null);
  return (
    <form action={formAction} className="space-y-4">
      <Banner state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Profile name" htmlFor="pf-name" required hint="This is the name shown on your account and order updates">
          <input id="pf-name" name="name" required minLength={2} maxLength={80} autoComplete="name" defaultValue={defaults.name} className="input" />
        </Field>
        <Field label="Phone number" htmlFor="pf-phone" hint="Used for delivery updates and M-Pesa">
          <input id="pf-phone" name="phone" type="tel" defaultValue={defaults.phone} placeholder="0712 345 678" className="input" />
        </Field>
      </div>
      <SubmitButton pendingText="Saving…">Save changes</SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const [state, formAction] = useActionState<ActionState, FormData>(changePasswordAction, null);
  return (
    <form action={formAction} className="space-y-4">
      <Banner state={state} />
      <Field label="Current password" htmlFor="cp-current" required>
        <PasswordInput id="cp-current" name="currentPassword" required autoComplete="current-password" placeholder="Current password" />
      </Field>
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="New password" htmlFor="cp-new" required hint="At least 8 characters, letters & numbers">
          <PasswordInput id="cp-new" name="newPassword" required minLength={8} autoComplete="new-password" placeholder="New password" />
        </Field>
        <Field label="Confirm new password" htmlFor="cp-confirm" required>
          <PasswordInput id="cp-confirm" name="confirmPassword" required minLength={8} autoComplete="new-password" placeholder="Confirm new password" />
        </Field>
      </div>
      <SubmitButton variant="dark" pendingText="Updating…">
        Change password
      </SubmitButton>
    </form>
  );
}

// ─── Addresses ───────────────────────────────────────────────────────────────

export type AddressRow = {
  id: string;
  label: string;
  county: string;
  town: string;
  estate: string | null;
  building: string | null;
  directions: string | null;
  phone: string;
  isDefault: boolean;
};

function AddressForm({
  counties,
  editing,
  onDone,
}: {
  counties: string[];
  editing: AddressRow | null;
  onDone: () => void;
}) {
  const [state, formAction] = useActionState<ActionState, FormData>(saveAddressAction, null);
  useEffect(() => {
    if (state?.ok) onDone();
  }, [state, onDone]);
  return (
    <form action={formAction} className="space-y-4 rounded-2xl border border-brand-200 bg-brand-50/40 p-4 sm:p-5">
      <div className="flex items-center justify-between">
        <h3 className="text-sm font-extrabold text-ink-900">{editing ? "Edit address" : "Add a new address"}</h3>
        <button type="button" onClick={onDone} className="text-xs font-bold text-ink-500 hover:text-ink-800">
          Cancel
        </button>
      </div>
      {editing && <input type="hidden" name="id" value={editing.id} />}
      <Banner state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Label" htmlFor="ad-label" hint="e.g. Home, Office, Upcountry">
          <input id="ad-label" name="label" defaultValue={editing?.label ?? "Home"} className="input" />
        </Field>
        <Field label="Phone number for this address" htmlFor="ad-phone" required>
          <input id="ad-phone" name="phone" type="tel" required defaultValue={editing?.phone ?? ""} placeholder="0712 345 678" className="input" />
        </Field>
        <Field label="County" htmlFor="ad-county" required>
          <select id="ad-county" name="county" required defaultValue={editing?.county ?? ""} className="input">
            <option value="">Select county</option>
            {counties.map((c) => (
              <option key={c} value={c}>
                {c}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Town / area" htmlFor="ad-town" required>
          <input id="ad-town" name="town" required defaultValue={editing?.town ?? ""} placeholder="e.g. Nakuru" className="input" />
        </Field>
        <Field label="Estate / street" htmlFor="ad-estate">
          <input id="ad-estate" name="estate" defaultValue={editing?.estate ?? ""} placeholder="e.g. Milimani" className="input" />
        </Field>
        <Field label="Building / house" htmlFor="ad-building">
          <input id="ad-building" name="building" defaultValue={editing?.building ?? ""} placeholder="e.g. Sunrise Apartments B4" className="input" />
        </Field>
        <Field label="Directions / landmark" htmlFor="ad-directions" className="sm:col-span-2">
          <textarea id="ad-directions" name="directions" rows={2} defaultValue={editing?.directions ?? ""} placeholder="Near…" className="input min-h-[64px]" />
        </Field>
      </div>
      <label className="flex items-center gap-2 text-sm text-ink-700">
        <input type="checkbox" name="isDefault" defaultChecked={editing?.isDefault ?? false} className="h-4 w-4 rounded border-ink-300 accent-brand-600" />
        Make this my default delivery address
      </label>
      <SubmitButton pendingText="Saving address…">{editing ? "Save address" : "Add address"}</SubmitButton>
    </form>
  );
}

export function AddressManager({ addresses, counties }: { addresses: AddressRow[]; counties: string[] }) {
  const router = useRouter();
  const [mode, setMode] = useState<"idle" | "new" | string>("idle");
  const [busyId, setBusyId] = useState<string | null>(null);
  const [, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  const editing = mode !== "idle" && mode !== "new" ? addresses.find((a) => a.id === mode) ?? null : null;

  const act = (id: string, fn: () => Promise<ActionState>) => {
    setError(null);
    setBusyId(id);
    startTransition(async () => {
      const res = await fn();
      if (res && !res.ok) setError(res.message);
      setBusyId(null);
      router.refresh();
    });
  };

  return (
    <div className="space-y-4">
      {error && <p className="rounded-xl bg-red-50 px-4 py-2.5 text-sm font-medium text-red-700">{error}</p>}

      {mode === "idle" ? (
        <button type="button" onClick={() => setMode("new")} className={buttonClasses("primary", "md")}>
          <Plus className="h-4 w-4" /> Add new address
        </button>
      ) : (
        <AddressForm key={mode} counties={counties} editing={editing} onDone={() => setMode("idle")} />
      )}

      {addresses.length === 0 ? (
        <div className="rounded-2xl border border-dashed border-ink-200 bg-white p-8 text-center">
          <MapPin className="mx-auto h-8 w-8 text-ink-300" />
          <p className="mt-2 text-sm font-semibold text-ink-700">No saved addresses yet</p>
          <p className="mt-1 text-xs text-ink-500">Save an address to check out faster next time.</p>
        </div>
      ) : (
        <div className="grid gap-3 sm:grid-cols-2">
          {addresses.map((a) => (
            <div
              key={a.id}
              className={cn(
                "flex flex-col rounded-2xl border bg-white p-4 shadow-card",
                a.isDefault ? "border-brand-300 ring-2 ring-brand-500/10" : "border-ink-100",
              )}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <p className="flex items-center gap-2 text-sm font-extrabold text-ink-900">
                    {a.label}
                    {a.isDefault && (
                      <span className="inline-flex items-center gap-1 rounded-full bg-brand-50 px-2 py-0.5 text-[10px] font-extrabold uppercase tracking-wide text-brand-700">
                        <Star className="h-3 w-3 fill-brand-600 text-brand-600" /> Default
                      </span>
                    )}
                  </p>
                  <p className="mt-1 text-sm text-ink-600">
                    {[a.building, a.estate].filter(Boolean).join(", ")}
                    {a.building || a.estate ? ", " : ""}
                    {a.town}, {a.county}
                  </p>
                  {a.directions && <p className="mt-0.5 text-xs text-ink-400">{a.directions}</p>}
                  <p className="mt-1 text-xs font-semibold text-ink-500">{a.phone}</p>
                </div>
              </div>
              <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-ink-100 pt-3">
                <button type="button" onClick={() => setMode(a.id)} className="inline-flex items-center gap-1 text-xs font-bold text-brand-600 hover:text-brand-700">
                  <Pencil className="h-3.5 w-3.5" /> Edit
                </button>
                {!a.isDefault && (
                  <button
                    type="button"
                    disabled={busyId === a.id}
                    onClick={() => act(a.id, () => setDefaultAddressAction(a.id))}
                    className="inline-flex items-center gap-1 text-xs font-bold text-ink-600 hover:text-ink-900 disabled:opacity-50"
                  >
                    {busyId === a.id ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <CheckCircle2 className="h-3.5 w-3.5" />} Make default
                  </button>
                )}
                <button
                  type="button"
                  disabled={busyId === a.id}
                  onClick={() => {
                    if (confirm("Remove this address?")) act(a.id, () => deleteAddressAction(a.id));
                  }}
                  className="ml-auto inline-flex items-center gap-1 text-xs font-bold text-red-600 hover:text-red-700 disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" /> Remove
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Support ─────────────────────────────────────────────────────────────────

export function NewTicketForm({ orders }: { orders: { orderNumber: string }[] }) {
  const [state, formAction] = useActionState<ActionState, FormData>(createTicketAction, null);
  const [open, setOpen] = useState(false);
  if (!open) {
    return (
      <button type="button" onClick={() => setOpen(true)} className={buttonClasses("primary", "md")}>
        <Plus className="h-4 w-4" /> New support ticket
      </button>
    );
  }
  return (
    <form action={formAction} className="space-y-4 rounded-2xl border border-ink-100 bg-white p-5 shadow-card">
      <div className="flex items-center justify-between">
        <h2 className="text-base font-extrabold text-ink-900">Open a support ticket</h2>
        <button type="button" onClick={() => setOpen(false)} aria-label="Close" className="grid h-8 w-8 place-items-center rounded-lg text-ink-400 hover:bg-ink-50">
          <X className="h-4 w-4" />
        </button>
      </div>
      <Banner state={state} />
      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Subject" htmlFor="tk-subject" required className="sm:col-span-2">
          <input id="tk-subject" name="subject" required placeholder="Brief summary of the issue" className="input" />
        </Field>
        <Field label="Category" htmlFor="tk-category">
          <select id="tk-category" name="category" defaultValue="Order issue" className="input">
            <option>Order issue</option>
            <option>Delivery</option>
            <option>Payment / refund</option>
            <option>Product question</option>
            <option>Return request</option>
            <option>Account</option>
            <option>Other</option>
          </select>
        </Field>
        <Field label="Related order (optional)" htmlFor="tk-order">
          <select id="tk-order" name="orderNumber" defaultValue="" className="input">
            <option value="">Not about a specific order</option>
            {orders.map((o) => (
              <option key={o.orderNumber} value={o.orderNumber}>
                {o.orderNumber}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Message" htmlFor="tk-message" required className="sm:col-span-2" hint="At least 10 characters — include as much detail as possible.">
          <textarea id="tk-message" name="message" required minLength={10} rows={4} placeholder="Tell us what happened…" className="input" />
        </Field>
      </div>
      <SubmitButton pendingText="Submitting ticket…">Submit ticket</SubmitButton>
    </form>
  );
}

export function ReplyForm({ ticketId, closed }: { ticketId: string; closed?: boolean }) {
  const [state, formAction] = useActionState<ActionState, FormData>(replyTicketAction, null);
  return (
    <form action={formAction} className="space-y-3">
      <input type="hidden" name="ticketId" value={ticketId} />
      <Banner state={state} />
      <textarea name="body" required rows={3} placeholder={closed ? "Reply to re-open this ticket…" : "Write a reply…"} className="input" aria-label="Reply message" />
      <SubmitButton size="sm" pendingText="Sending…">
        Send reply
      </SubmitButton>
    </form>
  );
}

// ─── Order actions ───────────────────────────────────────────────────────────

export function OrderActions({ orderId, canCancel, canReturn }: { orderId: string; canCancel: boolean; canReturn: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<ActionState>(null);
  const [showReturn, setShowReturn] = useState(false);
  const [returnState, returnAction] = useActionState<ActionState, FormData>(requestReturnAction, null);

  if (!canCancel && !canReturn) return null;

  return (
    <div className="space-y-3">
      {message && <Banner state={message} />}
      {returnState && <Banner state={returnState} />}
      <div className="flex flex-wrap gap-2">
        {canCancel && (
          <button
            type="button"
            disabled={pending}
            onClick={() => {
              if (!confirm("Cancel this order? Reserved stock will be released.")) return;
              startTransition(async () => {
                const res = await cancelMyOrderAction(orderId);
                setMessage(res);
                router.refresh();
              });
            }}
            className={buttonClasses("outline", "sm")}
          >
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : null} Cancel order
          </button>
        )}
        {canReturn && !showReturn && (
          <button type="button" onClick={() => setShowReturn(true)} className={buttonClasses("outline", "sm")}>
            Request a return / refund
          </button>
        )}
      </div>
      {showReturn && (
        <form action={returnAction} className="space-y-3 rounded-2xl border border-ink-100 bg-white p-4 shadow-card">
          <input type="hidden" name="orderId" value={orderId} />
          <Field label="Why are you returning this order?" htmlFor="ret-reason" required hint="At least 10 characters. Our team will contact you within 24 hours.">
            <textarea id="ret-reason" name="reason" required minLength={10} rows={3} placeholder="Describe the issue with the product or delivery…" className="input" />
          </Field>
          <div className="flex gap-2">
            <SubmitButton size="sm" pendingText="Submitting…">
              Submit return request
            </SubmitButton>
            <button type="button" onClick={() => setShowReturn(false)} className={buttonClasses("ghost", "sm")}>
              Cancel
            </button>
          </div>
        </form>
      )}
    </div>
  );
}

// ─── Wishlist ────────────────────────────────────────────────────────────────

export function WishlistRemoveButton({ productId }: { productId: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button
      type="button"
      aria-label="Remove from wishlist"
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          await toggleWishlistAction(productId);
          router.refresh();
        })
      }
      className="grid h-8 w-8 place-items-center rounded-full bg-white/95 text-red-500 shadow-md ring-1 ring-ink-100 transition hover:bg-red-50 disabled:opacity-60"
    >
      {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Heart className="h-4 w-4 fill-red-500" />}
    </button>
  );
}

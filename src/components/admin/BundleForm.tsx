"use client";

import { useActionState, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { Check } from "lucide-react";
import { Field } from "@/components/ui/Form";
import { SubmitButton } from "@/components/ui/SubmitButton";
import type { ActionState } from "@/lib/form";
import { formatKES } from "@/lib/money";
import { cn } from "@/lib/utils";

export type BundleFormProduct = { id: string; name: string; priceCents: number; imageUrl: string | null };
export type BundleFormValues = {
  id?: string;
  name?: string;
  type?: string;
  discountPct?: number;
  fixedPriceCents?: number | null;
  imageUrl?: string | null;
  active?: boolean;
  productIds?: string[];
};

/** Admin bundle builder: pick products with checkboxes and preview the bundle price live. */
export function BundleForm({
  action,
  products,
  bundle,
  submitLabel,
}: {
  action: (prev: ActionState, fd: FormData) => Promise<ActionState>;
  products: BundleFormProduct[];
  bundle?: BundleFormValues;
  submitLabel: string;
}) {
  const b = bundle ?? {};
  const [state, formAction] = useActionState<ActionState, FormData>(action, null);
  const [selected, setSelected] = useState<string[]>(b.productIds ?? []);
  const [discount, setDiscount] = useState<number>(b.discountPct ?? 10);
  const [fixedKes, setFixedKes] = useState<string>(b.fixedPriceCents ? String(b.fixedPriceCents / 100) : "");
  const [type, setType] = useState<string>(b.type ?? "MANUAL");
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();

  useEffect(() => {
    if (state?.ok) router.refresh();
  }, [state, router]);

  const regularTotal = products.filter((p) => selected.includes(p.id)).reduce((s, p) => s + p.priceCents, 0);
  const fixedCents = Number(fixedKes) > 0 ? Math.round(Number(fixedKes) * 100) : null;
  const bundlePrice = fixedCents ?? Math.round(regularTotal * (1 - Math.max(0, Math.min(90, discount || 0)) / 100));
  const savings = Math.max(0, regularTotal - bundlePrice);

  const toggle = (id: string) => setSelected((cur) => (cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]));

  return (
    <form ref={formRef} action={formAction} className="space-y-4">
      {state && (
        <div role="status" className={cn("rounded-xl px-4 py-2.5 text-sm font-medium", state.ok ? "border border-emerald-200 bg-emerald-50 text-emerald-800" : "border border-red-200 bg-red-50 text-red-800")}>
          {state.message}
        </div>
      )}
      {b.id && <input type="hidden" name="id" value={b.id} />}
      {selected.map((id) => (
        <input key={id} type="hidden" name="productIds" value={id} />
      ))}

      <div className="grid gap-4 sm:grid-cols-2">
        <Field label="Bundle name" htmlFor="bundle-name" required className="sm:col-span-2">
          <input id="bundle-name" name="name" defaultValue={b.name ?? ""} required placeholder="e.g. Laptop Starter Kit" className="input" />
        </Field>
        <Field label="Bundle type" htmlFor="bundle-type">
          <select id="bundle-type" name="type" value={type} onChange={(e) => setType(e.target.value)} className="input">
            <option value="MANUAL">Manual bundle</option>
            <option value="AUTO">Auto bundle</option>
          </select>
        </Field>
        <Field label="Active" htmlFor="bundle-active">
          <label className="flex h-11 cursor-pointer items-center gap-2.5 text-sm font-semibold text-ink-800">
            <input id="bundle-active" type="checkbox" name="active" defaultChecked={b.active ?? true} className="h-4 w-4 rounded border-ink-300 accent-brand-600" />
            Show this bundle on product pages
          </label>
        </Field>
        <Field label="Discount %" htmlFor="bundle-discount" hint="Used when no fixed price is set (0–90)">
          <input id="bundle-discount" name="discountPct" type="number" min={0} max={90} step="0.5" value={discount} onChange={(e) => setDiscount(Number(e.target.value))} className="input" />
        </Field>
        <Field label="Fixed bundle price (KES, optional)" htmlFor="bundle-fixed" hint="Overrides the % discount when set">
          <input id="bundle-fixed" name="fixedPriceKes" type="number" min={0} step="0.01" value={fixedKes} onChange={(e) => setFixedKes(e.target.value)} placeholder="Leave blank to use % discount" className="input" />
        </Field>
        <Field label="Image URL (optional)" htmlFor="bundle-image" className="sm:col-span-2">
          <input id="bundle-image" name="imageUrl" defaultValue={b.imageUrl ?? ""} placeholder="/products/… or https://…" className="input" />
        </Field>
      </div>

      <div>
        <div className="mb-1.5 flex items-center justify-between">
          <label className="text-xs font-semibold text-ink-700">Products in this bundle ({selected.length} selected)</label>
          <button type="button" onClick={() => setSelected([])} className="text-[11px] font-bold text-ink-500 hover:text-ink-800">
            Clear selection
          </button>
        </div>
        {products.length === 0 ? (
          <p className="rounded-xl border border-dashed border-ink-200 p-4 text-xs text-ink-500">No active products available.</p>
        ) : (
          <ul className="max-h-72 space-y-1 overflow-y-auto rounded-xl border border-ink-200 p-1.5">
            {products.map((p) => {
              const on = selected.includes(p.id);
              return (
                <li key={p.id}>
                  <button
                    type="button"
                    onClick={() => toggle(p.id)}
                    aria-pressed={on}
                    className={cn(
                      "flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-sm transition",
                      on ? "bg-brand-50 text-brand-800" : "text-ink-700 hover:bg-ink-50",
                    )}
                  >
                    <span className={cn("grid h-4 w-4 shrink-0 place-items-center rounded border", on ? "border-brand-600 bg-brand-600 text-white" : "border-ink-300 bg-white")}>
                      {on && <Check className="h-3 w-3" />}
                    </span>
                    <span className="h-8 w-8 shrink-0 overflow-hidden rounded-md border border-ink-100 bg-ink-50">
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img src={p.imageUrl ?? "/products/placeholder.svg"} alt="" className="h-full w-full object-cover" />
                    </span>
                    <span className="min-w-0 flex-1 truncate text-xs font-semibold">{p.name}</span>
                    <span className="shrink-0 text-xs font-bold text-ink-700">{formatKES(p.priceCents)}</span>
                  </button>
                </li>
              );
            })}
          </ul>
        )}
      </div>

      <div className="grid grid-cols-3 gap-2 rounded-xl bg-ink-50 p-3 text-center">
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wide text-ink-400">Regular total</p>
          <p className="text-sm font-extrabold text-ink-900">{formatKES(regularTotal)}</p>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wide text-ink-400">Bundle price</p>
          <p className="text-sm font-extrabold text-brand-600">{formatKES(bundlePrice)}</p>
        </div>
        <div>
          <p className="text-[10px] font-bold uppercase tracking-wide text-ink-400">Customer saves</p>
          <p className="text-sm font-extrabold text-emerald-700">{formatKES(savings)}</p>
        </div>
      </div>

      <SubmitButton variant="primary" size="sm" pendingText="Saving…">
        {submitLabel}
      </SubmitButton>
    </form>
  );
}

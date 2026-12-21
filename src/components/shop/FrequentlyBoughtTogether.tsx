"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Check, Loader2, Plus, ShoppingCart } from "lucide-react";
import { addToCartAction } from "@/app/actions/cart";
import { formatKES } from "@/lib/money";
import { cn } from "@/lib/utils";
import { buttonClasses } from "@/components/ui/Button";

export type FbtItem = {
  id: string;
  name: string;
  slug: string;
  image: string;
  priceCents: number;
  compareAtCents: number | null;
  hasVariants: boolean;
  stock: number;
};

export function FrequentlyBoughtTogether({ main, addons }: { main: FbtItem; addons: FbtItem[] }) {
  const router = useRouter();
  const selectableAddons = addons.filter((a) => a.stock > 0 && !a.hasVariants);
  const [selected, setSelected] = useState<Set<string>>(new Set(selectableAddons.map((a) => a.id)));
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  const mainSelectable = main.stock > 0 && !main.hasVariants;
  const chosenAddons = addons.filter((a) => selected.has(a.id));

  const total = (mainSelectable ? main.priceCents : 0) + chosenAddons.reduce((s, a) => s + a.priceCents, 0);
  const compareTotal = (mainSelectable ? main.compareAtCents ?? main.priceCents : 0) + chosenAddons.reduce((s, a) => s + (a.compareAtCents ?? a.priceCents), 0);
  const count = (mainSelectable ? 1 : 0) + chosenAddons.length;

  const toggle = (id: string) => {
    setSelected((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id);
      else next.add(id);
      return next;
    });
  };

  const addAll = () => {
    if (count === 0) return;
    setMsg(null);
    startTransition(async () => {
      const targets: { id: string; qty: number }[] = [];
      if (mainSelectable) targets.push({ id: main.id, qty: 1 });
      for (const a of chosenAddons) targets.push({ id: a.id, qty: 1 });
      let okCount = 0;
      let lastError = "";
      for (const t of targets) {
        const res = await addToCartAction(t.id, null, t.qty);
        if (res.ok) okCount++;
        else lastError = res.message;
      }
      if (okCount > 0) {
        setMsg({ ok: true, text: `${okCount} item${okCount > 1 ? "s" : ""} added to cart` });
        router.refresh();
      } else {
        setMsg({ ok: false, text: lastError || "Could not add items to cart" });
      }
    });
  };

  return (
    <section className="border-t border-ink-100 pt-8">
      <h2 className="text-xl font-extrabold tracking-tight text-ink-900 sm:text-2xl">Frequently bought together</h2>
      <p className="mt-1 text-sm text-ink-500">Customers often pair these items with this product.</p>

      <div className="mt-4 rounded-2xl border border-ink-100 bg-white p-4 shadow-card sm:p-5">
        <div className="flex items-center gap-3 overflow-x-auto pb-2 scrollbar-hide">
          <FbtTile item={main} checked={mainSelectable} locked onToggle={() => undefined} label="This item" />
          {addons.map((a) => (
            <div key={a.id} className="flex items-center gap-3">
              <Plus className="h-4 w-4 shrink-0 text-ink-300" />
              <FbtTile
                item={a}
                checked={selected.has(a.id)}
                locked={a.hasVariants || a.stock <= 0}
                onToggle={() => toggle(a.id)}
                label={a.hasVariants ? "Choose options on its page" : a.stock <= 0 ? "Out of stock" : undefined}
              />
            </div>
          ))}
        </div>

        <div className="mt-4 flex flex-col gap-3 border-t border-ink-100 pt-4 sm:flex-row sm:items-center sm:justify-between">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide text-ink-400">Total for selected ({count} item{count === 1 ? "" : "s"})</p>
            <p className="mt-0.5 flex items-baseline gap-2">
              <span className="text-xl font-black text-ink-900">{formatKES(total)}</span>
              {compareTotal > total && <span className="text-sm text-ink-400 line-through">{formatKES(compareTotal)}</span>}
            </p>
          </div>
          <button type="button" onClick={addAll} disabled={pending || count === 0} className={buttonClasses("primary", "md")}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <ShoppingCart className="h-4 w-4" />}
            Add selected to cart
          </button>
        </div>
        {msg && (
          <p className={cn("mt-3 flex items-center gap-1.5 text-sm font-semibold", msg.ok ? "text-emerald-700" : "text-red-600")}>
            {msg.ok && <Check className="h-4 w-4" />} {msg.text}
          </p>
        )}
        {main.hasVariants && <p className="mt-2 text-xs text-ink-400">Tip: choose the main item&apos;s option above, then add it to your cart from the purchase panel.</p>}
      </div>
    </section>
  );
}

function FbtTile({
  item,
  checked,
  locked,
  onToggle,
  label,
}: {
  item: FbtItem;
  checked: boolean;
  locked?: boolean;
  onToggle: () => void;
  label?: string;
}) {
  return (
    <div className="flex w-[132px] shrink-0 flex-col items-center text-center sm:w-[150px]">
      <div className="relative w-full">
        <Link href={`/product/${item.slug}`} className="block aspect-square overflow-hidden rounded-xl border border-ink-100 bg-ink-50">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src={item.image} alt={item.name} loading="lazy" className="h-full w-full object-cover" />
        </Link>
        <label
          className={cn(
            "absolute left-1.5 top-1.5 grid h-6 w-6 place-items-center rounded-md border-2 bg-white shadow-sm",
            checked ? "border-brand-600 bg-brand-600 text-white" : "border-ink-300 text-transparent",
            locked ? "cursor-default" : "cursor-pointer",
          )}
        >
          <input type="checkbox" checked={checked} disabled={locked} onChange={onToggle} className="sr-only" aria-label={`Include ${item.name}`} />
          <Check className="h-3.5 w-3.5" />
        </label>
      </div>
      <Link href={`/product/${item.slug}`} className="mt-2 line-clamp-2 text-xs font-semibold leading-snug text-ink-800 hover:text-brand-600">
        {item.name}
      </Link>
      <p className="mt-1 text-xs font-extrabold text-ink-900">{formatKES(item.priceCents)}</p>
      {label && <p className="mt-0.5 text-[10px] font-medium text-amber-600">{label}</p>}
    </div>
  );
}

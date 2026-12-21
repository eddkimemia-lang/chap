"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Clock } from "lucide-react";
import { formatKES } from "@/lib/money";

const KEY = "chap_recent_products";

export function RecentlyViewedTracker({ productId }: { productId: string }) {
  useEffect(() => {
    try {
      const raw = localStorage.getItem(KEY);
      const arr: string[] = raw ? JSON.parse(raw) : [];
      const next = [productId, ...(Array.isArray(arr) ? arr : []).filter((id) => id !== productId)].slice(0, 12);
      localStorage.setItem(KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
  }, [productId]);
  return null;
}

type MiniProduct = { id: string; name: string; slug: string; image: string; priceCents: number; compareAtCents: number | null };

export function RecentlyViewed({ excludeId, title = "Recently viewed" }: { excludeId?: string; title?: string }) {
  const [items, setItems] = useState<MiniProduct[] | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      try {
        const raw = localStorage.getItem(KEY);
        const ids: string[] = raw ? JSON.parse(raw) : [];
        const filtered = (Array.isArray(ids) ? ids : []).filter((id) => id !== excludeId).slice(0, 10);
        if (filtered.length === 0) {
          if (!cancelled) setItems([]);
          return;
        }
        const res = await fetch(`/api/products/by-ids?ids=${encodeURIComponent(filtered.join(","))}`);
        if (res.ok) {
          const data = (await res.json()) as { items: MiniProduct[] };
          if (!cancelled) setItems(data.items);
        }
      } catch {
        if (!cancelled) setItems([]);
      }
    };
    load();
    return () => {
      cancelled = true;
    };
  }, [excludeId]);

  if (!items || items.length === 0) return null;

  return (
    <section className="container-chap py-6 sm:py-8">
      <div className="mb-4 flex items-center gap-2.5">
        <span className="grid h-9 w-9 place-items-center rounded-xl bg-ink-100 text-ink-600">
          <Clock className="h-4 w-4" />
        </span>
        <h2 className="text-lg font-extrabold tracking-tight text-ink-900 sm:text-xl">{title}</h2>
      </div>
      <div className="flex gap-3 overflow-x-auto pb-2 scrollbar-hide">
        {items.map((p) => (
          <Link
            key={p.id}
            href={`/product/${p.slug}`}
            className="group w-[150px] shrink-0 rounded-2xl border border-ink-100 bg-white p-2.5 shadow-card transition hover:-translate-y-0.5 hover:shadow-pop sm:w-[170px]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={p.image} alt={p.name} loading="lazy" className="aspect-square w-full rounded-xl bg-ink-50 object-cover" />
            <p className="mt-2 line-clamp-2 min-h-[2.3rem] text-xs font-semibold leading-snug text-ink-800 group-hover:text-brand-600">{p.name}</p>
            <p className="mt-1 text-sm font-extrabold text-ink-900">{formatKES(p.priceCents)}</p>
          </Link>
        ))}
      </div>
    </section>
  );
}

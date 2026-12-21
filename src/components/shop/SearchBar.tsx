"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import Link from "next/link";
import { Clock, Loader2, Search, TrendingUp, X } from "lucide-react";
import { formatKES } from "@/lib/money";
import { cn } from "@/lib/utils";

type Suggestion = {
  products: { id: string; name: string; slug: string; image: string; priceCents: number; categoryName: string | null }[];
  categories: { name: string; slug: string }[];
  trending: string[];
};

const RECENT_KEY = "chap_recent_searches";

function readRecent(): string[] {
  try {
    const raw = localStorage.getItem(RECENT_KEY);
    const arr = raw ? JSON.parse(raw) : [];
    return Array.isArray(arr) ? arr.filter((x) => typeof x === "string").slice(0, 5) : [];
  } catch {
    return [];
  }
}

export function SearchBar({ className, size = "md", autoFocus = false }: { className?: string; size?: "md" | "lg"; autoFocus?: boolean }) {
  const router = useRouter();
  const [q, setQ] = useState("");
  const [open, setOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [data, setData] = useState<Suggestion | null>(null);
  const [recent, setRecent] = useState<string[]>([]);
  const boxRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setRecent(readRecent());
  }, []);

  useEffect(() => {
    const onClick = (e: MouseEvent) => {
      if (boxRef.current && !boxRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", onClick);
    return () => document.removeEventListener("mousedown", onClick);
  }, []);

  const fetchSuggestions = useCallback(async (term: string) => {
    try {
      setLoading(true);
      const res = await fetch(`/api/search/suggest?q=${encodeURIComponent(term)}`);
      if (res.ok) setData((await res.json()) as Suggestion);
    } catch {
      /* ignore */
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (!open) return;
    const term = q.trim();
    const t = setTimeout(() => fetchSuggestions(term), term.length >= 2 ? 180 : 0);
    return () => clearTimeout(t);
  }, [q, open, fetchSuggestions]);

  const persistRecent = (term: string) => {
    const next = [term, ...readRecent().filter((r) => r.toLowerCase() !== term.toLowerCase())].slice(0, 5);
    try {
      localStorage.setItem(RECENT_KEY, JSON.stringify(next));
    } catch {
      /* ignore */
    }
    setRecent(next);
  };

  const go = (term: string) => {
    const clean = term.trim();
    if (!clean) return;
    persistRecent(clean);
    setOpen(false);
    inputRef.current?.blur();
    router.push(`/products?q=${encodeURIComponent(clean)}`);
  };

  const showEmptyState = q.trim().length < 2;
  const trending = data?.trending ?? [];
  const hasResults = (data?.products.length ?? 0) > 0 || (data?.categories.length ?? 0) > 0;

  return (
    <div ref={boxRef} className={cn("relative", className)}>
      <form
        onSubmit={(e) => {
          e.preventDefault();
          go(q);
        }}
        role="search"
        className={cn(
          "flex items-center overflow-hidden rounded-xl border-2 border-brand-600 bg-white shadow-sm transition focus-within:ring-4 focus-within:ring-brand-500/15",
          size === "lg" ? "h-12" : "h-11",
        )}
      >
        <span className="grid h-full w-10 shrink-0 place-items-center text-ink-400">
          {loading ? <Loader2 className="h-[18px] w-[18px] animate-spin" /> : <Search className="h-[18px] w-[18px]" />}
        </span>
        <input
          ref={inputRef}
          value={q}
          autoFocus={autoFocus}
          onChange={(e) => setQ(e.target.value)}
          onFocus={() => setOpen(true)}
          placeholder="Search products, brands and categories…"
          aria-label="Search products"
          className={cn("h-full w-full bg-transparent pr-2 text-sm text-ink-900 outline-none placeholder:text-ink-400", size === "lg" && "text-[15px]")}
          autoComplete="off"
        />
        {q && (
          <button
            type="button"
            aria-label="Clear search"
            onClick={() => {
              setQ("");
              inputRef.current?.focus();
            }}
            className="grid h-full w-8 place-items-center text-ink-400 hover:text-ink-700"
          >
            <X className="h-4 w-4" />
          </button>
        )}
        <button
          type="submit"
          className={cn(
            "h-full shrink-0 bg-brand-600 px-4 text-sm font-bold text-white transition hover:bg-brand-700 sm:px-5",
            size === "lg" && "px-6",
          )}
        >
          Search
        </button>
      </form>

      {open && (
        <div className="absolute inset-x-0 top-[calc(100%+6px)] z-50 overflow-hidden rounded-2xl border border-ink-100 bg-white shadow-pop">
          {showEmptyState ? (
            <div className="p-4">
              {recent.length > 0 && (
                <div className="mb-4">
                  <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-400">
                    <Clock className="h-3.5 w-3.5" /> Recent searches
                  </p>
                  <div className="flex flex-wrap gap-1.5">
                    {recent.map((r) => (
                      <button
                        key={r}
                        type="button"
                        onClick={() => go(r)}
                        className="rounded-full bg-ink-100 px-3 py-1 text-xs font-medium text-ink-700 hover:bg-ink-200"
                      >
                        {r}
                      </button>
                    ))}
                  </div>
                </div>
              )}
              <p className="mb-2 flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-ink-400">
                <TrendingUp className="h-3.5 w-3.5" /> Trending on CHAP
              </p>
              <div className="flex flex-wrap gap-1.5">
                {(trending.length > 0 ? trending : ["laptops", "smartphones", "sneakers", "blenders", "smart tv", "power bank"]).map((t) => (
                  <button
                    key={t}
                    type="button"
                    onClick={() => go(t)}
                    className="rounded-full border border-ink-200 px-3 py-1 text-xs font-medium text-ink-700 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
                  >
                    {t}
                  </button>
                ))}
              </div>
            </div>
          ) : (
            <div className="max-h-[70vh] overflow-y-auto">
              {data?.categories && data.categories.length > 0 && (
                <div className="border-b border-ink-100 p-2">
                  {data.categories.map((c) => (
                    <Link
                      key={c.slug}
                      href={`/category/${c.slug}`}
                      onClick={() => setOpen(false)}
                      className="flex items-center gap-2 rounded-lg px-3 py-2 text-sm font-semibold text-ink-800 hover:bg-ink-50"
                    >
                      <Search className="h-3.5 w-3.5 text-ink-400" /> {c.name}
                      <span className="text-xs font-normal text-ink-400">in Category</span>
                    </Link>
                  ))}
                </div>
              )}
              {data?.products.map((p) => (
                <Link
                  key={p.id}
                  href={`/product/${p.slug}`}
                  onClick={() => setOpen(false)}
                  className="flex items-center gap-3 px-3 py-2.5 transition hover:bg-ink-50"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img src={p.image} alt="" className="h-11 w-11 shrink-0 rounded-lg border border-ink-100 object-cover" />
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-semibold text-ink-900">{p.name}</span>
                    <span className="block text-xs text-ink-400">{p.categoryName ?? "CHAP"}</span>
                  </span>
                  <span className="shrink-0 text-sm font-bold text-brand-600">{formatKES(p.priceCents)}</span>
                </Link>
              ))}
              {!loading && !hasResults && (
                <div className="px-4 py-6 text-center text-sm text-ink-500">
                  No suggestions for “{q.trim()}”. Press Enter to search anyway.
                </div>
              )}
              {hasResults && (
                <button
                  type="button"
                  onClick={() => go(q)}
                  className="flex w-full items-center justify-center gap-1.5 border-t border-ink-100 bg-ink-50/60 px-4 py-3 text-sm font-semibold text-brand-600 hover:bg-brand-50"
                >
                  <Search className="h-4 w-4" /> See all results for “{q.trim()}”
                </button>
              )}
            </div>
          )}
        </div>
      )}
    </div>
  );
}

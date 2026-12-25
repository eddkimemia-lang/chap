"use client";

import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { ArrowUpDown } from "lucide-react";
import { SORT_OPTIONS } from "@/modules/catalog/params";

export function SortSelect({ current }: { current: string }) {
  const router = useRouter();
  const pathname = usePathname();
  const searchParams = useSearchParams();

  return (
    <label className="flex items-center gap-2 text-sm">
      <span className="hidden items-center gap-1.5 font-medium text-ink-500 sm:inline-flex">
        <ArrowUpDown className="h-3.5 w-3.5" /> Sort by
      </span>
      <select
        value={current}
        aria-label="Sort products"
        onChange={(e) => {
          const sp = new URLSearchParams(searchParams.toString());
          sp.set("sort", e.target.value);
          sp.delete("page");
          // Changing sort starts a fresh shuffle (no stale rotation token in the URL).
          sp.delete("r");
          router.push(`${pathname}?${sp.toString()}`, { scroll: false });
        }}
        className="h-9 rounded-lg border border-ink-200 bg-white px-2.5 pr-8 text-[13px] font-semibold text-ink-800 outline-none focus:border-brand-500 focus:ring-2 focus:ring-brand-500/15"
      >
        {SORT_OPTIONS.map((o) => (
          <option key={o.value} value={o.value}>
            {o.label}
          </option>
        ))}
      </select>
    </label>
  );
}

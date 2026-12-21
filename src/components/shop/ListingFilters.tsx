import Link from "next/link";
import { SlidersHorizontal, X } from "lucide-react";
import { CONDITION_OPTIONS, allParams, firstParam, type RawSearchParams } from "@/modules/catalog/params";
import { buttonClasses } from "@/components/ui/Button";

type NavCategory = { id: string; name: string; slug: string; children: { id: string; name: string; slug: string }[] };

export function FilterForm({
  basePath,
  params,
  brands,
  categories,
  showCategoryFilter = false,
}: {
  basePath: string;
  params: RawSearchParams;
  brands: { name: string; slug: string; count: number }[];
  categories: NavCategory[];
  showCategoryFilter?: boolean;
}) {
  const selectedBrands = allParams(params.brand);
  const selectedConditions = allParams(params.condition);
  const q = firstParam(params.q) ?? "";
  const sort = firstParam(params.sort) ?? "";
  const min = firstParam(params.min) ?? "";
  const max = firstParam(params.max) ?? "";
  const rating = firstParam(params.rating) ?? "";
  const discount = firstParam(params.discount) ?? "";
  const stock = firstParam(params.stock) === "1";
  const deal = firstParam(params.deal) === "1";
  const category = firstParam(params.category) ?? "";

  return (
    <form method="get" action={basePath} className="space-y-5">
      {q && <input type="hidden" name="q" value={q} />}
      {sort && sort !== "recommended" && <input type="hidden" name="sort" value={sort} />}
      {params.ref && <input type="hidden" name="ref" value={firstParam(params.ref)} />}

      {showCategoryFilter && (
        <FilterBlock title="Category">
          <select name="category" defaultValue={category} className="input !py-2 text-sm">
            <option value="">All categories</option>
            {categories.map((c) => (
              <optgroup key={c.id} label={c.name}>
                <option value={c.slug}>{c.name} (all)</option>
                {c.children.map((sub) => (
                  <option key={sub.id} value={sub.slug}>
                    {sub.name}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </FilterBlock>
      )}

      <FilterBlock title="Price (KES)">
        <div className="flex items-center gap-2">
          <input
            type="number"
            name="min"
            min={0}
            inputMode="numeric"
            placeholder="Min"
            defaultValue={min}
            aria-label="Minimum price in KES"
            className="input !px-2.5 !py-2 text-sm"
          />
          <span className="text-ink-300">–</span>
          <input
            type="number"
            name="max"
            min={0}
            inputMode="numeric"
            placeholder="Max"
            defaultValue={max}
            aria-label="Maximum price in KES"
            className="input !px-2.5 !py-2 text-sm"
          />
        </div>
        <div className="mt-2 flex flex-wrap gap-1.5">
          {[
            { label: "Under 2K", min: "", max: "2000" },
            { label: "2K – 10K", min: "2000", max: "10000" },
            { label: "10K – 30K", min: "10000", max: "30000" },
            { label: "30K+", min: "30000", max: "" },
          ].map((preset) => (
            <Link
              key={preset.label}
              href={`${basePath}?${new URLSearchParams({ ...(q ? { q } : {}), ...(category && showCategoryFilter ? { category } : {}), ...(preset.min ? { min: preset.min } : {}), ...(preset.max ? { max: preset.max } : {}) }).toString()}`}
              className="rounded-full border border-ink-200 px-2.5 py-1 text-[11px] font-medium text-ink-600 hover:border-brand-300 hover:bg-brand-50 hover:text-brand-700"
            >
              {preset.label}
            </Link>
          ))}
        </div>
      </FilterBlock>

      {brands.length > 0 && (
        <FilterBlock title="Brand">
          <div className="max-h-52 space-y-2 overflow-y-auto pr-1">
            {brands.map((b) => (
              <label key={b.slug} className="flex cursor-pointer items-center gap-2 text-sm text-ink-700">
                <input
                  type="checkbox"
                  name="brand"
                  value={b.slug}
                  defaultChecked={selectedBrands.includes(b.slug)}
                  className="h-4 w-4 rounded border-ink-300 accent-brand-600"
                />
                <span className="flex-1 truncate">{b.name}</span>
                <span className="text-xs text-ink-400">{b.count}</span>
              </label>
            ))}
          </div>
        </FilterBlock>
      )}

      <FilterBlock title="Condition">
        <div className="space-y-2">
          {CONDITION_OPTIONS.map((c) => (
            <label key={c.value} className="flex cursor-pointer items-center gap-2 text-sm text-ink-700">
              <input
                type="checkbox"
                name="condition"
                value={c.value}
                defaultChecked={selectedConditions.includes(c.value)}
                className="h-4 w-4 rounded border-ink-300 accent-brand-600"
              />
              {c.label}
            </label>
          ))}
        </div>
      </FilterBlock>

      <FilterBlock title="Customer rating">
        <select name="rating" defaultValue={rating} className="input !py-2 text-sm">
          <option value="">Any rating</option>
          <option value="4">4★ &amp; above</option>
          <option value="3">3★ &amp; above</option>
          <option value="2">2★ &amp; above</option>
        </select>
      </FilterBlock>

      <FilterBlock title="Discount">
        <select name="discount" defaultValue={discount} className="input !py-2 text-sm">
          <option value="">Any discount</option>
          <option value="10">10% off or more</option>
          <option value="20">20% off or more</option>
          <option value="30">30% off or more</option>
          <option value="40">40% off or more</option>
          <option value="50">50% off or more</option>
        </select>
      </FilterBlock>

      <FilterBlock title="Availability">
        <div className="space-y-2">
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-700">
            <input type="checkbox" name="stock" value="1" defaultChecked={stock} className="h-4 w-4 rounded border-ink-300 accent-brand-600" />
            In stock only
          </label>
          <label className="flex cursor-pointer items-center gap-2 text-sm text-ink-700">
            <input type="checkbox" name="deal" value="1" defaultChecked={deal} className="h-4 w-4 rounded border-ink-300 accent-brand-600" />
            On Super Deal
          </label>
        </div>
      </FilterBlock>

      <div className="flex items-center gap-2 pt-1">
        <button type="submit" className={buttonClasses("primary", "sm", "flex-1")}>
          Apply filters
        </button>
        <Link href={basePath} className={buttonClasses("outline", "sm")} title="Clear all filters">
          <X className="h-3.5 w-3.5" /> Clear
        </Link>
      </div>
    </form>
  );
}

function FilterBlock({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <div className="border-b border-ink-100 pb-4 last:border-0 last:pb-0">
      <p className="mb-2.5 text-xs font-bold uppercase tracking-wider text-ink-500">{title}</p>
      {children}
    </div>
  );
}

export function MobileFilterDrawer(props: React.ComponentProps<typeof FilterForm>) {
  return (
    <details className="group mb-4 rounded-2xl border border-ink-100 bg-white shadow-card lg:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between px-4 py-3 text-sm font-bold text-ink-800">
        <span className="inline-flex items-center gap-2">
          <SlidersHorizontal className="h-4 w-4 text-brand-600" /> Filters &amp; refine
        </span>
        <span className="text-xs font-medium text-ink-400 group-open:hidden">Tap to open</span>
      </summary>
      <div className="border-t border-ink-100 p-4">
        <FilterForm {...props} />
      </div>
    </details>
  );
}

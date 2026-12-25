import Link from "next/link";
import { PackageSearch, SearchX } from "lucide-react";
import type { ListingResult } from "@/modules/catalog/queries";
import { cleanQuery, firstParam, type RawSearchParams } from "@/modules/catalog/params";
import { ProductCard } from "./ProductCard";
import { Pagination } from "@/components/ui/Misc";
import { FilterForm, MobileFilterDrawer } from "./ListingFilters";
import { SortSelect } from "./SortSelect";

type NavCategory = { id: string; name: string; slug: string; children: { id: string; name: string; slug: string }[] };

export function CatalogView({
  basePath,
  params,
  result,
  brands,
  categories,
  showCategoryFilter = false,
}: {
  basePath: string;
  params: RawSearchParams;
  result: ListingResult;
  brands: { name: string; slug: string; count: number }[];
  categories: NavCategory[];
  showCategoryFilter?: boolean;
}) {
  const sort = firstParam(params.sort) ?? "recommended";
  const q = firstParam(params.q);
  const filterProps = { basePath, params, brands, categories, showCategoryFilter };
  // Carry the visitor/refresh shuffle token through pagination; drop it for deterministic sorts.
  const pageQuery = cleanQuery(params);
  if (result.rotationToken) pageQuery.r = result.rotationToken;
  else delete pageQuery.r;

  return (
    <div className="grid gap-6 lg:grid-cols-[250px_1fr]">
      <aside className="hidden lg:block">
        <div className="card sticky top-below-header max-h-below-header overflow-y-auto p-4">
          <FilterForm {...filterProps} />
        </div>
      </aside>

      <div className="min-w-0">
        <MobileFilterDrawer {...filterProps} />

        <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-ink-100 bg-white px-4 py-3 shadow-card">
          <p className="flex flex-wrap items-center gap-2 text-sm text-ink-600">
            <span>
              <span className="font-extrabold text-ink-900">{result.total.toLocaleString()}</span>{" "}
              {result.total === 1 ? "product" : "products"} found
            </span>
            {result.rotationToken && (
              <span
                className="inline-flex items-center rounded-full bg-brand-50 px-2 py-0.5 text-[11px] font-bold text-brand-700"
                title="This page is shuffled for you and reshuffles on every refresh"
              >
                Fresh mix for you
              </span>
            )}
          </p>
          <SortSelect current={sort} />
        </div>

        {result.didYouMean && (
          <div className="mb-4 flex flex-wrap items-center gap-2 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <SearchX className="h-4 w-4" />
            No exact matches{q ? ` for “${q}”` : ""}. Showing close matches — did you mean{" "}
            <Link href={`${basePath}?q=${encodeURIComponent(result.didYouMean)}`} className="font-bold underline underline-offset-2">
              {result.didYouMean}
            </Link>
            ?
          </div>
        )}

        {result.items.length === 0 ? (
          <div className="rounded-2xl border border-dashed border-ink-200 bg-ink-50/40 px-6 py-16 text-center">
            <div className="mx-auto mb-3 grid h-14 w-14 place-items-center rounded-2xl bg-white text-ink-400 shadow-card">
              <PackageSearch className="h-6 w-6" />
            </div>
            <h3 className="text-lg font-extrabold text-ink-900">No products match your search</h3>
            <p className="mx-auto mt-1 max-w-md text-sm text-ink-500">
              Try removing a filter or searching for a different term. New deals are added every week.
            </p>
            <div className="mt-4 flex flex-wrap justify-center gap-2">
              <Link href={basePath} className="inline-flex h-10 items-center rounded-xl bg-brand-600 px-4 text-sm font-bold text-white hover:bg-brand-700">
                Clear filters
              </Link>
              <Link href="/deals" className="inline-flex h-10 items-center rounded-xl border border-ink-200 bg-white px-4 text-sm font-bold text-ink-700 hover:bg-ink-50">
                Browse Super Deals
              </Link>
            </div>
          </div>
        ) : (
          <>
            <div className="grid grid-cols-2 gap-3 sm:grid-cols-3 sm:gap-4 xl:grid-cols-4">
              {result.items.map((p) => (
                <ProductCard key={p.id} product={p} refCode={firstParam(params.ref)} />
              ))}
            </div>
            <Pagination page={result.page} pages={result.pages} basePath={basePath} query={pageQuery} />
          </>
        )}
      </div>
    </div>
  );
}

import Link from "next/link";

type Tile = { id: string; name: string; slug: string; imageUrl: string | null };

export function CategoryTiles({ categories }: { categories: Tile[] }) {
  if (categories.length === 0) return null;
  return (
    <div className="grid grid-cols-3 gap-2.5 sm:grid-cols-4 sm:gap-3 lg:grid-cols-6">
      {categories.map((c) => (
        <Link
          key={c.id}
          href={`/category/${c.slug}`}
          className="group flex flex-col items-center gap-2 rounded-2xl border border-ink-100 bg-white p-2.5 text-center shadow-card transition hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-pop sm:p-3"
        >
          <span className="relative block aspect-square w-full overflow-hidden rounded-xl bg-ink-50">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={c.imageUrl ?? "/categories/placeholder.svg"}
              alt={c.name}
              loading="lazy"
              className="h-full w-full object-cover transition duration-500 group-hover:scale-105"
            />
          </span>
          <span className="line-clamp-2 text-[12px] font-bold leading-tight text-ink-800 group-hover:text-brand-600 sm:text-[13px]">{c.name}</span>
        </Link>
      ))}
    </div>
  );
}

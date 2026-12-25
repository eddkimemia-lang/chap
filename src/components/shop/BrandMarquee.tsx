import Link from "next/link";

export type BrandLogo = {
  id: string;
  name: string;
  slug: string;
  logoUrl: string;
};

function BrandGroup({ brands, duplicate = false }: { brands: BrandLogo[]; duplicate?: boolean }) {
  return (
    <ul
      className={
        duplicate
          ? "flex shrink-0 items-center gap-3 pr-3 sm:gap-4 sm:pr-4 motion-reduce:hidden"
          : "flex shrink-0 items-center gap-3 pr-3 sm:gap-4 sm:pr-4 motion-reduce:flex-wrap motion-reduce:justify-center motion-reduce:pr-0"
      }
      aria-hidden={duplicate || undefined}
    >
      {brands.map((brand) => (
        <li key={`${duplicate ? "dup-" : ""}${brand.id}`}>
          <Link
            href={`/products?brand=${encodeURIComponent(brand.slug)}`}
            title={`Shop ${brand.name} products`}
            aria-label={duplicate ? undefined : `Shop ${brand.name} products`}
            tabIndex={duplicate ? -1 : undefined}
            className="flex h-[76px] w-[132px] items-center justify-center rounded-2xl border border-ink-100 bg-white px-4 shadow-card transition duration-200 hover:-translate-y-0.5 hover:border-brand-200 hover:shadow-pop sm:h-[88px] sm:w-[156px]"
          >
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={brand.logoUrl}
              alt={duplicate ? "" : `${brand.name} logo`}
              loading="lazy"
              decoding="async"
              draggable={false}
              className="max-h-11 max-w-full object-contain sm:max-h-14"
            />
          </Link>
        </li>
      ))}
    </ul>
  );
}

/**
 * Seamless brand-logo marquee: the track holds two identical copies of the logo row and
 * animates from translateX(-50%) to translateX(0), so the logos drift slowly from left to
 * right and loop without a visible jump. Pauses on hover; falls back to a static, centred,
 * wrapped grid for visitors who prefer reduced motion.
 */
export function BrandMarquee({ brands }: { brands: BrandLogo[] }) {
  if (brands.length === 0) return null;
  return (
    <div
      className="group relative overflow-hidden rounded-2xl border border-ink-100 bg-white py-4 shadow-card sm:py-5"
      role="region"
      aria-label="Shop by brand"
    >
      {/* Soft fades so logos appear/disappear smoothly at the edges */}
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 left-0 z-10 w-10 bg-gradient-to-r from-white to-transparent sm:w-20" />
      <div aria-hidden="true" className="pointer-events-none absolute inset-y-0 right-0 z-10 w-10 bg-gradient-to-l from-white to-transparent sm:w-20" />
      <div className="flex w-max animate-marquee-right will-change-transform group-hover:[animation-play-state:paused] motion-reduce:w-full motion-reduce:animate-none">
        <BrandGroup brands={brands} />
        <BrandGroup brands={brands} duplicate />
      </div>
    </div>
  );
}

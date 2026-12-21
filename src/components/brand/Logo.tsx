import { cn } from "@/lib/utils";

/** Square CHAP pin + price-tag mark (public/logo/fav.png). */
export function LogoMark({ className, boxed = false }: { className?: string; boxed?: boolean }) {
  if (boxed) {
    return (
      <span className={cn("inline-grid shrink-0 place-items-center bg-white p-1", className)}>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/logo/fav.png" alt="" aria-hidden="true" className="h-full w-full object-contain" />
      </span>
    );
  }
  // eslint-disable-next-line @next/next/no-img-element
  return <img src="/logo/fav.png" alt="CHAP" className={cn("object-contain", className)} />;
}

/**
 * Official CHAP wordmark (public/logo/chaplogo.png — blue "chap" + red ".co.ke").
 * Use variant="light" on dark surfaces: the full-colour logo sits on a clean white plaque.
 */
export function Logo({
  className,
  variant = "dark",
  height = "h-8",
}: {
  className?: string;
  variant?: "dark" | "light";
  height?: string;
}) {
  const img = (
    // eslint-disable-next-line @next/next/no-img-element
    <img src="/logo/chaplogo.png" alt="CHAP — chap.co.ke" draggable={false} className={cn(height, "w-auto select-none")} />
  );
  if (variant === "light") {
    return <span className={cn("inline-flex items-center bg-white px-2.5 py-1.5", className)}>{img}</span>;
  }
  return <span className={cn("inline-flex items-center", className)}>{img}</span>;
}

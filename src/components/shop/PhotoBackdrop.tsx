import { cn } from "@/lib/utils";

type Variant = "hero" | "card" | "center" | "vertical";

/**
 * Full-bleed photo background + gradient scrim for hero / CTA panels.
 * Drop inside a `relative overflow-hidden` container; put the panel content after it
 * inside an element with `relative` so it paints above the backdrop.
 */
export function PhotoBackdrop({
  image,
  variant = "hero",
  position = "object-[80%_center]",
  className,
}: {
  image: string;
  variant?: Variant;
  position?: string;
  className?: string;
}) {
  const overlay =
    variant === "hero"
      ? "bg-[linear-gradient(90deg,rgba(3,7,18,0.95)_0%,rgba(3,7,18,0.86)_34%,rgba(3,7,18,0.45)_56%,rgba(3,7,18,0.08)_74%,rgba(3,7,18,0)_100%)] max-md:bg-[linear-gradient(0deg,rgba(3,7,18,0.95)_0%,rgba(3,7,18,0.8)_60%,rgba(3,7,18,0.42)_100%)]"
      : variant === "card"
        ? "bg-[linear-gradient(90deg,rgba(3,7,18,0.95)_0%,rgba(3,7,18,0.86)_38%,rgba(3,7,18,0.42)_58%,rgba(3,7,18,0.05)_76%,rgba(3,7,18,0)_100%)]"
        : variant === "center"
          ? "bg-[linear-gradient(90deg,rgba(3,7,18,0.92)_0%,rgba(3,7,18,0.8)_50%,rgba(3,7,18,0.58)_100%)]"
          : "bg-[linear-gradient(180deg,rgba(3,7,18,0.9)_0%,rgba(3,7,18,0.8)_45%,rgba(3,7,18,0.62)_100%)]";
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img
        src={image}
        alt=""
        loading="lazy"
        className={cn("pointer-events-none absolute inset-0 h-full w-full object-cover", position, className)}
      />
      <div className={cn("pointer-events-none absolute inset-0", overlay)} />
    </>
  );
}

import type { ReactNode } from "react";
import { cn } from "@/lib/utils";
import type { Tone } from "@/lib/status";

const toneClasses: Record<Tone, string> = {
  neutral: "bg-ink-100 text-ink-700",
  info: "bg-sky-50 text-sky-700 ring-sky-600/10",
  warning: "bg-amber-50 text-amber-800 ring-amber-600/10",
  success: "bg-emerald-50 text-emerald-700 ring-emerald-600/10",
  danger: "bg-red-50 text-red-700 ring-red-600/10",
  brand: "bg-brand-50 text-brand-700 ring-brand-600/10",
  accent: "bg-brand-100 text-brand-800 ring-brand-600/10",
};

export function Badge({
  tone = "neutral",
  children,
  className,
}: {
  tone?: Tone;
  children: ReactNode;
  className?: string;
}) {
  return (
    <span
      className={cn(
        "inline-flex items-center gap-1 whitespace-nowrap rounded-full px-2.5 py-0.5 text-[11px] font-semibold ring-1 ring-inset ring-transparent",
        toneClasses[tone],
        className,
      )}
    >
      {children}
    </span>
  );
}

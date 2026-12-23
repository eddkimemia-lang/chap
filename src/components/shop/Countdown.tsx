"use client";

import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

function diff(endsAt: number) {
  const ms = Math.max(0, endsAt - Date.now());
  const totalSec = Math.floor(ms / 1000);
  return {
    ended: ms <= 0,
    days: Math.floor(totalSec / 86400),
    hours: Math.floor((totalSec % 86400) / 3600),
    minutes: Math.floor((totalSec % 3600) / 60),
    seconds: totalSec % 60,
  };
}

const pad = (n: number) => String(n).padStart(2, "0");

export function Countdown({ endsAt, compact = false, onDark = false, className }: { endsAt: number; compact?: boolean; onDark?: boolean; className?: string }) {
  const [t, setT] = useState<ReturnType<typeof diff> | null>(null);

  useEffect(() => {
    setT(diff(endsAt));
    const id = setInterval(() => setT(diff(endsAt)), 1000);
    return () => clearInterval(id);
  }, [endsAt]);

  if (!t) {
    return <span className={cn("inline-block h-5 w-28 animate-pulse rounded bg-ink-100", className)} aria-hidden />;
  }
  if (t.ended) {
    return <span className={cn("text-xs font-semibold text-ink-400", className)}>Deal ended</span>;
  }

  if (compact) {
    return (
      <span className={cn("inline-flex items-center gap-1 text-[11px] font-bold tabular-nums", onDark ? "text-sun-300" : "text-brand-600", className)}>
        <span className={cn("inline-block h-1.5 w-1.5 animate-pulse rounded-full", onDark ? "bg-sun-400" : "bg-brand-500")} />
        {t.days > 0 ? `${t.days}d ` : ""}
        {pad(t.hours)}:{pad(t.minutes)}:{pad(t.seconds)} left
      </span>
    );
  }

  const cell = (value: number, label: string) => (
    <span className="flex flex-col items-center">
      <span
        className={cn(
          "grid h-11 w-11 place-items-center rounded-xl text-lg font-extrabold tabular-nums sm:h-12 sm:w-12",
          onDark ? "bg-white text-ink-900" : "bg-ink-900 text-white",
        )}
      >
        {pad(value)}
      </span>
      <span className={cn("mt-1 text-[10px] font-semibold uppercase tracking-wider", onDark ? "text-ink-400" : "text-ink-500")}>{label}</span>
    </span>
  );

  return (
    <div className={cn("flex items-start gap-1.5", className)} role="timer" aria-label="Deal countdown">
      {t.days > 0 && (
        <>
          {cell(t.days, "Days")}
          <span className={cn("pt-2 text-lg font-bold", onDark ? "text-white/40" : "text-ink-300")}>:</span>
        </>
      )}
      {cell(t.hours, "Hrs")}
      <span className={cn("pt-2 text-lg font-bold", onDark ? "text-white/40" : "text-ink-300")}>:</span>
      {cell(t.minutes, "Min")}
      <span className={cn("pt-2 text-lg font-bold", onDark ? "text-white/40" : "text-ink-300")}>:</span>
      {cell(t.seconds, "Sec")}
    </div>
  );
}

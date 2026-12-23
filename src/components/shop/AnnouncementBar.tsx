"use client";

import { useEffect, useState } from "react";
import { Zap } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Rotating announcement bar. All messages share one grid cell so the height is
 * reserved (no layout jump while rotating) and each message cross-fades with a
 * subtle slide. Inactive messages are hidden from assistive tech.
 */
export function AnnouncementBar({ messages, festive = false }: { messages: string[]; festive?: boolean }) {
  const count = messages.length;
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (count <= 1) return;
    const id = window.setInterval(() => {
      if (document.visibilityState === "hidden") return;
      setIndex((i) => (i + 1) % count);
    }, 4500);
    return () => window.clearInterval(id);
  }, [count]);

  if (count === 0) return null;
  const activeIndex = index % count;

  return (
    <div className={cn(festive ? "festive-bar text-white" : "bg-ink-950 text-white")}>
      <div className="container-chap flex min-h-8 items-center justify-center gap-2 py-1.5 text-center text-[11px] font-medium leading-snug sm:text-xs">
        {festive ? (
          <span className="shrink-0 text-sm leading-none" aria-hidden="true">
            🎄
          </span>
        ) : (
          <Zap className="h-3.5 w-3.5 shrink-0 text-sun-400" aria-hidden="true" />
        )}
        <span className="block min-w-0 flex-1 overflow-hidden">
          <span className="grid">
            {messages.map((message, i) => {
              const active = i === activeIndex;
              return (
                <span
                  key={i}
                  aria-hidden={!active}
                  className={cn(
                    "col-start-1 row-start-1 line-clamp-2 text-center transition-[opacity,transform] duration-500 ease-out motion-reduce:transition-none sm:line-clamp-1",
                    active ? "translate-y-0 opacity-100" : "pointer-events-none -translate-y-1.5 opacity-0",
                  )}
                >
                  {message}
                </span>
              );
            })}
          </span>
        </span>
      </div>
    </div>
  );
}

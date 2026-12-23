import type { CSSProperties } from "react";
import { isFestiveSeason } from "@/lib/festive";

// Deterministic flakes so server and client markup stay in sync (no hydration flicker).
const FLAKES = [
  { left: 4, size: 7, duration: 13, delay: -2, drift: 26, opacity: 0.55 },
  { left: 11, size: 10, duration: 18, delay: -9, drift: -20, opacity: 0.45 },
  { left: 17, size: 6, duration: 12, delay: -5, drift: 18, opacity: 0.6 },
  { left: 24, size: 12, duration: 21, delay: -14, drift: -30, opacity: 0.4 },
  { left: 31, size: 8, duration: 15, delay: -7, drift: 22, opacity: 0.5 },
  { left: 38, size: 6, duration: 11, delay: -1, drift: -16, opacity: 0.65 },
  { left: 45, size: 11, duration: 19, delay: -12, drift: 28, opacity: 0.42 },
  { left: 52, size: 7, duration: 14, delay: -4, drift: -22, opacity: 0.55 },
  { left: 59, size: 9, duration: 17, delay: -10, drift: 24, opacity: 0.48 },
  { left: 66, size: 6, duration: 12, delay: -6, drift: -18, opacity: 0.6 },
  { left: 73, size: 12, duration: 22, delay: -16, drift: 30, opacity: 0.38 },
  { left: 80, size: 8, duration: 16, delay: -8, drift: -24, opacity: 0.5 },
  { left: 87, size: 7, duration: 13, delay: -3, drift: 20, opacity: 0.55 },
  { left: 94, size: 10, duration: 20, delay: -13, drift: -26, opacity: 0.42 },
];

/** Lightweight, GPU-friendly snow overlay shown across the storefront during the festive season. */
export function FestiveSnow() {
  if (!isFestiveSeason()) return null;
  return (
    <div aria-hidden="true" className="no-print pointer-events-none fixed inset-0 z-30 overflow-hidden">
      {FLAKES.map((f, i) => (
        <span
          key={i}
          className="festive-snowflake"
          style={
            {
              left: `${f.left}%`,
              width: `${f.size}px`,
              height: `${f.size}px`,
              opacity: f.opacity,
              animationDuration: `${f.duration}s`,
              animationDelay: `${f.delay}s`,
              "--snow-drift": `${f.drift}px`,
            } as CSSProperties
          }
        />
      ))}
    </div>
  );
}

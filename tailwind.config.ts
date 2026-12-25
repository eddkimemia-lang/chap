import type { Config } from "tailwindcss";

/**
 * CHAP design tokens — derived from the chap.co.ke logo:
 * royal blue ("chap") + signal red (".co.ke") on clean white/navy surfaces.
 * Border radii are deliberately conservative (2–8px) so surfaces read as a
 * serious retail platform rather than a bubbly template.
 */
const config: Config = {
  content: ["./src/**/*.{ts,tsx}"],
  theme: {
    extend: {
      colors: {
        brand: {
          50: "#EEF3FF",
          100: "#DCE6FF",
          200: "#B9CCFF",
          300: "#8AA9FF",
          400: "#5A83F7",
          500: "#2A5FE8",
          600: "#0044D0",
          700: "#0037AC",
          800: "#002B88",
          900: "#00206A",
          950: "#00133F",
        },
        // Accent scale (kept under the historical "sun" token name) — signal red from the logo
        sun: {
          50: "#FFF1F2",
          100: "#FFE1E3",
          200: "#FFC7CB",
          300: "#FF9CA3",
          400: "#FF5A65",
          500: "#FC1424",
          600: "#DE0B1B",
          700: "#B90A17",
          800: "#970B15",
          900: "#7C0D15",
          950: "#43050A",
        },
        // Amber, used only for rating stars and small highlights
        gold: {
          50: "#FFFBEB",
          100: "#FEF3C7",
          200: "#FDE68A",
          300: "#FCD34D",
          400: "#FFC933",
          500: "#FFB200",
          600: "#E09600",
          700: "#B45309",
        },
        ink: {
          50: "#F8FAFC",
          100: "#F1F5F9",
          200: "#E2E8F0",
          300: "#CBD5E1",
          400: "#94A3B8",
          500: "#64748B",
          600: "#475569",
          700: "#334155",
          800: "#1E293B",
          900: "#101828",
          950: "#0A0F1C",
        },
        leaf: {
          500: "#0E9F6E",
          600: "#057A55",
        },
      },
      borderRadius: {
        none: "0px",
        sm: "2px",
        DEFAULT: "3px",
        md: "4px",
        lg: "5px",
        xl: "6px",
        "2xl": "6px",
        "3xl": "8px",
        full: "4px",
      },
      fontFamily: {
        // Self-hosted Inter subsets (see globals.css) — no device/system font is requested.
        sans: ["Inter", "Helvetica Neue", "Arial", "sans-serif"],
        display: ["Inter", "Helvetica Neue", "Arial", "sans-serif"],
      },
      boxShadow: {
        card: "0 1px 2px 0 rgb(16 24 40 / 0.06), 0 1px 1px -1px rgb(16 24 40 / 0.04)",
        pop: "0 6px 16px -4px rgb(16 24 40 / 0.14)",
      },
      keyframes: {
        marquee: {
          "0%": { transform: "translateX(0)" },
          "100%": { transform: "translateX(-50%)" },
        },
        // Left-to-right marquee (track holds two copies; starts on the second, ends on the first).
        "marquee-right": {
          "0%": { transform: "translateX(-50%)" },
          "100%": { transform: "translateX(0)" },
        },
        "fade-up": {
          "0%": { opacity: "0", transform: "translateY(8px)" },
          "100%": { opacity: "1", transform: "translateY(0)" },
        },
        shimmer: {
          "100%": { transform: "translateX(100%)" },
        },
      },
      animation: {
        marquee: "marquee 30s linear infinite",
        "marquee-right": "marquee-right 60s linear infinite",
        "fade-up": "fade-up .35s ease-out both",
      },
    },
  },
  plugins: [],
};

export default config;

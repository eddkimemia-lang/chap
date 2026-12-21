import type { MetadataRoute } from "next";
import { SITE } from "@/lib/seo";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "CHAP — Super Deals. Smart Shopping.",
    short_name: "CHAP",
    description: SITE.description,
    id: "/",
    start_url: "/",
    scope: "/",
    display: "standalone",
    orientation: "portrait",
    background_color: "#ffffff",
    theme_color: "#0044D0",
    lang: "en-KE",
    dir: "ltr",
    categories: ["shopping", "business"],
    icons: [
      { src: "/logo/fav.png", sizes: "608x608", type: "image/png", purpose: "any" },
      { src: "/logo/fav.png", sizes: "608x608", type: "image/png", purpose: "maskable" },
    ],
    shortcuts: [
      { name: "Super Deals", short_name: "Deals", url: "/deals", icons: [{ src: "/logo/fav.png", sizes: "608x608", type: "image/png" }] },
      { name: "All Products", short_name: "Products", url: "/products", icons: [{ src: "/logo/fav.png", sizes: "608x608", type: "image/png" }] },
      { name: "Track Order", short_name: "Track", url: "/track", icons: [{ src: "/logo/fav.png", sizes: "608x608", type: "image/png" }] },
    ],
  };
}

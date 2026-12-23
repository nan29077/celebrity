import type { MetadataRoute } from "next";
import { BRAND_NAME, BRAND_SLOGAN } from "@/lib/brand";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: BRAND_NAME,
    short_name: BRAND_NAME,
    description: BRAND_SLOGAN,
    lang: "ko",
    start_url: "/",
    display: "standalone",
    background_color: "#fff3f5",
    theme_color: "#ff416c",
    icons: [
      { src: "/crevio-192.png", sizes: "192x192", type: "image/png" },
      { src: "/crevio-512.png", sizes: "512x512", type: "image/png" },
      { src: "/crevio-maskable.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

import type { MetadataRoute } from "next";
import messages from "../../messages/en.json";
import { tokens } from "@/styles/tokens";

export default function manifest(): MetadataRoute.Manifest {
  return {
    id: "/",
    name: messages.meta.title,
    short_name: messages.meta.title,
    description: messages.meta.description,
    lang: "en",
    start_url: "/today",
    scope: "/",
    display: "standalone",
    background_color: tokens.color.bg.light,
    theme_color: tokens.color["bg-warm"].light,
    icons: [
      { src: "/brand/khairyat-icon-192.png", sizes: "192x192", type: "image/png", purpose: "any" },
      { src: "/brand/khairyat-icon-512.png", sizes: "512x512", type: "image/png", purpose: "any" },
      { src: "/brand/khairyat-icon-maskable-512.png", sizes: "512x512", type: "image/png", purpose: "maskable" },
    ],
  };
}

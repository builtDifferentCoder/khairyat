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
    icons: [192, 512].map((size) => ({
      src: `/api/pwa-icon/${size}`, sizes: `${size}x${size}`, type: "image/png", purpose: "any",
    })),
  };
}

import type { MetadataRoute } from "next";
import { LOCALE_CODES } from "@/i18n/locales";
import { localizedPath, siteUrl } from "@/lib/site-url";

const PAGES = [
  { path: "/", changeFrequency: "weekly", priority: 1 },
  { path: "/privacy", changeFrequency: "yearly", priority: 0.3 },
  { path: "/terms", changeFrequency: "yearly", priority: 0.3 },
] as const;

/** Every page in every language, on https://khairyat.com, with hreflang alternates. */
export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  const abs = (p: string) => new URL(p, base).toString();
  return PAGES.flatMap(({ path, changeFrequency, priority }) =>
    LOCALE_CODES.map((locale) => ({
      url: abs(localizedPath(locale, path)),
      changeFrequency,
      priority,
      alternates: { languages: Object.fromEntries(LOCALE_CODES.map((l) => [l, abs(localizedPath(l, path))])) },
    })),
  );
}

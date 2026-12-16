import type { MetadataRoute } from "next";
import { LOCALE_CODES } from "@/i18n/locales";
import { localizedPath, siteUrl } from "@/lib/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return LOCALE_CODES.flatMap((locale) => ["/", "/privacy", "/terms"].map((path) => ({
    url: new URL(localizedPath(locale, path), base).toString(),
    lastModified: path === "/privacy" ? "2026-12-17" : "2026-12-16",
    changeFrequency: path === "/" ? "weekly" : "yearly",
    priority: path === "/" ? 1 : 0.3,
  })));
}

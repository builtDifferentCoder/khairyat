import type { MetadataRoute } from "next";
import { LOCALE_CODES } from "@/i18n/locales";
import { localizedPath, siteUrl } from "@/lib/site-url";

export default function sitemap(): MetadataRoute.Sitemap {
  const base = siteUrl();
  return LOCALE_CODES.map((locale) => ({
    url: new URL(localizedPath(locale, "/"), base).toString(),
    changeFrequency: "weekly",
    priority: 1,
  }));
}

import type { Metadata } from "next";
import { DEFAULT_LOCALE, LOCALE_CODES } from "@/i18n/locales";
import { SITE_URL } from "./site";

/**
 * The public site URL, used for metadata, canonical links, the sitemap and robots.
 * Always https://khairyat.com, unless NEXT_PUBLIC_SITE_URL overrides it.
 */
export function siteUrl(): URL {
  return new URL(process.env.NEXT_PUBLIC_SITE_URL || SITE_URL);
}

/** "/privacy" in "ur" -> "/ur/privacy"; English has no prefix. */
export function localizedPath(locale: string, path: string): string {
  if (locale === DEFAULT_LOCALE) return path;
  return path === "/" ? `/${locale}` : `/${locale}${path}`;
}

/** Canonical URL for this page in this language, plus links to the other languages. */
export function pageAlternates(locale: string, path: string): Metadata["alternates"] {
  return {
    canonical: localizedPath(locale, path),
    languages: {
      ...Object.fromEntries(LOCALE_CODES.map((l) => [l, localizedPath(l, path)])),
      "x-default": path,
    },
  };
}

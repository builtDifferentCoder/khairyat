import { DEFAULT_LOCALE, LOCALE_CODES } from "@/i18n/locales";
import { LOCALE_COOKIE } from "@/i18n/routing";
import { localizedPath } from "@/lib/site-url";

type CookieReader = { get(name: string): { value: string } | undefined };

/** The visitor's chosen language (from the language menu cookie), for redirects outside the [locale] routes. */
export function chosenLocale(cookies: CookieReader): string {
  const value = cookies.get(LOCALE_COOKIE)?.value;
  return value && (LOCALE_CODES as readonly string[]).includes(value) ? value : DEFAULT_LOCALE;
}

/** Absolute URL for a page in the visitor's language, e.g. /ur/login?error=link. */
export function pageUrl(origin: string, locale: string, path: string, search?: Record<string, string>): URL {
  const url = new URL(localizedPath(locale, path), origin);
  for (const [k, v] of Object.entries(search ?? {})) url.searchParams.set(k, v);
  return url;
}

export function signedInPath(isAdmin: boolean) {
  return isAdmin ? "/admin" : "/dashboard";
}

/** Login page states passed in the URL. */
export const LOGIN_ERRORS = ["link", "unavailable"] as const;
export type LoginUrlError = (typeof LOGIN_ERRORS)[number];

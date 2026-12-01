import { defineRouting } from "next-intl/routing";
import { DEFAULT_LOCALE, LOCALE_CODES } from "./locales";

/** Cookie that remembers a language the visitor picked from the menu. */
export const LOCALE_COOKIE = "NEXT_LOCALE";

export const routing = defineRouting({
  locales: LOCALE_CODES,
  defaultLocale: DEFAULT_LOCALE,
  // English lives at /, other languages at /ur, /hi, ...
  localePrefix: "as-needed",
  // Never switch language from the browser's Accept-Language or the country.
  // A language is only used when the visitor picks it (see src/proxy.ts).
  localeDetection: false,
});

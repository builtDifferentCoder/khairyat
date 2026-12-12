/**
 * The ONE place languages are registered.
 * Adding a language = add `messages/<code>.json` (a full translation of en.json)
 * + one entry below. Nothing else needs to change.
 */
export type LocaleFont = "ur" | "hi" | "ar" | null;

export type LocaleConfig = {
  /** BCP 47 code, also the URL prefix (/ur). */
  code: string;
  /** The language's name in its own script, shown in the language menu. */
  name: string;
  /** Short code shown next to the globe icon. */
  short: string;
  dir: "ltr" | "rtl";
  /** Script font loaded only for this locale (design/tokens.json font.family). */
  font: LocaleFont;
  /** Only enabled locales are routed and listed in the menu. */
  enabled: boolean;
  /** True until a native speaker has checked the translation. */
  needsReview: boolean;
};

export const LOCALES = [
  { code: "en", name: "English", short: "EN", dir: "ltr", font: null, enabled: true, needsReview: false },
  { code: "ur", name: "اردو", short: "UR", dir: "rtl", font: "ur", enabled: false, needsReview: true },
] as const satisfies ReadonlyArray<LocaleConfig>;

export const DEFAULT_LOCALE = "en";

export const ENABLED_LOCALES = LOCALES.filter((locale): locale is Extract<(typeof LOCALES)[number], { enabled: true }> => locale.enabled);
export const LOCALE_CODES = ENABLED_LOCALES.map((l) => l.code);
export type Locale = (typeof LOCALE_CODES)[number];

export function localeConfig(code: string): LocaleConfig {
  return ENABLED_LOCALES.find((l) => l.code === code) ?? LOCALES[0];
}

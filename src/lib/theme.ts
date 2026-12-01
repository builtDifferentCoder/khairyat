export const THEMES = ["system", "light", "dark"] as const;
export type Theme = (typeof THEMES)[number];

export const THEME_COOKIE = "theme";
const ONE_YEAR = 60 * 60 * 24 * 365;

export function parseTheme(value: string | null | undefined): Theme {
  return THEMES.includes(value as Theme) ? (value as Theme) : "system";
}

/**
 * Runs in <head> before first paint: reads the cookie and sets data-theme on <html>,
 * so the page never flashes the wrong theme. Kept tiny and dependency-free.
 */
export const THEME_SCRIPT = `(function(){try{var m=document.cookie.match(/(?:^|; )${THEME_COOKIE}=(system|light|dark)(?:;|$)/);document.documentElement.setAttribute("data-theme",m?m[1]:"system")}catch(e){}})();`;

/** Applies and remembers the visitor's choice (client only). */
export function applyTheme(theme: Theme) {
  document.documentElement.setAttribute("data-theme", theme);
  document.cookie = `${THEME_COOKIE}=${theme}; path=/; max-age=${ONE_YEAR}; samesite=lax`;
}

export function currentTheme(): Theme {
  return parseTheme(document.documentElement.getAttribute("data-theme"));
}

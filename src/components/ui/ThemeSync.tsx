"use client";

import { useLayoutEffect } from "react";
import { parseTheme, THEME_COOKIE } from "@/lib/theme";

/**
 * Fallback for pages React renders on the client (e.g. the 404 page), where the
 * inline <head> script never runs. Applies the saved theme before the first paint.
 */
export function ThemeSync() {
  useLayoutEffect(() => {
    const saved = document.cookie.match(new RegExp(`(?:^|; )${THEME_COOKIE}=([a-z]+)`))?.[1];
    document.documentElement.setAttribute("data-theme", parseTheme(saved));
  }, []);
  return null;
}

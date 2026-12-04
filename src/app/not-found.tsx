import { NextIntlClientProvider } from "next-intl";
import { NotFoundView } from "@/components/sections/NotFoundView";
import en from "../../messages/en.json";
import { display, mono, sans } from "@/lib/fonts";
import { THEME_SCRIPT } from "@/lib/theme";
import "./globals.css";

/**
 * Fallback for requests outside any locale (e.g. a missing file with an extension).
 * Locale pages use src/app/[locale]/not-found.tsx instead.
 */
export default function RootNotFound() {
  return (
    <html lang="en" data-theme="system" suppressHydrationWarning className={`${display.variable} ${sans.variable} ${mono.variable}`}>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <NextIntlClientProvider locale="en" messages={en}>
          <NotFoundView />
        </NextIntlClientProvider>
      </body>
    </html>
  );
}

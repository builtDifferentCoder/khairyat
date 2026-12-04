import Link from "next/link";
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
        <main className="mx-auto flex max-w-content flex-col items-start gap-6 px-4 py-28 md:px-6">
          <p className="font-mono text-sm text-text-muted">{"404"}</p>
          <h1 className="text-3xl md:text-4xl">{en.notFound.title}</h1>
          <p className="max-w-text text-text-muted">{en.notFound.body}</p>
          <Link href="/" className="text-action-text underline underline-offset-3">
            {en.notFound.cta}
          </Link>
        </main>
      </body>
    </html>
  );
}

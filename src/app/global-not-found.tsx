import { headers } from "next/headers";
import { NotFoundView } from "@/components/sections/NotFoundView";
import { display, sans } from "@/lib/fonts";
import { THEME_SCRIPT } from "@/lib/theme";
import en from "../../messages/en.json";
import "./globals.css";

export default async function GlobalNotFound() {
  return (
    <html lang="en" data-theme="system" suppressHydrationWarning className={`${display.variable} ${sans.variable} antialiased`}>
      <head>
        <title>{en.meta.title}</title>
        <script nonce={(await headers()).get("x-nonce") ?? undefined} dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body>
        <NotFoundView brand={en.nav.brand} {...en.notFound} />
      </body>
    </html>
  );
}

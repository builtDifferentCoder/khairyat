import { PushNavigation } from "@/components/checkin/PushNavigation";
import type { Metadata } from "next";
import { getMessages, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { NextIntlClientProvider } from "next-intl";
import { DEFAULT_LOCALE, localeConfig, LOCALE_CODES } from "@/i18n/locales";
import { display, sans } from "@/lib/fonts";
import { siteUrl } from "@/lib/site-url";
import { THEME_SCRIPT } from "@/lib/theme";
import { ThemeSync } from "@/components/ui/ThemeSync";
import { NavigationProgress } from "@/components/ui/NavigationProgress";
import messages from "../../../messages/en.json";
import "../globals.css";

export function generateStaticParams() {
  return LOCALE_CODES.map((locale) => ({ locale }));
}

const { title, description, ogAlt } = messages.meta;

export const metadata: Metadata = {
  metadataBase: siteUrl(),
  title,
  description,
  openGraph: {
    type: "website",
    siteName: title,
    title,
    description,
    locale: DEFAULT_LOCALE,
    images: [{ url: "/opengraph-image.png", width: 1200, height: 630, alt: ogAlt }],
  },
  twitter: { card: "summary_large_image", title, description, images: [{ url: "/twitter-image.png", alt: ogAlt }] },
  manifest: "/manifest.webmanifest",
  icons: {
    icon: [
      { url: "/brand/khairyat-icon-32.png", type: "image/png", sizes: "32x32" },
      { url: "/icon.svg", type: "image/svg+xml", sizes: "any" },
    ],
    apple: [{ url: "/brand/khairyat-icon-180.png", type: "image/png", sizes: "180x180" }],
  },
};

export default async function LocaleLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = DEFAULT_LOCALE;
  setRequestLocale(locale);
  const config = localeConfig(locale);
  const { admin, alerts, app, checkin, club, dev, invites, login, settings, tabs } = await getMessages();

  return (
    <html
      lang={locale}
      dir={config.dir}
      data-theme="system"
      // The inline script below may change data-theme before React hydrates.
      suppressHydrationWarning
      className={`${display.variable} ${sans.variable} antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_SCRIPT }} />
      </head>
      <body className="min-h-full">
        <ThemeSync />
        <Suspense><NavigationProgress /></Suspense>
        <NextIntlClientProvider messages={{ admin, alerts, app, checkin, club, dev, invites, login, settings, tabs }}><Suspense><PushNavigation /></Suspense>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}

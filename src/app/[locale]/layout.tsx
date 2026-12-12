import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { NextIntlClientProvider } from "next-intl";
import { DEFAULT_LOCALE, localeConfig, LOCALE_CODES } from "@/i18n/locales";
import { display, sans } from "@/lib/fonts";
import { siteUrl } from "@/lib/site-url";
import { THEME_SCRIPT } from "@/lib/theme";
import { ThemeSync } from "@/components/ui/ThemeSync";
import "../globals.css";

export function generateStaticParams() {
  return LOCALE_CODES.map((locale) => ({ locale }));
}

export async function generateMetadata(): Promise<Metadata> {
  const locale = DEFAULT_LOCALE;
  const t = await getTranslations({ locale, namespace: "meta" });
  const title = t("title");
  const description = t("description");
  return {
    metadataBase: siteUrl(),
    title,
    description,
    // The share image lives at /opengraph-image (outside the locale segment), so link it explicitly.
    openGraph: {
      type: "website",
      siteName: "Khairyat",
      title,
      description,
      locale,
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: t("ogAlt") }],
    },
    twitter: { card: "summary_large_image", title, description, images: ["/opengraph-image"] },
    manifest: "/manifest.webmanifest",
    icons: { icon: [{ url: "/icon", type: "image/png", sizes: "64x64" }], apple: [{ url: "/api/pwa-icon/192", sizes: "192x192" }] },
  };
}

export default function LocaleLayout({ children }: LayoutProps<"/[locale]">) {
  const locale = DEFAULT_LOCALE;
  setRequestLocale(locale);
  const config = localeConfig(locale);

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
        <NextIntlClientProvider>{children}</NextIntlClientProvider>
      </body>
    </html>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { hasLocale, NextIntlClientProvider } from "next-intl";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { localeConfig, LOCALE_CODES } from "@/i18n/locales";
import { routing } from "@/i18n/routing";
import { mono, nastaliq, sans } from "@/lib/fonts";
import { siteUrl } from "@/lib/site-url";
import { THEME_SCRIPT } from "@/lib/theme";
import { ThemeSync } from "@/components/ui/ThemeSync";
import "../globals.css";

export function generateStaticParams() {
  return LOCALE_CODES.map((locale) => ({ locale }));
}

export async function generateMetadata({ params }: LayoutProps<"/[locale]">): Promise<Metadata> {
  const { locale } = await params;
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
      siteName: "Khairiyat",
      title,
      description,
      locale,
      images: [{ url: "/opengraph-image", width: 1200, height: 630, alt: t("ogAlt") }],
    },
    twitter: { card: "summary_large_image", title, description, images: ["/opengraph-image"] },
    icons: { icon: [{ url: "/icon", type: "image/png", sizes: "64x64" }] },
    alternates: {
      languages: Object.fromEntries(LOCALE_CODES.map((l) => [l, l === routing.defaultLocale ? "/" : `/${l}`])),
    },
  };
}

/** Script fonts are attached only in their own locale, so English pages never download them. */
const SCRIPT_FONTS = { ur: nastaliq.variable, hi: "", ar: "" } as const;

export default async function LocaleLayout({ children, params }: LayoutProps<"/[locale]">) {
  const { locale } = await params;
  if (!hasLocale(routing.locales, locale)) notFound();
  setRequestLocale(locale);
  const config = localeConfig(locale);
  const scriptFont = config.font ? SCRIPT_FONTS[config.font] : "";

  return (
    <html
      lang={locale}
      dir={config.dir}
      data-theme="system"
      // The inline script below may change data-theme before React hydrates.
      suppressHydrationWarning
      className={`${sans.variable} ${mono.variable} ${scriptFont} antialiased`}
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

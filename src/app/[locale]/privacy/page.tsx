import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { LegalPage } from "@/components/sections/LegalPage";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { pageAlternates } from "@/lib/site-url";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: DEFAULT_LOCALE, namespace: "legal.privacy" });
  return { title: t("title"), description: t("intro"), alternates: pageAlternates(DEFAULT_LOCALE, "/privacy") };
}

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <LegalPage kind="privacy" />;
}

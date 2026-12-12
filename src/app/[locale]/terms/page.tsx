import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LegalPage } from "@/components/sections/LegalPage";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { pageAlternates } from "@/lib/site-url";
import messages from "../../../../messages/en.json";

export const metadata: Metadata = {
  title: messages.legal.terms.title,
  description: messages.legal.terms.intro,
  alternates: pageAlternates(DEFAULT_LOCALE, "/terms"),
};

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <LegalPage kind="terms" />;
}

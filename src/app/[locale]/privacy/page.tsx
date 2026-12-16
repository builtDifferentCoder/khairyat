import type { Metadata } from "next";
import { setRequestLocale } from "next-intl/server";
import { LegalPage } from "@/components/sections/LegalPage";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { publicMetadata } from "@/lib/public-metadata";

export const metadata: Metadata = publicMetadata("privacy");

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <LegalPage kind="privacy" />;
}

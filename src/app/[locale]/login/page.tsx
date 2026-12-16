import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { AccountPage } from "@/components/sections/AccountPage";
import { LoginNotices } from "@/components/sections/LoginForm";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { LOGIN_ERRORS } from "@/lib/auth/redirects";
import { pageAlternates } from "@/lib/site-url";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: DEFAULT_LOCALE, namespace: "login" });
  return { title: t("metaTitle"), alternates: pageAlternates(DEFAULT_LOCALE, "/login"), robots: { index: false, follow: false } };
}

async function NoticesFromUrl({ searchParams }: { searchParams: PageProps<"/[locale]/login">["searchParams"] }) {
  const { error, status } = await searchParams;
  return <LoginNotices urlError={LOGIN_ERRORS.find((value) => value === error) ?? null} deleted={status === "deleted"} />;
}

export default function LoginPage({ searchParams }: PageProps<"/[locale]/login">) {
  setRequestLocale(DEFAULT_LOCALE);
  return <AccountPage mode="login" notices={<Suspense><NoticesFromUrl searchParams={searchParams} /></Suspense>} />;
}

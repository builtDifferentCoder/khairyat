import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { FoundationHeader } from "@/components/sections/FoundationHeader";
import { LoginForm, LoginNotices } from "@/components/sections/LoginForm";
import { SunIllustration } from "@/components/ui/SunIllustration";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { LOGIN_ERRORS } from "@/lib/auth/redirects";
import { pageAlternates } from "@/lib/site-url";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: DEFAULT_LOCALE, namespace: "login" });
  return { title: t("metaTitle"), alternates: pageAlternates(DEFAULT_LOCALE, "/login"), robots: { index: false } };
}

async function NoticesFromUrl({ searchParams }: { searchParams: PageProps<"/[locale]/login">["searchParams"] }) {
  const { error, status } = await searchParams;
  return <LoginNotices urlError={LOGIN_ERRORS.find((value) => value === error) ?? null} deleted={status === "deleted"} />;
}

export default function LoginPage({ searchParams }: PageProps<"/[locale]/login">) {
  setRequestLocale(DEFAULT_LOCALE);
  return (
    <>
      <FoundationHeader />
      <main id="main" className="mx-auto flex max-w-app flex-col gap-6 px-6 py-10 md:py-16">
        <SunIllustration className="size-16" />
        <LoginForm notices={<Suspense fallback={null}><NoticesFromUrl searchParams={searchParams} /></Suspense>} />
      </main>
    </>
  );
}

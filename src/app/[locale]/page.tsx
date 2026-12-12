import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { SignOutForm } from "@/components/sections/SignOutForm";
import { ButtonLink } from "@/components/ui/Button";
import { SunIllustration } from "@/components/ui/SunIllustration";
import { FoundationHeader } from "@/components/sections/FoundationHeader";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getSession } from "@/lib/auth/session";
import { pageAlternates } from "@/lib/site-url";

export function generateMetadata() {
  return { alternates: pageAlternates(DEFAULT_LOCALE, "/") };
}

async function HomeAction() {
  const [session, t] = await Promise.all([getSession(), getTranslations("foundation")]);
  return session ? (
    <div className="flex min-w-0 flex-col items-start gap-4">
      <p className="wrap-anywhere">{t("signedIn", { email: session.user.email })}</p>
      <ButtonLink href="/today" className="self-start">{t("openApp")}</ButtonLink>
      <SignOutForm outlined />
    </div>
  ) : (
    <div className="flex flex-wrap gap-3">
      <ButtonLink href="/welcome">{t("getStarted")}</ButtonLink>
      <ButtonLink href="/login" variant="secondary">{t("signIn")}</ButtonLink>
    </div>
  );
}

export default async function Home() {
  setRequestLocale(DEFAULT_LOCALE);
  const t = await getTranslations("foundation");
  return (
    <>
      <FoundationHeader />
      <main id="main" className="mx-auto flex max-w-app flex-col gap-6 px-6 py-12 md:py-20">
        <SunIllustration className="size-20" />
        <h1 className="text-page-mobile md:text-app-title">{t("title")}</h1>
        <p className="text-lg text-text-muted">{t("lead")}</p>
        <Suspense fallback={<div aria-hidden="true" className="h-control w-28 rounded-button bg-surface-soft" />}>
          <HomeAction />
        </Suspense>
      </main>
      <footer className="mx-auto max-w-app px-6 pb-8 text-sm text-text-muted">{t("safety")}</footer>
    </>
  );
}

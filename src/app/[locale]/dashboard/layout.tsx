import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { DashboardProfile } from "@/components/sections/DashboardProfile";
import { DashboardSidebar } from "@/components/sections/DashboardSidebar";
import { Footer } from "@/components/sections/Footer";
import { Container } from "@/components/ui/Container";
import { LanguageMenu } from "@/components/ui/LanguageMenu";
import { ThemeMenu } from "@/components/ui/ThemeMenu";

export default async function DashboardLayout({ children, params }: LayoutProps<"/[locale]/dashboard">) {
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("nav");

  return (
    <div className="min-h-dvh bg-bg md:flex">
      <a
        href="#main"
        className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-20 focus:rounded-sm focus:bg-surface focus:p-3"
      >
        {t("skip")}
      </a>
      <Suspense fallback={<div className="min-h-16 border-border bg-surface md:basis-1/4 md:shrink-0 md:border-e lg:basis-1/5" aria-hidden="true" />}>
        <DashboardSidebar
          preferences={(
            <>
              <LanguageMenu label={t("language")} placement="up" />
              <ThemeMenu
                label={t("appearance")}
                placement="up"
                optionLabels={{ system: t("themes.system"), light: t("themes.light"), dark: t("themes.dark") }}
              />
            </>
          )}
          profile={(
            <Suspense fallback={<div className="min-h-12" aria-hidden="true" />}>
              <DashboardProfile />
            </Suspense>
          )}
        />
      </Suspense>
      <div className="flex min-w-0 flex-1 flex-col">
        <main id="main" tabIndex={-1} className="flex-1">
          <Container className="py-8 md:py-12">{children}</Container>
        </main>
        <Footer band={false} showPreferences={false} />
      </div>
    </div>
  );
}

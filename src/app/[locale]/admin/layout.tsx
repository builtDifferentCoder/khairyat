import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { Logo } from "@/components/ui/Logo";
import { LanguageMenu } from "@/components/ui/LanguageMenu";
import { ThemeMenu } from "@/components/ui/ThemeMenu";
import { requireAdmin } from "@/lib/admin/session";
import { AdminNav } from "@/components/sections/AdminNav";
import { DashboardProfile } from "@/components/sections/DashboardProfile";
import { Link } from "@/i18n/navigation";

export async function generateMetadata({ params }: LayoutProps<"/[locale]/admin">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "admin" });
  return { title: t("title"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

async function AdminFrame({ children }: { children: ReactNode }) {
  const { engine } = await requireAdmin();
  const [t, nav] = await Promise.all([getTranslations("admin"), getTranslations("nav")]);
  return (
    <div className="min-h-dvh bg-bg-subtle text-text">
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-20 focus:bg-surface focus:p-3">{nav("skip")}</a>
      <header className="bg-ink text-text-on-color">
        <Container className="flex min-h-header flex-wrap items-center gap-x-8 gap-y-1">
          <Link href="/admin" className="flex items-baseline gap-2 font-display text-2xl uppercase"><Logo />{t("title")}</Link>
          <AdminNav label={t("title")} labels={{ overview: t("overview"), today: t("today"), accounts: t("accounts"), waitlist: t("waitlist") }} />
          <div className="ms-auto flex">
            <LanguageMenu label={nav("language")} compact />
            <ThemeMenu label={nav("appearance")} optionLabels={{ system: nav("themes.system"), light: nav("themes.light"), dark: nav("themes.dark") }} />
            <DashboardProfile />
          </div>
        </Container>
      </header>
      {engine.manual && <div className="border-b-2 border-border-strong bg-warn-bg py-3 text-text-on-warning">
        <Container><strong>{t("manual")}</strong>{" "}{t("manualDescription")}</Container>
      </div>}
      <Container className="pb-20 pt-10">
        <main id="admin-main" className="flex flex-col gap-8">
          {children}
        </main>
      </Container>
    </div>
  );
}

export default async function AdminLayout({ children, params }: LayoutProps<"/[locale]/admin">) {
  const { locale } = await params;
  setRequestLocale(locale);
  return <Suspense fallback={null}><AdminFrame>{children}</AdminFrame></Suspense>;
}

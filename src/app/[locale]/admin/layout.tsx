import type { Metadata } from "next";
import { getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { Logo } from "@/components/ui/Logo";
import { Notice } from "@/components/ui/Notice";
import { ThemeMenu } from "@/components/ui/ThemeMenu";
import { requireAdmin } from "@/lib/admin/session";
import { AdminNav } from "@/components/sections/AdminNav";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: "en", namespace: "admin" });
  return { title: t("title"), robots: { index: false, follow: false }, referrer: "no-referrer" };
}

async function AdminFrame({ children }: { children: ReactNode }) {
  const { engine } = await requireAdmin();
  const [t, nav] = await Promise.all([getTranslations({ locale: "en", namespace: "admin" }), getTranslations({ locale: "en", namespace: "nav" })]);
  return (
    <div lang="en" dir="ltr" className="min-h-dvh bg-bg text-text">
      <a href="#admin-main" className="sr-only focus:not-sr-only focus:absolute focus:start-4 focus:top-4 focus:z-20 focus:bg-surface focus:p-3">{nav("skip")}</a>
      <header className="border-b border-border bg-surface">
        <Container className="flex min-h-16 flex-wrap items-center gap-x-6 gap-y-1">
          <Logo className="text-xl" />
          <AdminNav label={t("title")} labels={{ overview: t("overview"), today: t("today"), accounts: t("accounts"), waitlist: t("waitlist") }} />
          <span className="ms-auto">
            <ThemeMenu label={nav("appearance")} optionLabels={{ system: nav("themes.system"), light: nav("themes.light"), dark: nav("themes.dark") }} />
          </span>
        </Container>
      </header>
      <Container className="py-12 md:py-16">
        <main id="admin-main" className="flex flex-col gap-8">
          {engine.manual && <Notice tone="info"><strong>{t("manual")}</strong><p className="text-text-muted">{t("manualDescription")}</p></Notice>}
          {children}
        </main>
      </Container>
    </div>
  );
}

export default function AdminLayout({ children }: LayoutProps<"/[locale]/admin">) {
  return <Suspense fallback={null}><AdminFrame>{children}</AdminFrame></Suspense>;
}

import { getTranslations } from "next-intl/server";
import { Suspense, type ReactNode } from "react";
import { Container } from "@/components/ui/Container";
import { Logo } from "@/components/ui/Logo";
import { ThemeMenu } from "@/components/ui/ThemeMenu";
import { Link } from "@/i18n/navigation";

import { getIdentity } from "@/lib/auth/session";

async function BrandLink() {
  return <Link href={await getIdentity() ? "/today" : "/"} className="inline-flex min-h-control items-center"><Logo /></Link>;
}

export async function FoundationHeader({ navigation }: { navigation?: ReactNode }) {
  const t = await getTranslations("nav");
  return (
    <header className="border-b border-border bg-bg">
      <a href="#main" className="sr-only focus:not-sr-only focus:absolute focus:z-20 focus:bg-surface focus:p-3">
        {t("skip")}
      </a>
      <Container className={`flex items-center justify-between gap-3 py-3${navigation ? " flex-wrap" : ""}`}>
        <Suspense fallback={<span className="inline-flex min-h-control items-center"><Logo /></span>}><BrandLink /></Suspense>
        {navigation}
        <ThemeMenu label={t("appearance")} optionLabels={{
          system: t("themes.system"), light: t("themes.light"), dark: t("themes.dark"),
        }} />
      </Container>
    </header>
  );
}

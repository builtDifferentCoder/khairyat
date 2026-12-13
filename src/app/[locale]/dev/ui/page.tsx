import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { AppTabs } from "@/components/ui/AppTabs";
import { Accordion } from "@/components/ui/Accordion";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { Logo } from "@/components/ui/Logo";
import { Notice } from "@/components/ui/Notice";
import { TextLink } from "@/components/ui/TextLink";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { SegmentedDemo } from "./SegmentedDemo";

export async function generateMetadata(): Promise<Metadata> {
  const t = await getTranslations({ locale: DEFAULT_LOCALE, namespace: "dev" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

async function Panel({ theme }: { theme: "light" | "dark" }) {
  const t = await getTranslations();
  return (
    <section data-theme={theme} className="flex min-w-0 flex-col gap-4 bg-bg p-5 text-text md:p-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-2xl">{t(`nav.themes.${theme}`)}</h2>
        <Logo />
      </div>
      <h3 id={`${theme}-actions`}>{t("dev.actions")}</h3>
      <div className="flex flex-wrap items-center gap-3 pb-2">
        <ButtonLink href={`#${theme}-fields`}>{t("dev.primary")}</ButtonLink>
        <ButtonLink variant="secondary" href="/login">{t("dev.secondary")}</ButtonLink>
        <Button disabled>{t("dev.disabled")}</Button>
      </div>
      <h3 id={`${theme}-fields`}>{t("dev.fields")}</h3>
      <SegmentedDemo />
      <h3 id={`${theme}-card`}>{t("dev.card")}</h3>
      <Card className="flex flex-col items-start gap-3">
        <h4 className="font-display text-xl font-heavy">{t("dev.cardTitle")}</h4>
        <p className="text-text-muted">{t("dev.cardBody")}</p>
        <div className="flex flex-wrap gap-2">
          <Badge tone="success">{t("dev.accepted")}</Badge>
          <Badge tone="warning">{t("dev.waiting")}</Badge>
          <Badge tone="error">{t("dev.missed")}</Badge>
        </div>
        <TextLink href={`#${theme}-actions`}>{t("dev.actions")}</TextLink>
      </Card>
      <Accordion items={[{ id: theme, question: t("dev.cardTitle"), answer: t("dev.cardBody") }]} />
      <Notice tone="info">{t("dev.noPeople")}</Notice>
      <Notice tone="error">{t("app.error")}</Notice>
      <Notice tone="success">{t("dev.ready")}</Notice>
      <div aria-hidden="true" className="h-control w-full rounded-card bg-surface-soft" />
      <h3>{t("dev.tabs")}</h3>
      <AppTabs active="today" links={{ today: `#${theme}-actions`, people: `#${theme}-card`, lookingOut: `#${theme}-card`, settings: `#${theme}-fields` }} />
    </section>
  );
}

export default async function DevUiPage() {
  if (process.env.VERCEL_ENV === "production") notFound();
  setRequestLocale(DEFAULT_LOCALE);
  const t = await getTranslations("dev");
  return (
    <main id="main">
      <Container className="py-8">
        <h1 className="text-page-mobile">{t("title")}</h1>
        <p className="mt-3 text-text-muted">{t("intro")}</p>
      </Container>
      <div className="grid border-y border-border lg:grid-cols-2">
        <Panel theme="light" />
        <Panel theme="dark" />
      </div>
    </main>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { getTranslations, setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { ChatPreview } from "@/components/ui/ChatPreview";
import { StepBadge } from "@/components/ui/StepBadge";
import { StatusBlock } from "@/components/ui/StatusBlock";
import { WeekGridTable } from "@/components/ui/WeekGridTable";
import { Accordion } from "@/components/ui/Accordion";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { LanguageMenu } from "@/components/ui/LanguageMenu";
import { Logo } from "@/components/ui/Logo";
import { Select } from "@/components/ui/Select";
import { Status } from "@/components/ui/Status";
import { TextLink } from "@/components/ui/TextLink";
import { ThemeMenu } from "@/components/ui/ThemeMenu";
import { tokens } from "@/styles/tokens";
import { SegmentedDemo } from "./SegmentedDemo";

export async function generateMetadata({ params }: PageProps<"/[locale]/dev/ui">): Promise<Metadata> {
  const { locale } = await params;
  const t = await getTranslations({ locale, namespace: "dev" });
  return { title: t("title"), robots: { index: false, follow: false } };
}

/** Static class names so Tailwind generates them. One per semantic colour token. */
const SWATCHES = [
  ["bg", "bg-bg"],
  ["bg-warm", "bg-bg-warm"],
  ["surface", "bg-surface"],
  ["surface-soft", "bg-surface-soft"],
  ["text", "bg-text"],
  ["text-muted", "bg-text-muted"],
  ["text-subtle", "bg-text-subtle"],
  ["border", "bg-border"],
  ["coral", "bg-coral"],
  ["coral-press", "bg-coral-press"],
  ["coral-text", "bg-coral-text"],
  ["sun", "bg-sun"],
  ["on-bright", "bg-on-bright"],
  ["plum", "bg-plum"],
  ["plum-raised", "bg-plum-raised"],
  ["ok", "bg-ok"],
  ["ok-soft", "bg-ok-soft"],
  ["ok-text", "bg-ok-text"],
  ["warn-soft", "bg-warn-soft"],
  ["warn-text", "bg-warn-text"],
  ["alert-soft", "bg-alert-soft"],
  ["alert-text", "bg-alert-text"],
] as const satisfies ReadonlyArray<readonly [keyof typeof tokens.color, string]>;

const TYPE = [
  ["4xl", "text-4xl font-bold tracking-heading"],
  ["3xl", "text-3xl font-bold tracking-heading"],
  ["2xl", "text-2xl font-bold tracking-heading"],
  ["xl", "text-xl"],
  ["lg", "text-lg"],
  ["md", "text-md"],
  ["sm", "text-sm"],
  ["xs", "text-xs"],
] as const;

const SPACING = [
  ["1", "w-1"],
  ["2", "w-2"],
  ["3", "w-3"],
  ["4", "w-4"],
  ["5", "w-5"],
  ["6", "w-6"],
  ["8", "w-8"],
  ["10", "w-10"],
  ["12", "w-12"],
  ["16", "w-16"],
  ["20", "w-20"],
  ["28", "w-28"],
] as const;

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-4 border-t border-border pt-6">
      <h3 className="text-lg font-semibold">{title}</h3>
      {children}
    </section>
  );
}

async function Panel({ theme }: { theme: "light" | "dark" }) {
  const t = await getTranslations();
  return (
    <div data-theme={theme} className="flex min-w-0 flex-col gap-8 bg-bg p-6 text-text">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl">{t(`nav.themes.${theme}`)}</h2>
        <Logo className="text-2xl" />
      </div>

      <Block title={t("dev.colours")}>
        <ul className="grid grid-cols-2 gap-3">
          {SWATCHES.map(([name, cls]) => (
            <li key={name} className="flex items-center gap-3">
              <span aria-hidden="true" className={`size-8 shrink-0 border border-border ${cls}`} />
              <span className="flex flex-col">
                <span className="font-mono text-xs">{name}</span>
                <span className="font-mono text-xs text-text-muted">{tokens.color[name][theme]}</span>
              </span>
            </li>
          ))}
        </ul>
      </Block>

      <Block title={t("dev.type")}>
        {TYPE.map(([name, cls]) => (
          <div key={name} className="flex flex-col gap-1">
            <span className="font-mono text-xs text-text-muted">
              {name} · {tokens.font.size[name]}
            </span>
            <span className={cls}>{t("hero.title")}</span>
          </div>
        ))}
        <span className="font-mono text-md">{"09:12 · 499 · 7/7 · 01"}</span>
      </Block>

      <Block title={t("dev.spacing")}>
        {SPACING.map(([name, cls]) => (
          <div key={name} className="flex items-center gap-3">
            <span className="w-8 font-mono text-xs text-text-muted">{name}</span>
            <span aria-hidden="true" className={`h-3 bg-ink ${cls}`} />
            <span className="font-mono text-xs text-text-muted">{tokens.space[name]}</span>
          </div>
        ))}
        <div className="flex flex-wrap gap-4">
          {(["rounded-tile", "rounded-input", "rounded-button", "rounded-card", "rounded-block"] as const).map((r) => (
            <span key={r} className="flex flex-col items-center gap-1">
              <span aria-hidden="true" className={`size-12 border border-border-strong bg-surface ${r}`} />
              <span className="font-mono text-xs text-text-muted">{r.replace("rounded-", "")}</span>
            </span>
          ))}
        </div>
      </Block>

      <Block title={t("dev.buttons")}>
        <div className="flex flex-wrap gap-3">
          <Button>{t("hero.cta")}</Button>
          <Button variant="inverse">{t("dev.hover")}</Button>
          <Button disabled>{t("dev.disabled")}</Button>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary">{t("hero.secondary")}</Button>
          <Button variant="secondary" className="bg-bg-subtle">
            {t("dev.hover")}
          </Button>
          <ButtonLink href="#top" variant="secondary">
            {t("dev.link")}
          </ButtonLink>
        </div>
        <p>
          {t.rich("dev.sample", { link: (text) => <TextLink href="#top">{text}</TextLink> })}
        </p>
      </Block>

      <Block title={t("dev.fields")}>
        <FormField label={t("waitlist.fields.name")}>{(p) => <Input {...p} placeholder={t("dev.name")} />}</FormField>
        <FormField label={t("waitlist.fields.email")} error={t("waitlist.errors.email")}>
          {(p) => <Input {...p} defaultValue="ayesha@" />}
        </FormField>
        <FormField label={t("dev.disabled")}>{(p) => <Input {...p} disabled defaultValue={t("dev.disabled")} />}</FormField>
        <FormField label={t("waitlist.fields.country")}>
          {(p) => (
            <Select {...p} defaultValue="">
              <option value="" disabled>
                {t("waitlist.choose")}
              </option>
              <option>{t("waitlist.countries.Pakistan")}</option>
              <option>{t("waitlist.countries.UK")}</option>
            </Select>
          )}
        </FormField>
      </Block>

      <Block title={t("dev.cards")}>
        <Card className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold">{t("dev.card")}</span>
            <Badge>{t("dev.badge")}</Badge>
          </div>
          <Status status="ok" label={t("dashboard.status.replied_ok")} time="09:12" />
          <Status status="warn" label={t("dashboard.status.reminded")} time="11:00" />
          <Status status="alert" label={t("dashboard.status.missed")} time="13:00" />
          <Status status="pending" label={t("dashboard.status.sent")} time="09:00" />
        </Card>
      </Block>

      <StatusBlock heading={t("dashboard.today")} status="ok" label={t("dashboard.status.replied_ok")} time="09:12" />
      <WeekGridTable
        label={t("week.label")}
        cells={(["mon", "tue", "wed", "thu", "fri", "sat", "sun"] as const).map((day, index) => ({
          key: day,
          day: t(`week.days.${day}`),
          time: index === 3 ? null : "09:12",
          status: index === 3 ? "alert" : "ok",
          label: t(index === 3 ? "dashboard.weekStatus.missed" : "dashboard.weekStatus.replied_ok"),
          today: index === 6,
        }))}
      />
      <div className="flex gap-3"><StepBadge number={1} /><StepBadge number={2} /><StepBadge number={3} /></div>
      <ChatPreview />

      <Block title={t("dev.menus")}>
        <SegmentedDemo />
        <div className="flex gap-2">
          <LanguageMenu label={t("nav.language")} />
          <ThemeMenu label={t("nav.appearance")} optionLabels={{ system: t("nav.themes.system"), light: t("nav.themes.light"), dark: t("nav.themes.dark") }} />
        </div>
      </Block>

      <Block title={t("dev.accordion")}>
        <Accordion
          defaultOpen={["a"]}
          items={[
            { id: "a", question: t("faq.items.languages.q"), answer: t("faq.items.languages.a") },
            { id: "b", question: t("faq.items.cancel.q"), answer: t("faq.items.cancel.a") },
          ]}
        />
      </Block>
    </div>
  );
}

export default async function DevUiPage({ params }: PageProps<"/[locale]/dev/ui">) {
  if (process.env.VERCEL_ENV === "production") notFound();
  const { locale } = await params;
  setRequestLocale(locale);
  const t = await getTranslations("dev");

  return (
    <main id="top">
      <Container className="py-12">
        <h1 className="text-3xl md:text-4xl">{t("title")}</h1>
        <p className="mt-3 max-w-text text-text-muted">
          {t("intro")}
        </p>
      </Container>
      <div className="grid border-y border-border lg:grid-cols-2">
        <Panel theme="light" />
        <Panel theme="dark" />
      </div>
    </main>
  );
}

import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { setRequestLocale } from "next-intl/server";
import type { ReactNode } from "react";
import { AjrakBand } from "@/components/ui/AjrakBand";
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

export const metadata: Metadata = {
  title: "UI review — Khairyat",
  robots: { index: false, follow: false },
};

/** Static class names so Tailwind generates them. One per semantic colour token. */
const SWATCHES = [
  ["bg", "bg-bg"],
  ["bg-subtle", "bg-bg-subtle"],
  ["surface", "bg-surface"],
  ["text", "bg-text"],
  ["text-muted", "bg-text-muted"],
  ["text-on-color", "bg-text-on-color"],
  ["border-strong", "bg-border-strong"],
  ["border", "bg-border"],
  ["ink", "bg-ink"],
  ["brand", "bg-brand"],
  ["brand-dot", "bg-brand-dot"],
  ["indigo", "bg-indigo"],
  ["ok", "bg-ok"],
  ["warn-bg", "bg-warn-bg"],
  ["alert", "bg-alert"],
  ["text-on-warning", "bg-text-on-warning"],
  ["text-on-ok", "bg-text-on-ok"],
  ["ok-text", "bg-ok-text"],
  ["alert-text", "bg-alert-text"],
  ["action-text", "bg-action-text"],
  ["light-panel", "bg-light-panel"],
  ["pattern-ink", "bg-pattern-ink"],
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

function Panel({ theme }: { theme: "light" | "dark" }) {
  return (
    <div data-theme={theme} className="flex min-w-0 flex-col gap-8 bg-bg p-6 text-text">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <h2 className="text-2xl">{theme === "light" ? "Light" : "Dark"}</h2>
        <Logo className="text-2xl" />
      </div>

      <Block title="Semantic colours">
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

      <Block title="Type scale">
        {TYPE.map(([name, cls]) => (
          <div key={name} className="flex flex-col gap-1">
            <span className="font-mono text-xs text-text-muted">
              {name} · {tokens.font.size[name]}
            </span>
            <span className={cls}>Know your parents are okay</span>
          </div>
        ))}
        <span className="font-mono text-md">09:12 · Rs 499 · 7/7 · 01</span>
      </Block>

      <Block title="Spacing and radius">
        {SPACING.map(([name, cls]) => (
          <div key={name} className="flex items-center gap-3">
            <span className="w-8 font-mono text-xs text-text-muted">{name}</span>
            <span aria-hidden="true" className={`h-3 bg-ink ${cls}`} />
            <span className="font-mono text-xs text-text-muted">{tokens.space[name]}</span>
          </div>
        ))}
        <div className="flex gap-4">
          {(["rounded-none"] as const).map((r) => (
            <span key={r} className="flex flex-col items-center gap-1">
              <span aria-hidden="true" className={`size-12 border border-border-strong bg-surface ${r}`} />
              <span className="font-mono text-xs text-text-muted">{r.replace("rounded-", "")}</span>
            </span>
          ))}
        </div>
      </Block>

      <Block title="Buttons and links">
        <div className="flex flex-wrap gap-3">
          <Button>Join the waitlist</Button>
          <Button className="bg-indigo">Hover</Button>
          <Button disabled>Disabled</Button>
        </div>
        <div className="flex flex-wrap gap-3">
          <Button variant="secondary">See how it works</Button>
          <Button variant="secondary" className="bg-bg-subtle">
            Hover
          </Button>
          <ButtonLink href="#top" variant="secondary">
            Link as button
          </ButtonLink>
        </div>
        <p>
          Body copy with a <TextLink href="#top">text link</TextLink> inside it.
        </p>
      </Block>

      <Block title="Form fields">
        <FormField label="Your name">{(p) => <Input {...p} placeholder="Ayesha Khan" />}</FormField>
        <FormField label="Email" error="Please enter a valid email address.">
          {(p) => <Input {...p} defaultValue="ayesha@" />}
        </FormField>
        <FormField label="Disabled">{(p) => <Input {...p} disabled defaultValue="Not editable" />}</FormField>
        <FormField label="Where you live">
          {(p) => (
            <Select {...p} defaultValue="">
              <option value="" disabled>
                Choose one
              </option>
              <option>Pakistan</option>
              <option>UK</option>
            </Select>
          )}
        </FormField>
      </Block>

      <Block title="Card, badge, status">
        <Card className="flex flex-col gap-3">
          <div className="flex items-center justify-between gap-3">
            <span className="font-semibold">Card</span>
            <Badge>Badge</Badge>
          </div>
          <Status status="ok" label="Replied" time="09:12" />
          <Status status="warn" label="Reminder sent" time="11:00" />
          <Status status="alert" label="Family alerted" time="13:00" />
          <Status status="pending" label="Check-in sent" time="09:00" />
        </Card>
      </Block>

      <StatusBlock heading="Today" status="ok" label="Replied" time="09:12" />
      <WeekGridTable
        cells={["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"].map((day, index) => ({
          key: day,
          day,
          time: index === 3 ? null : "09:12",
          status: index === 3 ? "alert" : "ok",
          label: index === 3 ? "No reply" : "Replied",
          today: index === 6,
        }))}
      />
      <AjrakBand />
      <AjrakBand variant="indigo" height="small" />

      <Block title="Segmented control and menus">
        <SegmentedDemo />
        <div className="flex gap-2">
          <LanguageMenu label="Language" />
          <ThemeMenu label="Appearance" optionLabels={{ system: "System", light: "Light", dark: "Dark" }} />
        </div>
      </Block>

      <Block title="Accordion">
        <Accordion
          defaultOpen={["a"]}
          items={[
            { id: "a", question: "Which languages?", answer: "English and Urdu at launch." },
            { id: "b", question: "Can I cancel?", answer: "Anytime, from your account." },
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

  return (
    <main id="top">
      <Container className="py-12">
        <h1 className="text-3xl md:text-4xl">UI review</h1>
        <p className="mt-3 max-w-text text-text-muted">
          Every token and component, in light and dark. Hidden in production.
        </p>
      </Container>
      <div className="grid border-y border-border lg:grid-cols-2">
        <Panel theme="light" />
        <Panel theme="dark" />
      </div>
    </main>
  );
}

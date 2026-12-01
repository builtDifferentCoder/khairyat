import type { Metadata } from "next";
import { notFound } from "next/navigation";
import type { ReactNode } from "react";
import { Accordion } from "@/components/ui/Accordion";
import { Badge } from "@/components/ui/Badge";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Container } from "@/components/ui/Container";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { StatusDot } from "@/components/ui/StatusDot";
import { tokens } from "@/styles/tokens";
import { SegmentedDemo } from "./SegmentedDemo";

export const metadata: Metadata = {
  title: "UI review — Khairiyat",
  robots: { index: false, follow: false },
};

/** Static class names so Tailwind generates them. Keep in sync with design/tokens.json. */
const SWATCHES: Array<{ name: string; bg: string; value: string }> = [
  { name: "paper.0", bg: "bg-paper-0", value: tokens.color.paper["0"] },
  { name: "paper.50", bg: "bg-paper-50", value: tokens.color.paper["50"] },
  { name: "paper.100", bg: "bg-paper-100", value: tokens.color.paper["100"] },
  { name: "ink.500", bg: "bg-ink-500", value: tokens.color.ink["500"] },
  { name: "ink.700", bg: "bg-ink-700", value: tokens.color.ink["700"] },
  { name: "ink.900", bg: "bg-ink-900", value: tokens.color.ink["900"] },
  { name: "line.200", bg: "bg-line-200", value: tokens.color.line["200"] },
  { name: "line.300", bg: "bg-line-300", value: tokens.color.line["300"] },
  { name: "green.50", bg: "bg-green-50", value: tokens.color.green["50"] },
  { name: "green.700", bg: "bg-green-700", value: tokens.color.green["700"] },
  { name: "green.800", bg: "bg-green-800", value: tokens.color.green["800"] },
  { name: "marigold.100", bg: "bg-marigold-100", value: tokens.color.marigold["100"] },
  { name: "marigold.500", bg: "bg-marigold-500", value: tokens.color.marigold["500"] },
  { name: "status.ok", bg: "bg-status-ok", value: tokens.color.status.ok },
  { name: "status.warn", bg: "bg-status-warn", value: tokens.color.status.warn },
  { name: "status.alert", bg: "bg-status-alert", value: tokens.color.status.alert },
];

const TYPE_SCALE = [
  { name: "5xl", cls: "text-5xl font-display", value: tokens.font.size["5xl"] },
  { name: "4xl", cls: "text-4xl font-display", value: tokens.font.size["4xl"] },
  { name: "3xl", cls: "text-3xl font-display", value: tokens.font.size["3xl"] },
  { name: "2xl", cls: "text-2xl font-display", value: tokens.font.size["2xl"] },
  { name: "xl", cls: "text-xl", value: tokens.font.size.xl },
  { name: "lg", cls: "text-lg", value: tokens.font.size.lg },
  { name: "md", cls: "text-md", value: tokens.font.size.md },
  { name: "sm", cls: "text-sm", value: tokens.font.size.sm },
  { name: "xs", cls: "text-xs", value: tokens.font.size.xs },
];

const SPACING = [
  { name: "1", cls: "w-1", value: tokens.space["1"] },
  { name: "2", cls: "w-2", value: tokens.space["2"] },
  { name: "3", cls: "w-3", value: tokens.space["3"] },
  { name: "4", cls: "w-4", value: tokens.space["4"] },
  { name: "6", cls: "w-6", value: tokens.space["6"] },
  { name: "8", cls: "w-8", value: tokens.space["8"] },
  { name: "12", cls: "w-12", value: tokens.space["12"] },
  { name: "16", cls: "w-16", value: tokens.space["16"] },
  { name: "24", cls: "w-24", value: tokens.space["24"] },
];

const RADII = [
  { name: "sm", cls: "rounded-sm", value: tokens.radius.sm },
  { name: "md", cls: "rounded-md", value: tokens.radius.md },
  { name: "lg", cls: "rounded-lg", value: tokens.radius.lg },
  { name: "pill", cls: "rounded-pill", value: tokens.radius.pill },
];

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="flex flex-col gap-6 border-b border-line-200 py-12">
      <h2 className="text-2xl md:text-3xl">{title}</h2>
      {children}
    </section>
  );
}

function Caption({ children }: { children: ReactNode }) {
  return <p className="text-sm text-ink-700">{children}</p>;
}

export default function DevUiPage() {
  if (process.env.VERCEL_ENV === "production") notFound();

  return (
    <main>
      <Container className="py-12">
        <h1 className="text-3xl md:text-5xl">UI review</h1>
        <p className="mt-4 max-w-text">
          Every token and component in every state. This page is the visual reference and is hidden in production.
        </p>

        <Section title="Colours">
          <ul className="grid grid-cols-2 gap-4 md:grid-cols-4">
            {SWATCHES.map((s) => (
              <li key={s.name} className="flex flex-col gap-2">
                <span aria-hidden="true" className={`h-16 rounded-md border-thin border-line-200 ${s.bg}`} />
                <span className="text-sm font-medium text-ink-900">{s.name}</span>
                <span className="text-sm text-ink-700">{s.value}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Type scale">
          <ul className="flex flex-col gap-4">
            {TYPE_SCALE.map((t) => (
              <li key={t.name} className="flex flex-col gap-1">
                <Caption>
                  {t.name} · {t.value}
                </Caption>
                <span className={`text-ink-900 ${t.cls}`}>Know they&apos;re okay</span>
              </li>
            ))}
          </ul>
          <Caption>Urdu · Noto Nastaliq Urdu · line-height {tokens.font.lineHeight.urdu}</Caption>
          <p lang="ur" dir="rtl" className="text-xl text-ink-900">
            خیریت سے ہیں؟ — بس ایک پیغام، ہر صبح۔
          </p>
        </Section>

        <Section title="Spacing">
          <ul className="flex flex-col gap-2">
            {SPACING.map((s) => (
              <li key={s.name} className="flex items-center gap-4">
                <span className="w-12 text-sm text-ink-700">{s.name}</span>
                <span aria-hidden="true" className={`h-4 rounded-sm bg-green-700 ${s.cls}`} />
                <span className="text-sm text-ink-700">{s.value}</span>
              </li>
            ))}
          </ul>
        </Section>

        <Section title="Radius and shadow">
          <ul className="flex flex-wrap gap-6">
            {RADII.map((r) => (
              <li key={r.name} className="flex flex-col items-center gap-2">
                <span aria-hidden="true" className={`size-16 border-thin border-line-300 bg-paper-0 ${r.cls}`} />
                <Caption>
                  {r.name} · {r.value}
                </Caption>
              </li>
            ))}
            <li className="flex flex-col items-center gap-2">
              <span aria-hidden="true" className="size-16 rounded-md bg-paper-0 shadow-card" />
              <Caption>shadow.card</Caption>
            </li>
          </ul>
        </Section>

        <Section title="Buttons">
          <div className="flex flex-wrap items-center gap-4">
            <Button>Join the waitlist</Button>
            <Button className="bg-green-800">Hover</Button>
            <Button disabled>Disabled</Button>
            <ButtonLink href="#buttons">Link as button</ButtonLink>
          </div>
          <div className="flex flex-wrap items-center gap-4">
            <Button variant="secondary">Secondary</Button>
            <Button variant="secondary" className="bg-green-50">
              Hover
            </Button>
            <Button variant="secondary" disabled>
              Disabled
            </Button>
          </div>
          <Caption>Focus: press Tab to see the 2px green focus ring on any control.</Caption>
        </Section>

        <Section title="Form fields">
          <div className="grid max-w-text gap-6">
            <FormField label="Your name">{(p) => <Input {...p} placeholder="Ayesha Khan" />}</FormField>
            <FormField label="Your email" hint="We only use this to tell you when we open.">
              {(p) => <Input type="email" {...p} defaultValue="ayesha@example.com" />}
            </FormField>
            <FormField label="Your WhatsApp number" error="Please enter a WhatsApp number with your country code.">
              {(p) => <Input type="tel" {...p} defaultValue="0300" />}
            </FormField>
            <FormField label="Disabled field">{(p) => <Input {...p} disabled defaultValue="Not editable" />}</FormField>
            <FormField label="Where do you live?">
              {(p) => (
                <Select {...p} defaultValue="">
                  <option value="" disabled>
                    Choose a country
                  </option>
                  <option>Pakistan</option>
                  <option>UAE</option>
                  <option>UK</option>
                </Select>
              )}
            </FormField>
          </div>
        </Section>

        <Section title="Cards and badges">
          <div className="grid gap-6 md:grid-cols-2">
            <Card>
              <h3 className="text-2xl">Card</h3>
              <p className="mt-2">Paper-0 with a line-200 border.</p>
            </Card>
            <Card elevated>
              <div className="flex items-center justify-between gap-4">
                <h3 className="text-2xl">Elevated card</h3>
                <Badge>Best for siblings</Badge>
              </div>
              <p className="mt-2">With the one shadow token.</p>
            </Card>
          </div>
        </Section>

        <Section title="Segmented control">
          <SegmentedDemo />
        </Section>

        <Section title="Status dots">
          <div className="flex flex-wrap gap-6">
            <StatusDot status="ok" label="Replied 9:04" />
            <StatusDot status="warn" label="Reminder sent" />
            <StatusDot status="alert" label="Family alerted" />
          </div>
        </Section>

        <Section title="Accordion">
          <Accordion
            defaultOpen={["languages"]}
            items={[
              { id: "languages", question: "What languages?", answer: "Urdu and English at launch. Hindi and Punjabi soon." },
              {
                id: "cancel",
                question: "Can I cancel?",
                answer: "Anytime, from your account. Your parent stops getting messages the same day.",
              },
            ]}
          />
        </Section>
      </Container>
    </main>
  );
}

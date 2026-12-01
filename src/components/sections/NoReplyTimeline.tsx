import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";
import { Section } from "./Section";

/** Each step's dot, and the colour of the line segment leading to the next step. */
const STEPS = [
  { time: "09:00", key: "sent", dot: "border-2 border-primary bg-bg", segment: "border-border-strong" },
  { time: "11:00", key: "reminder", dot: "bg-warn", segment: "border-warn" },
  { time: "13:00", key: "alert", dot: "bg-alert", segment: "border-alert" },
  { time: "14:00", key: "backup", dot: "bg-alert", segment: "" },
] as const;

/** 03 — escalation timeline: mono times on the start side, plain-English events, a line that turns warn then alert. */
export function NoReplyTimeline() {
  const t = useTranslations("noReply");
  return (
    <Section id="no-reply" number="03" label={t("label")} title={t("title")}>
      <ol className="flex max-w-text flex-col">
        {STEPS.map((step, i) => (
          <li key={step.time} className="relative flex gap-4">
            <span className="w-12 shrink-0 font-mono text-md text-text tabular">{step.time}</span>
            <span className="relative flex w-3 shrink-0 justify-center pt-2">
              <span aria-hidden="true" className={cn("relative z-1 size-3 rounded-full", step.dot)} />
              {i < STEPS.length - 1 && (
                <span aria-hidden="true" className={cn("absolute top-5 -bottom-2 border-s-2", step.segment)} />
              )}
            </span>
            <p className={i === STEPS.length - 1 ? "pb-0" : "pb-8"}>{t(`steps.${step.key}`)}</p>
          </li>
        ))}
      </ol>
      <p className="mt-10 max-w-text border-s-2 border-accent ps-4 text-text">{t("note")}</p>
      <p className="mt-4 text-sm text-text-muted">{t("small")}</p>
    </Section>
  );
}

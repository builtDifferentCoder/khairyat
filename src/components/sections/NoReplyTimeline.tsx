import { useTranslations } from "next-intl";
import { cn } from "@/lib/cn";
import { Section } from "./Section";

const STEPS = [
  { time: "09:00", key: "sent", className: "bg-ink text-text-on-color" },
  { time: "11:00", key: "reminder", className: "bg-indigo text-text-on-color" },
  { time: "13:00", key: "alert", className: "bg-alert text-text-on-color" },
  { time: "14:00", key: "backup", className: "bg-light-panel text-text-on-warning" },
] as const;

export function NoReplyTimeline() {
  const t = useTranslations("noReply");
  return (
    <Section id="no-reply" title={t("title")}>
      <ol className="grid rule-block border-border-strong md:grid-cols-2 lg:grid-cols-4">
        {STEPS.map(({ time, key, className }) => (
          <li key={time} className={cn("flex flex-col gap-4 p-6", className)}>
            <span className={cn("font-mono text-3xl font-bold", key === "backup" && "text-brand")}>{time}</span>
            <p>{t(`steps.${key}`)}</p>
          </li>
        ))}
      </ol>
      <p className="mt-6"><strong>{t("note")}</strong>{" "}{t("small")}</p>
    </Section>
  );
}

import { useTranslations } from "next-intl";
import { WeekGridTable } from "@/components/ui/WeekGridTable";
import { Section } from "./Section";

const WEEK = [
  { day: "mon", time: "09:04" },
  { day: "tue", time: "09:12" },
  { day: "wed", time: "09:30" },
  { day: "thu", time: "09:07" },
  { day: "fri", time: "10:15" },
  { day: "sat", time: "09:02" },
  { day: "sun", time: "09:20" },
] as const;

export function WeekGrid() {
  const t = useTranslations("week");
  return (
    <Section id="week" title={t("title")} band>
      <WeekGridTable
        label={t("label")}
        cells={WEEK.map(({ day, time }) => ({ key: day, day: t(`days.${day}`), status: "ok", label: t("replied"), time }))}
        summary={t("summary")}
      />
      <p className="mt-4 text-sm text-text-muted">{t("caption")}</p>
    </Section>
  );
}

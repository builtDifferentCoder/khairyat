import { useTranslations } from "next-intl";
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

/** 02 — a bordered 7-day grid (radius none): mono day, status dot + word + mono time, and the 7/7 summary. */
export function WeekGrid() {
  const t = useTranslations("week");
  return (
    <Section id="week" number="02" label={t("label")} title={t("title")} band>
      <div className="flex flex-col border border-border bg-surface md:flex-row">
        <ul className="grid flex-1 grid-cols-1 md:grid-cols-7">
          {WEEK.map(({ day, time }) => (
            <li
              key={day}
              className="flex items-center justify-between gap-3 border-b border-border px-4 py-3 md:flex-col md:items-start md:border-e md:border-b-0 md:py-4"
            >
              <span className="w-10 font-mono text-sm text-text-muted">{t(`days.${day}`)}</span>
              <span className="flex flex-1 items-center gap-2 md:flex-col md:items-start">
                <span className="flex items-center gap-2 text-sm text-text">
                  <span aria-hidden="true" className="size-2 shrink-0 rounded-full bg-ok" />
                  {t("replied")}
                </span>
                <span className="font-mono text-sm text-text tabular">{time}</span>
              </span>
            </li>
          ))}
        </ul>
        <p className="flex items-center px-4 py-4 font-mono text-lg font-medium text-text md:px-6">{t("summary")}</p>
      </div>
      <p className="mt-4 text-sm text-text-muted">{t("caption")}</p>
    </Section>
  );
}

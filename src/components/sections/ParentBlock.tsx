import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { Status } from "@/components/ui/Status";
import { TextLink } from "@/components/ui/TextLink";
import { WeekGridTable } from "@/components/ui/WeekGridTable";
import { buildWeek, localDateTime, todayStatus } from "@/lib/dashboard/status";
import type { AlertRow, Checkin, ParentWithContacts } from "@/lib/dashboard/types";

type ParentBlockProps = {
  parent: ParentWithContacts;
  checkins: ReadonlyArray<Checkin>;
  alerts: ReadonlyArray<AlertRow>;
  now: Date;
};

const mono = (chunks: ReactNode) => <span className="font-mono tabular">{chunks}</span>;

/** One parent on the dashboard: today, recent alerts, and the last 7 days (DESIGN.md Dashboard home). */
export function ParentBlock({ parent, checkins, alerts, now }: ParentBlockProps) {
  const t = useTranslations("dashboard");
  const days = useTranslations("week.days");
  const languages = useTranslations("parentForm.languages");
  const today = todayStatus(checkins, now, parent.timezone, parent.checkin_time);
  const week = buildWeek(checkins, now, parent.timezone);
  const headingId = `parent-${parent.id}`;

  return (
    <section aria-labelledby={headingId} className="flex flex-col gap-8 border-t border-border pt-8 md:pt-12">
      <div className="flex flex-wrap items-start justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h2 id={headingId} className="text-2xl">
            {parent.name}
          </h2>
          <p className="text-sm text-text-muted">
            {t.rich("meta", {
              time: parent.checkin_time,
              timezone: parent.timezone,
              language: languages(parent.language),
              mono,
            })}
          </p>
          <p className="font-mono text-sm text-text-muted" dir="ltr">
            {parent.whatsapp_number}
          </p>
        </div>
        <TextLink href="/dashboard/settings" aria-label={t("editLabel", { name: parent.name })}>
          {t("edit")}
        </TextLink>
      </div>

      <div className="grid grid-cols-1 gap-8 md:grid-cols-12">
        <div className="flex flex-col gap-2 md:col-span-7">
          <h3 className="text-sm font-medium tracking-normal text-text-muted">{t("today")}</h3>
          <Status
            status={today.status}
            label={t(`status.${today.label}`)}
            time={today.time ?? undefined}
          />
        </div>
        <div className="flex flex-col gap-3 md:col-span-5">
          <h3 className="text-lg tracking-normal">{t("alerts.title")}</h3>
          {alerts.length === 0 ? (
            <p className="text-sm text-text-muted">{t("alerts.empty")}</p>
          ) : (
            <ul className="divide-y divide-border border-y border-border">
              {alerts.map((a) => (
                <li key={a.id} className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 text-sm">
                  <span className="flex flex-col">
                    {a.sent_at && (
                      <span className="font-mono text-text-muted tabular">{localDateTime(a.sent_at, parent.timezone)}</span>
                    )}
                    <span className="text-text">
                      {a.contact_name ?? "—"}
                      <span className="text-text-muted">{` · ${t(`alerts.${a.channel}`)}`}</span>
                    </span>
                  </span>
                  <Status
                    status={a.acknowledged_at ? "ok" : "warn"}
                    label={a.acknowledged_at ? t("alerts.checked") : t("alerts.pending")}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>

      <div className="flex flex-col gap-3">
        <h3 className="text-lg tracking-normal">{t("week.title")}</h3>
        <WeekGridTable
          label={t("week.title")}
          cells={week.days.map((d) => ({
            key: d.date,
            day: days(d.weekday),
            status: d.status,
            label: t(`weekStatus.${d.label}`),
            time: d.time,
          }))}
          summary={week.total === 0 ? t("week.empty") : t("week.summary", { replied: week.replied, total: week.total })}
        />
      </div>
    </section>
  );
}

import { useTranslations } from "next-intl";
import type { ReactNode } from "react";
import { ButtonLink } from "@/components/ui/Button";
import { Status } from "@/components/ui/Status";
import { StatusBlock } from "@/components/ui/StatusBlock";
import { WeekGridTable } from "@/components/ui/WeekGridTable";
import { buildWeek, localDateTime, localTime, todayStatus } from "@/lib/dashboard/status";
import type { AlertRow, Checkin, ParentWithContacts } from "@/lib/dashboard/types";

type ParentBlockProps = {
  parent: ParentWithContacts;
  checkins: ReadonlyArray<Checkin>;
  alerts: ReadonlyArray<AlertRow>;
  now: Date;
};

const mono = (chunks: ReactNode) => <span className="font-mono font-bold">{chunks}</span>;

export function ParentBlock({ parent, checkins, alerts, now }: ParentBlockProps) {
  const t = useTranslations("dashboard");
  const days = useTranslations("week.days");
  const languages = useTranslations("parentForm.languages");
  const today = todayStatus(checkins, now, parent.timezone, parent.checkin_time);
  const week = buildWeek(checkins, now, parent.timezone);
  const checkin = checkins.find((item) => localDateTime(item.scheduled_at, parent.timezone).startsWith(today.date));
  const alertTime = checkin
    ? localTime(new Date(Date.parse(checkin.scheduled_at) + parent.alert_after_min * 60_000), parent.timezone)
    : null;
  const summary = week.total === 0 ? t("week.empty") : t("week.summary", { replied: week.replied, total: week.total });
  const headingId = `parent-${parent.id}`;

  return (
    <section aria-labelledby={headingId} className="min-w-0 rule-block border-border-strong bg-surface">
      <div className="flex flex-wrap items-center justify-between gap-4 border-b-2 border-border-strong px-7 py-6">
        <div>
          <h2 id={headingId} className="text-3xl">{parent.name}</h2>
          <p className="mt-1 text-sm">
            {t.rich("meta", { time: parent.checkin_time, timezone: parent.timezone, language: languages(parent.language), mono })}
          </p>
          <p className="font-mono text-sm" dir="ltr">{parent.whatsapp_number}</p>
        </div>
        <ButtonLink variant="secondary" href="/dashboard/settings" aria-label={t("editLabel", { name: parent.name })}>{t("edit")}</ButtonLink>
      </div>
      <div className="grid lg:grid-cols-4">
        <StatusBlock heading={t("today")} status={today.status} label={t(`status.${today.label}`)} time={today.time}>
          {today.label === "reminded" && alertTime && <p>{t.rich("missedHint", { time: alertTime, mono })}</p>}
        </StatusBlock>
        <div className="flex min-w-0 flex-col gap-4 px-7 py-6 lg:col-span-3">
          <div className="flex flex-wrap justify-between gap-2 font-bold">
            <p>{t("week.title")}</p>
            <p className="font-mono">{summary}</p>
          </div>
          <WeekGridTable
            label={t("week.title")}
            cells={week.days.map((d) => ({
              key: d.date,
              day: d.date === today.date ? t("today") : days(d.weekday),
              today: d.date === today.date,
              status: d.status,
              label: t(`weekStatus.${d.label}`),
              time: d.label === "missed" ? null : d.time,
            }))}
          />
          <p className="mt-2 font-bold">{t("alerts.title")}</p>
          {alerts.length === 0 ? <p className="text-sm">{t("alerts.empty")}</p> : (
            <ul className="divide-y divide-border border-y border-border">
              {alerts.map((alert) => (
                <li key={alert.id} className="flex flex-wrap items-center justify-between gap-2 py-2 text-sm">
                  {alert.sent_at && <span className="font-mono">{localDateTime(alert.sent_at, parent.timezone)}</span>}
                  <span>{alert.contact_name ?? "—"}</span>
                  <span>{t(`alerts.${alert.channel}`)}</span>
                  <Status
                    status={alert.acknowledged_at ? "ok" : "pending"}
                    time={alert.acknowledged_at ? localTime(alert.acknowledged_at, parent.timezone) : undefined}
                    label={t(alert.acknowledged_at ? "alerts.checked" : "alerts.pending")}
                  />
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </section>
  );
}

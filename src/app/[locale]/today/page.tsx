import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { AppSkeleton } from "@/components/checkin/AppSkeleton";
import { Check } from "lucide-react";
import { AppFrame } from "@/components/checkin/AppFrame";
import { CheckInButton } from "@/components/checkin/CheckInButton";
import { DonateCard } from "@/components/checkin/DonateCard";
import { PushWarning } from "@/components/checkin/PushWarning";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import { Card } from "@/components/ui/Card";
import { TextLink } from "@/components/ui/TextLink";
import { dayShift, displayTime, scheduleForDay, streak } from "@/lib/checkin/schedule";
import { requireProfile } from "@/lib/checkin/session";
import type { Checkin } from "@/lib/checkin/types";

async function Week({ day, history }: { day: string; history: Checkin[] }) {
  const t = await getTranslations("checkin.today");
  const weekday = new Date(`${day}T12:00:00Z`).getUTCDay();
  const start = dayShift(day, -((weekday + 6) % 7));
  const byDate = new Map(history.map((row) => [row.local_date, row]));
  return (
    <section className="flex flex-col gap-2">
      <h2 className="font-sans text-md font-bold">{t("week")}</h2>
      <ul className="grid grid-cols-7 gap-1">
        {Array.from({ length: 7 }, (_, index) => {
          const date = dayShift(start, index);
          const row = byDate.get(date);
          const dayName = new Intl.DateTimeFormat("en", { weekday: "long", timeZone: "UTC" }).format(new Date(`${date}T12:00:00Z`));
          const done = row?.status === "checked_in";
          const status = done ? t("completed") : row?.status === "pending" ? t("waiting") : t("absent");
          return (
            <li key={date} aria-label={t("day", { day: dayName, status })} className="flex min-w-0 flex-col items-center gap-1 text-xs text-text-subtle">
              <span aria-hidden="true">{dayName[0]}</span>
              <span aria-hidden="true" className={`grid h-10 w-full place-items-center rounded-tile ${done ? "bg-ok text-on-bright" : "bg-surface-soft"} ${date === day ? "rule-control border-text" : ""}`}>
                {done && <Check className="size-4" />}
              </span>
            </li>
          );
        })}
      </ul>
    </section>
  );
}

async function Content() {
  const [app, t] = await Promise.all([requireProfile(), getTranslations("checkin")]);
  const [today, history, people, push] = await Promise.all([
    app.store.today(), app.store.history(365), app.store.people(), app.store.hasPush(),
  ]);
  const rows = [today, ...history.filter(({ id }) => id !== today.id)];
  const count = streak(rows, today.local_date);
  const names = new Intl.ListFormat("en").format(people.filter(({ status }) => status === "accepted").map(({ name }) => name));
  const done = Boolean(today.checked_in_at);
  const paused = today.status === "paused";
  const deliveries = today.status === "missed" ? await app.store.alertedPeople(today.id) : [];
  const deliveredIds = new Set(deliveries.map(({ person_id }) => person_id));
  const alerted = new Intl.ListFormat("en").format(people.filter(({ id }) => deliveredIds.has(id)).map(({ name }) => name));
  const at = displayTime(today.alert_at, app.profile.timezone);
  const tomorrow = scheduleForDay(dayShift(today.local_date, 1), app.profile);
  const zone = app.profile.timezone.split("/").at(-1)?.replaceAll("_", " ") ?? app.profile.timezone;
  return (
    <AppFrame active="today" warm={!done}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <Logo className="text-xl" />
        {count > 0 && <Badge tone={done ? "success" : "neutral"}>{t("today.streak", { count })}</Badge>}
      </div>
      <PushWarning registered={push} />
      {done && today.checked_in_at ? (
        <>
          <div className="mt-4 grid size-24 place-items-center rounded-card bg-ok text-on-bright"><Check aria-hidden="true" className="size-12" /></div>
          <h1 className="text-app-welcome">{t("today.done")}</h1>
          <p className="text-lg text-text-muted">{t.rich("today.checked", {
            checked: displayTime(today.checked_in_at, app.profile.timezone),
            tomorrow: displayTime(tomorrow.ask_at, app.profile.timezone),
            bold: (text) => <strong className="tabular">{text}</strong>,
          })}</p>
          <Week day={today.local_date} history={rows} />
          <div className="mt-auto"><DonateCard /></div>
        </>
      ) : paused ? (
        <>
          <h1 className="text-app-heading">{t("today.paused")}</h1>
          <ButtonLink variant="secondary" href="/settings">{t("today.resume")}</ButtonLink>
        </>
      ) : (
        <>
          <div>
            <p className="text-lg text-text-muted">{t("today.greeting", { name: app.profile.display_name })}</p>
            <h1 className="text-app-title tracking-heading">{t("today.heading")}</h1>
          </div>
          <CheckInButton id={today.id} />
          <Card className="flex flex-col gap-2 rounded-notification p-4">
            <div className="flex flex-wrap items-baseline justify-between gap-2">
              <span>{t("today.deadline")}</span>
              <strong className="font-display text-xl font-heavy tabular">{at}</strong>
            </div>
            <p className="text-xs text-text-subtle">{zone}</p>
            {today.status === "missed" ? (
              <p className="text-alert-text">{alerted && deliveries[0]
                ? t("today.missed", { names: alerted, time: displayTime(deliveries[0].sent_at, app.profile.timezone) })
                : t("today.missedNoPeople")}</p>
            ) : names ? <p className="text-sm text-text-muted">{t("today.notify", { names })}</p>
              : <TextLink href="/people/add">{t("today.noPeople")}</TextLink>}
          </Card>
        </>
      )}
    </AppFrame>
  );
}

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<AppSkeleton />}><Content /></Suspense>;
}

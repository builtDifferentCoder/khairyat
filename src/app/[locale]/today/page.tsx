import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { AppSkeleton } from "@/components/checkin/AppSkeleton";
import { Check } from "lucide-react";
import { AppFrame } from "@/components/checkin/AppFrame";
import { CheckInButton } from "@/components/checkin/CheckInButton";
import { DonateCard } from "@/components/checkin/DonateCard";
import { LookingOutEmpty } from "@/components/checkin/LookingOutEmpty";
import { PushWarning } from "@/components/checkin/PushWarning";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Logo } from "@/components/ui/Logo";
import { Card } from "@/components/ui/Card";
import { TextLink } from "@/components/ui/TextLink";
import { dayShift, displayTime, scheduleForDay, streak } from "@/lib/checkin/schedule";
import { requireProfile } from "@/lib/checkin/session";
import type { Checkin, Person } from "@/lib/checkin/types";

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

async function DashboardPeople({ people }: { people: Person[] }) {
  const t = await getTranslations();
  const listed = people.filter(({ status }) => status === "accepted" || status === "invited");
  return (
    <section className="hidden min-w-0 flex-col gap-3 rounded-card bg-surface p-6 md:flex lg:col-span-5">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-2xl">{t("tabs.people")}</h2>
        <p className="text-sm text-text-muted">{t("checkin.people.dashboardCount", { count: listed.length, max: 5 })}</p>
      </div>
      <p className="text-text-muted">{t("checkin.people.dashboardIntro")}</p>
      {listed.length ? (
        <ul className="flex flex-col gap-2">
          {listed.map((person) => (
            <li key={person.id} className="flex items-center gap-2 rounded-control bg-bg-warm px-3 py-2">
              <span className="flex min-w-0 flex-1 items-center gap-2 font-bold">
                <span aria-hidden="true" className="grid size-8 shrink-0 place-items-center rounded-tile bg-sun text-on-bright">
                  {Array.from(person.name)[0]?.toUpperCase()}
                </span>
                <span className="min-w-0">{person.name}</span>
              </span>
              <Badge className="shrink-0" tone={person.status === "accepted" ? "success" : "warning"}>{t(`checkin.people.${person.status}`)}</Badge>
            </li>
          ))}
        </ul>
      ) : <p className="text-sm text-text-muted">{t("checkin.people.empty")}</p>}
      <ButtonLink variant="secondary" href={listed.length < 5 ? "/people/add" : "/people"} className="mt-auto">
        {t(listed.length < 5 ? "checkin.people.add" : "tabs.people")}
      </ButtonLink>
    </section>
  );
}

async function Content() {
  const [app, t, tabs] = await Promise.all([requireProfile(), getTranslations("checkin"), getTranslations("tabs")]);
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
      <div className="flex flex-wrap items-center justify-between gap-2 md:hidden">
        <Logo className="text-xl" />
        {count > 0 && <Badge tone={done ? "success" : "neutral"}>{t("today.streak", { count })}</Badge>}
      </div>
      <PushWarning registered={push} />
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          {!paused && <p className={`text-lg text-text-muted ${done ? "hidden md:block" : ""}`}>{t("today.greeting", { name: app.profile.display_name })}</p>}
          <h1 className="text-app-title tracking-heading">{t(done ? "today.done" : paused ? "today.paused" : "today.heading")}</h1>
        </div>
        <p className="hidden rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold md:block">
          {t("today.localTime", { time: displayTime(app.now.toISOString(), app.profile.timezone), zone })}
        </p>
      </header>
      <div className="grid gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-12">
        <section className={`flex min-w-0 flex-col gap-5 md:justify-center md:rounded-card md:bg-surface md:p-5 lg:col-span-7 lg:p-6 ${paused ? "md:self-start" : ""}`}>
          {done && today.checked_in_at ? (
            <div className="flex flex-col gap-5 xl:flex-row xl:items-center">
              <div role="presentation" className="grid size-24 shrink-0 place-items-center self-start rounded-card bg-ok md:size-dashboard-sun md:self-center md:rounded-full md:bg-sun">
                <span className="grid place-items-center rounded-full bg-ok text-on-bright md:size-dashboard-yep">
                  <Check aria-hidden="true" className="size-12 md:size-20" />
                </span>
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                {count > 0 && <div className="hidden md:block"><Badge tone="success">{t("today.streak", { count })}</Badge></div>}
                <p className="text-lg text-text-muted">{t.rich("today.checked", {
                  checked: displayTime(today.checked_in_at, app.profile.timezone),
                  tomorrow: displayTime(tomorrow.ask_at, app.profile.timezone),
                  bold: (text) => <strong className="tabular">{text}</strong>,
                })}</p>
                <Week day={today.local_date} history={rows} />
              </div>
            </div>
          ) : paused ? (
            <ButtonLink variant="secondary" href="/settings">{t("today.resume")}</ButtonLink>
          ) : (
            <div className="flex min-w-0 flex-col gap-5 xl:flex-row xl:items-center">
              <CheckInButton id={today.id} />
              <Card className="flex min-w-0 flex-1 flex-col gap-2 rounded-notification p-4">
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
            </div>
          )}
        </section>
        <DashboardPeople people={people} />
        <section className="hidden flex-col gap-4 rounded-card bg-surface p-6 md:col-span-2 md:flex lg:col-span-12">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-2xl">{tabs("lookingOut")}</h2>
            <p className="text-sm text-text-muted">{t("lookingOut.intro")}</p>
          </div>
          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <div className="md:col-span-2 lg:col-span-3"><LookingOutEmpty /></div>
          </div>
        </section>
      </div>
      {done && <div className="mt-auto lg:hidden"><DonateCard /></div>}
    </AppFrame>
  );
}

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<AppSkeleton />}><Content /></Suspense>;
}

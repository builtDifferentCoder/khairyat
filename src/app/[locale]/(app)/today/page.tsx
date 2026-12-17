import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { Suspense, type ReactNode } from "react";
import { RouteSkeleton } from "@/components/checkin/RouteSkeleton";
import { ChevronRight, Ghost, Check } from "lucide-react";
import { Link } from "@/i18n/navigation";
import { clubFixture } from "@/lib/club/fixture";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { StreakChip } from "@/components/checkin/StreakChip";
import { CheckInButton } from "@/components/checkin/CheckInButton";
import { DonateCard } from "@/components/checkin/DonateCard";
import { LookingOutList } from "@/components/checkin/LookingOutList";
import { PushWarning } from "@/components/checkin/PushWarning";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { PeopleReminder } from "@/components/checkin/PeopleReminder";
import { dayShift, displayTime, localDay, localGreeting, nextSchedule } from "@/lib/checkin/schedule";
import { cookies } from "next/headers";
import { ButtonLink as InviteLink } from "@/components/ui/Button";
import { requireApp } from "@/lib/checkin/session";
import { alertChannels } from "@/lib/checkin/alert-channels";
import { getWatchList } from "@/lib/checkin/store";
import type { CheckinDay, Person } from "@/lib/checkin/types";

async function Week({ day, history }: { day: string; history: CheckinDay[] }) {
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

async function ClubPrompt() {
  const app = await requireApp();
  const user = app.session.user.id;
  const eligible = app.test ? !clubFixture(user).joined && clubFixture(user).accepted >= 1
    : (await createSupabaseAdminClient()?.rpc("khairyat_club_can_join", { p_user: user }))?.data === true;
  if (!eligible) return null;
  const t = await getTranslations("club");
  return <Link href="/club" className="app-button flex min-h-control cursor-pointer items-center gap-3 rounded-card bg-plum p-4 text-on-plum hover:brightness-110 active:brightness-90 md:col-span-2 lg:col-span-12">
    <span className="grid size-control shrink-0 place-items-center rounded-full bg-sun text-on-bright"><Ghost aria-hidden /></span>
    <span className="min-w-0 flex-1">
      <strong className="block text-balance font-display text-lg font-heavy">{t("readyToJoin")}</strong>
      <span className="block text-sm text-on-plum-muted">{t("joinHint")}</span>
    </span>
    <ChevronRight className="size-5 shrink-0" aria-hidden />
  </Link>;
}

async function Content() {
  const [app, t, tabs] = await Promise.all([requireApp(), getTranslations("checkin"), getTranslations("tabs")]);
  const membership = app.store.profile();
  const [profile, today, history, people, push, watched, channels] = await Promise.all([
    membership, membership.then((result) => result && !result.setup_pending ? app.store.today() : null),
    app.store.history(7), app.store.people(), app.store.hasPush(), getWatchList(), alertChannels(),
  ]);
  if (!profile || profile.setup_pending) redirect("/setup/time");
  const pendingInvite = (await cookies()).get("khairyat-personal")?.value;
  const inviteText = await getTranslations("invites");
  const { timezone } = profile;
  const day = today?.local_date ?? localDay(app.now, timezone);
  const rows = today ? [today, ...history.filter(({ id }) => id !== today.id)] : history;
  const count = profile.current_streak ?? 0;
  const names = new Intl.ListFormat("en").format(people.filter(({ status }) => status === "accepted").map(({ name }) => name));
  const done = Boolean(today?.checked_in_at);
  const afterDeadline = Boolean(today?.checked_in_at && Date.parse(today.alert_at) <= app.now.getTime());
  const paused = today?.status === "paused";
  const deliveries = today?.status === "missed" ? await app.store.alertedPeople(today.id) : [];
  const deliveredIds = new Set(deliveries.map(({ person_id }) => person_id));
  const alerted = new Intl.ListFormat("en").format(people.filter(({ id }) => deliveredIds.has(id)).map(({ name }) => name));
  const next = nextSchedule(day, profile);
  const tomorrow = next.local_date === dayShift(day, 1);
  const when = tomorrow ? t("today.tomorrow") : t("today.onDate", {
    date: new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "short", timeZone: timezone })
      .format(new Date(next.ask_at)),
  });
  const zone = timezone.split("/").at(-1)?.replaceAll("_", " ") ?? timezone;
  const bold = (text: ReactNode) => <strong className="tabular">{text}</strong>;
  return (
    <>
      <span data-warm-screen={!done || undefined} hidden />
      {watched.some(entry => channels.get(entry.person_id) === "off") &&
        <InviteLink href="/inbox" variant="secondary" className="bg-alert-soft text-sm text-alert-text">{inviteText("alertsOff")}</InviteLink>}
      {pendingInvite && /^(?:[a-f0-9-]{36}|[2-9A-HJ-NP-Za-km-z]{8}(?:~[0-9]{5}~[A-Za-z0-9_-]{22})?)$/.test(pendingInvite) && <InviteLink href={`/i/${pendingInvite}`}>{inviteText("continue")}</InviteLink>}
      <PushWarning test={app.test} registered={push} />
      <PeopleReminder userId={app.session.user.id} people={people} />
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          {!paused && <p className={`text-lg text-text-muted ${done && !afterDeadline ? "hidden md:block" : ""}`}>
            {t(`today.${localGreeting(app.now, timezone)}`, { name: profile.display_name })}
          </p>}
          <h1 data-clear-state={done || (!paused && !today) ? true : undefined} className={`text-app-title tracking-heading ${!today ? "text-balance" : ""}`}>
            {t(afterDeadline ? "today.doneForToday" : done ? "today.done" : paused ? "today.paused" : today ? "today.heading" : "today.firstHeading")}
          </h1>
        </div>
        <StreakChip days={count} event={done && !afterDeadline ? today?.id : undefined} />
        <p className="hidden rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold md:block">
          {t("today.localTime", { time: displayTime(app.now.toISOString(), timezone), zone })}
        </p>
      </header>
      <div className="grid gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-12">
        <section className={`flex min-w-0 flex-col gap-5 md:justify-center md:rounded-card md:bg-surface md:p-5 lg:col-span-7 lg:p-6 ${paused || !today ? "md:self-start" : ""}`}>
          {today?.checked_in_at ? (
            <div className="flex flex-col gap-5 xl:flex-row xl:items-center">
              <div role="presentation" className="grid size-24 shrink-0 place-items-center self-start rounded-card bg-ok md:size-dashboard-sun md:self-center md:rounded-full md:bg-sun">
                <span className="grid place-items-center rounded-full bg-ok text-on-bright md:size-dashboard-yep">
                  <Check aria-hidden="true" className="size-12 md:size-20" />
                </span>
              </div>
              <div className="flex min-w-0 flex-1 flex-col gap-3">
                {afterDeadline || !tomorrow ? (
                  <div className="flex flex-col gap-2">
                    <h2 className="text-2xl">{t("today.checkedAt", { time: displayTime(today.checked_in_at, timezone) })}</h2>
                    <p className="text-text-muted">
                      {t.rich("today.nextAsk", { when, time: displayTime(next.ask_at, timezone), zone, bold })}
                      {names && <> {t.rich("today.nextNotify", { deadline: displayTime(next.alert_at, timezone), names, bold })}</>}
                    </p>
                  </div>
                ) : (
                  <p className="text-lg text-text-muted">{t.rich("today.checked", {
                    checked: displayTime(today.checked_in_at, timezone),
                    tomorrow: displayTime(next.ask_at, timezone),
                    bold,
                  })}</p>
                )}
                <Week day={day} history={rows} />
              </div>
            </div>
          ) : paused ? (
            <ButtonLink data-primary-action variant="secondary" href="/settings">{t("today.resume")}</ButtonLink>
          ) : today ? (
            <div className="flex min-w-0 flex-col gap-5 xl:flex-row xl:items-center">
              <CheckInButton id={today.id} />
              <Card className="flex min-w-0 flex-1 flex-col gap-2 rounded-notification p-4">
                <div className="flex flex-wrap items-baseline justify-between gap-2">
                  <span>{t("today.deadline")}</span>
                  <strong className="font-display text-xl font-heavy tabular">{displayTime(today.alert_at, timezone)}</strong>
                </div>
                <p className="text-xs text-text-subtle">{zone}</p>
                {today.status === "missed" ? (
                  <p className="text-alert-text">{alerted && deliveries[0]
                    ? t("today.missed", { names: alerted, time: displayTime(deliveries[0].sent_at, timezone) })
                    : t("today.missedNoPeople")}</p>
                ) : names ? <p className="text-sm text-text-muted">{t("today.notify", { names })}</p>
                  : null}
              </Card>
            </div>
          ) : (
            <Card className="flex flex-col gap-2 p-4 md:border-0 md:bg-transparent md:p-0">
              <p className="text-lg">{t.rich("today.firstAsk", { when, time: displayTime(next.ask_at, timezone), bold })}</p>
              <p className="text-sm text-text-muted">{t("today.timezone", { zone })}</p>
            </Card>
          )}
        </section>
        <DashboardPeople people={people} />
        {names && <Suspense><ClubPrompt /></Suspense>}
        <section className="hidden flex-col gap-4 rounded-card bg-surface p-6 md:col-span-2 md:flex lg:col-span-12">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h2 className="text-2xl">{tabs("lookingOut")}</h2>
            <p className="text-sm text-text-muted">{t("lookingOut.intro")}</p>
          </div>
          <LookingOutList entries={watched} timezone={timezone} dashboard />
        </section>
      </div>
      {done && <div className="mt-auto lg:hidden"><DonateCard /></div>}
    </>
  );
}

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<RouteSkeleton screen="today" />}><Content /></Suspense>;
}

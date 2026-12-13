import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { AppSkeleton } from "@/components/checkin/AppSkeleton";
import { AccountControls } from "@/components/checkin/AccountControls";
import { AppFrame } from "@/components/checkin/AppFrame";
import { DonateCard } from "@/components/checkin/DonateCard";
import { PushSetup } from "@/components/checkin/PushSetup";
import { SettingsSchedule } from "@/components/checkin/SettingsSchedule";
import { displayTime, localDay, scheduleForDay } from "@/lib/checkin/schedule";
import { requireProfile } from "@/lib/checkin/session";
import { subscriptionPublicKey } from "@/lib/notifications/vapid";

async function Content() {
  const [app, t] = await Promise.all([requireProfile(), getTranslations()]);
  const { timezone } = app.profile;
  const day = localDay(app.now, timezone);
  const schedule = scheduleForDay(day, app.profile);
  const city = timezone.split("/").at(-1)?.replaceAll("_", " ") || timezone;
  const shortZone = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, timeZoneName: "short" })
    .formatToParts(new Date(schedule.ask_at)).find(({ type }) => type === "timeZoneName")?.value;
  const zone = shortZone && shortZone !== city ? t("checkin.settings.zoneValue", { city, zone: shortZone }) : city;
  return (
    <AppFrame active="settings">
      <h1 className="text-app-heading">{t("tabs.settings")}</h1>
      <SettingsSchedule profile={app.profile} zone={zone}
        alertTime={displayTime(schedule.alert_at, timezone)} reminderTime={displayTime(schedule.remind_at, timezone)} />
      <AccountControls email={app.session.user.email} pausedUntil={app.profile.paused_until} today={day} phone={app.profile.shared_phone} />
      <section className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4">
        <h2>{t("checkin.push.settings")}</h2>
        <PushSetup settings publicKey={subscriptionPublicKey(app.test)} />
      </section>
      <DonateCard />
      <p className="mt-auto pt-3 text-sm text-text-subtle">{t("foundation.safety")}</p>
    </AppFrame>
  );
}

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<AppSkeleton />}><Content /></Suspense>;
}

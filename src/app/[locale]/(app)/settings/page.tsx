import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { RouteSkeleton } from "@/components/checkin/RouteSkeleton";
import { DownloadData } from "@/components/checkin/DownloadData";
import { RotateInvite } from "@/components/checkin/PersonalInvite";
import { AccountControls } from "@/components/checkin/AccountControls";
import { DonateCard } from "@/components/checkin/DonateCard";
import { PushSetup } from "@/components/checkin/PushSetup";
import { SettingsSchedule } from "@/components/checkin/SettingsSchedule";
import { displayTime, localDay, scheduleForDay } from "@/lib/checkin/schedule";
import { ownerAccount } from "@/lib/auth/owner";
import { requireProfile } from "@/lib/checkin/session";
import { subscriptionPublicKey } from "@/lib/notifications/vapid";

async function Content() {
  const [app, t, owner] = await Promise.all([requireProfile(), getTranslations(), ownerAccount()]);
  const { timezone } = app.profile;
  const day = localDay(app.now, timezone);
  const schedule = scheduleForDay(day, app.profile);
  const city = timezone.split("/").at(-1)?.replaceAll("_", " ") || timezone;
  const shortZone = new Intl.DateTimeFormat("en-GB", { timeZone: timezone, timeZoneName: "short" })
    .formatToParts(new Date(schedule.ask_at)).find(({ type }) => type === "timeZoneName")?.value;
  const zone = shortZone && shortZone !== city ? t("checkin.settings.zoneValue", { city, zone: shortZone }) : city;
  return (
    <>
      <div className="grid items-start gap-5 md:grid-cols-2 md:gap-6 lg:grid-cols-12">
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-7">
          <SettingsSchedule profile={app.profile} zone={zone}
            alertTime={displayTime(schedule.alert_at, timezone)} reminderTime={displayTime(schedule.remind_at, timezone)} />
        </div>
        <div className="flex min-w-0 flex-col gap-5 lg:col-span-5">
          <AccountControls password={Boolean(owner?.password)} pausedUntil={app.profile.paused_until} today={day} phone={app.profile.shared_phone} />
          <section className="flex flex-col gap-3 rounded-card border border-border bg-surface p-4">
            <h2>{t("checkin.push.settings")}</h2>
            <PushSetup settings publicKey={subscriptionPublicKey(app.test)} />
          </section>
          <DownloadData />
          <RotateInvite />
        </div>
      </div>
      <div className="lg:hidden"><DonateCard /></div>
      <p className="mt-auto pt-3 text-sm text-text-subtle">{t("foundation.safety")}</p>
    </>
  );
}

export default async function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  const t = await getTranslations("tabs");
  return (
    <>
      <h1 className="text-app-heading">{t("settings")}</h1>
      <Suspense fallback={<RouteSkeleton screen="settings" showTitle={false} />}><Content /></Suspense>
    </>
  );
}

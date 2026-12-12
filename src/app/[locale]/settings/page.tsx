import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { AppSkeleton } from "@/components/checkin/AppSkeleton";
import { AccountControls } from "@/components/checkin/AccountControls";
import { AppFrame } from "@/components/checkin/AppFrame";
import { DonateCard } from "@/components/checkin/DonateCard";
import { SettingsSchedule } from "@/components/checkin/SettingsSchedule";
import { localDay } from "@/lib/checkin/schedule";
import { requireProfile } from "@/lib/checkin/session";

async function Content() {
  const [app, t] = await Promise.all([requireProfile(), getTranslations()]);
  return (
    <AppFrame active="settings">
      <h1 className="text-app-heading">{t("tabs.settings")}</h1>
      <SettingsSchedule profile={app.profile} />
      <AccountControls email={app.session.user.email} pausedUntil={app.profile.paused_until} today={localDay(app.now, app.profile.timezone)} />
      <DonateCard />
      <p className="mt-auto pt-3 text-sm text-text-subtle">{t("foundation.safety")}</p>
    </AppFrame>
  );
}

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<AppSkeleton />}><Content /></Suspense>;
}

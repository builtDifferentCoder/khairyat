import { AlertBanner } from "@/components/checkin/AlertBanner";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { PeopleSegments } from "@/components/checkin/PeopleSegments";
import { RouteSkeleton } from "@/components/checkin/RouteSkeleton";
import { LookingOutList } from "@/components/checkin/LookingOutList";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { requireProfile } from "@/lib/checkin/session";
import { getWatchList } from "@/lib/checkin/store";

async function Content() {
  const [{ profile }, entries, t] = await Promise.all([requireProfile(), getWatchList(), getTranslations()]);
  return (
    <>
      <div className="flex flex-col gap-2">
        <h1 className="text-app-heading">{t("tabs.lookingOut")}</h1>
        <PeopleSegments watching={true} />
        <p className="text-text-muted">{t("checkin.lookingOut.intro")}</p>
      </div>
      <AlertBanner />
      <LookingOutList entries={entries} timezone={profile.timezone} />
    </>
  );
}

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<RouteSkeleton screen="watching" />}><Content /></Suspense>;
}

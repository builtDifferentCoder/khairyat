import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { AppFrame } from "@/components/checkin/AppFrame";
import { AppSkeleton } from "@/components/checkin/AppSkeleton";
import { LookingOutList } from "@/components/checkin/LookingOutList";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { requireProfile } from "@/lib/checkin/session";
import { getWatchList } from "@/lib/checkin/store";

async function Content() {
  const [{ profile }, entries, t] = await Promise.all([requireProfile(), getWatchList(), getTranslations()]);
  return (
    <AppFrame active="lookingOut">
      <div className="flex flex-col gap-2">
        <h1 className="text-app-heading">{t("tabs.lookingOut")}</h1>
        <p className="text-text-muted">{t("checkin.lookingOut.intro")}</p>
      </div>
      <LookingOutList entries={entries} timezone={profile.timezone} />
    </AppFrame>
  );
}

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<AppSkeleton />}><Content /></Suspense>;
}

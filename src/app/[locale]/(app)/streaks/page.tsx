import { Suspense } from "react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { requireProfile } from "@/lib/checkin/session";
import { localDay, streak } from "@/lib/checkin/schedule";
import { RouteSkeleton } from "@/components/checkin/RouteSkeleton";
import { Link } from "@/i18n/navigation";

async function Current() {
  const [app, t] = await Promise.all([requireProfile(), getTranslations()]);
  const count = streak(await app.store.history(1000), localDay(app.now, app.profile.timezone));
  return <>
    <Link className="app-button inline-flex min-h-control items-center self-start font-bold" href="/today">{"← "}{t("tabs.today")}</Link>
    <h1 className="text-app-heading">{t("login.account.streaks")}</h1>
    <p data-clear-state className="rounded-card bg-plum p-6 text-app-heading font-heavy text-on-plum">{t("checkin.today.streak", { count })}</p>
  </>;
}

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<RouteSkeleton screen="today" />}><Current /></Suspense>;
}

import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { RouteSkeleton } from "@/components/checkin/RouteSkeleton";
import { ScheduleForm } from "@/components/checkin/ScheduleForm";
import { SetupProgress } from "@/components/checkin/SetupProgress";
import { ownerAccount } from "@/lib/auth/owner";
import { redirect } from "next/navigation";
import { requireApp } from "@/lib/checkin/session";

async function Content() {
  const [app, t] = await Promise.all([requireApp(), getTranslations("checkin.setup")]);
  const profile = await app.store.profile();
  if (!profile && app.session.user.google && !await ownerAccount()) redirect("/setup/account");
  return (
    <main className="mx-auto flex min-h-dvh max-w-app flex-col gap-5 px-6 py-8">
      <SetupProgress step={1} />
      <h1 className="text-app-heading">{t("title")}</h1>
      <ScheduleForm profile={profile ?? undefined} setup />
    </main>
  );
}

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<RouteSkeleton screen="setup-time" />}><Content /></Suspense>;
}

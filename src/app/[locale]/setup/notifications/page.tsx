import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { RouteSkeleton } from "@/components/checkin/RouteSkeleton";
import { NotificationPreview } from "@/components/checkin/NotificationPreview";
import { PushSetup } from "@/components/checkin/PushSetup";
import { SetupProgress } from "@/components/checkin/SetupProgress";
import { requireProfile } from "@/lib/checkin/session";
import { subscriptionPublicKey } from "@/lib/notifications/vapid";

async function Content({ manage }: { manage: boolean }) {
  const [app, t] = await Promise.all([requireProfile(), getTranslations("checkin.push")]);
  return (
    <main className="mx-auto flex min-h-dvh max-w-app flex-col gap-5 px-6 py-8">
      {!manage && <SetupProgress step={2} />}
      <h1 className="mt-4 text-app-heading text-balance">{t("title")}</h1>
      <p className="text-lg text-text-muted">{t("body")}</p>
      <div className="flex flex-col gap-4 rounded-block bg-plum px-4 py-6 text-on-plum">
        <p className="text-center font-display text-time-preview font-heavy tabular">{app.profile.checkin_time.slice(0, 5)}</p>
        <NotificationPreview />
      </div>
      <div className="mt-auto pt-4 md:mt-4">
        <PushSetup publicKey={subscriptionPublicKey(app.test)} next={manage ? "/today" : "/setup/person"} />
      </div>
    </main>
  );
}

async function Mode({ searchParams }: { searchParams: PageProps<"/[locale]/setup/notifications">["searchParams"] }) {
  const { from } = await searchParams;
  return <Content manage={from === "today"} />;
}

export default function Page({ searchParams }: PageProps<"/[locale]/setup/notifications">) {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<RouteSkeleton screen="setup-push" />}><Mode searchParams={searchParams} /></Suspense>;
}

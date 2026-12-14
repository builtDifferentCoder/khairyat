import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { AdminFrame } from "@/components/admin/AdminFrame";
import { ClubAdminNav } from "@/components/admin/ClubAdmin";
import { RouteSkeleton } from "@/components/checkin/RouteSkeleton";
import { ClubSettingsForm } from "@/components/club/ClubForms";
import { Notice } from "@/components/ui/Notice";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getAdminContext } from "@/lib/auth/admin";
import { getSession } from "@/lib/auth/session";
import { getClubSettings } from "@/lib/club/data";
import { clubFixture } from "@/lib/club/fixture";

async function Content() {
  const [session, context, t] = await Promise.all([getSession(), getAdminContext(), getTranslations("club")]);
  if (!session) redirect("/admin");
  if (!context) notFound();
  const settings = context.test ? clubFixture(context.testKey).settings : await getClubSettings();
  return (
    <AdminFrame active="overview" title={t("admin.title")}>
      <ClubAdminNav view="settings" />
      {settings ? <ClubSettingsForm settings={settings} /> : <Notice tone="error">{t("status.unavailable")}</Notice>}
    </AdminFrame>
  );
}

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<RouteSkeleton screen="admin-club-settings" />}><Content /></Suspense>;
}

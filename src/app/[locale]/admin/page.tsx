import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { sendAdminMagicLink } from "@/app/actions/auth";
import { AdminFrame } from "@/components/admin/AdminFrame";
import { AdminOverview } from "@/components/admin/AdminOverview";
import { AppSkeleton } from "@/components/checkin/AppSkeleton";
import { ButtonLink } from "@/components/ui/Button";
import { FoundationHeader } from "@/components/sections/FoundationHeader";
import { LoginForm, LoginNotices } from "@/components/sections/LoginForm";
import { BrandIcon } from "@/components/ui/Wordmark";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getOverview } from "@/lib/admin/data";
import { getAdminContext, syncEnvironmentOwner } from "@/lib/auth/admin";
import { getSession } from "@/lib/auth/session";
import { LOGIN_ERRORS } from "@/lib/auth/redirects";
import { getClubSettings } from "@/lib/club/data";

async function Content({ searchParams }: { searchParams: PageProps<"/[locale]/admin">["searchParams"] }) {
  const [session, t] = await Promise.all([getSession(), getTranslations("admin")]);
  if (!session) {
    const { error } = await searchParams;
    return (
      <>
        <FoundationHeader />
        <main id="main" className="mx-auto flex max-w-app flex-col gap-6 px-6 py-10 md:py-16">
          <BrandIcon className="size-16" />
          <LoginForm title={t("title")} lead={t("intro")} googleHref="/auth/google?intent=admin"
            action={sendAdminMagicLink}
            notices={<LoginNotices urlError={LOGIN_ERRORS.find((value) => value === error) ?? null} deleted={false} />} />
        </main>
      </>
    );
  }
  const context = await getAdminContext();
  if (!context) notFound();
  await syncEnvironmentOwner(context);
  const [overview, settings, club] = await Promise.all([
    getOverview(context), context.test ? null : getClubSettings(), getTranslations("club"),
  ]);
  const showSettings = Boolean(settings || context.test && context.testKey.startsWith("club"));
  return (
    <AdminFrame active="overview" title={t("overview.title")}>
      <AdminOverview data={overview} now={context.now} />
      {showSettings && <div><ButtonLink href="/admin/club/settings" variant="secondary">{club("admin.title")}</ButtonLink></div>}
    </AdminFrame>
  );
}

export default function Page({ searchParams }: PageProps<"/[locale]/admin">) {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<AppSkeleton />}><Content searchParams={searchParams} /></Suspense>;
}

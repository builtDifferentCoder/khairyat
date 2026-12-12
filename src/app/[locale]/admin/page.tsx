import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { sendAdminMagicLink } from "@/app/actions/auth";
import { AdminFrame } from "@/components/admin/AdminFrame";
import { AdminOverview } from "@/components/admin/AdminOverview";
import { AppSkeleton } from "@/components/checkin/AppSkeleton";
import { FoundationHeader } from "@/components/sections/FoundationHeader";
import { LoginForm, LoginNotices } from "@/components/sections/LoginForm";
import { SunIllustration } from "@/components/ui/SunIllustration";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getOverview } from "@/lib/admin/data";
import { getAdminContext, syncEnvironmentOwner } from "@/lib/auth/admin";
import { getSession } from "@/lib/auth/session";
import { LOGIN_ERRORS } from "@/lib/auth/redirects";

async function Content({ searchParams }: { searchParams: PageProps<"/[locale]/admin">["searchParams"] }) {
  const [session, t] = await Promise.all([getSession(), getTranslations("admin")]);
  if (!session) {
    const { error } = await searchParams;
    return (
      <>
        <FoundationHeader />
        <main id="main" className="mx-auto flex max-w-app flex-col gap-6 px-6 py-10 md:py-16">
          <SunIllustration className="size-16" />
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
  const overview = await getOverview(context);
  return (
    <AdminFrame active="overview" title={t("overview.title")}>
      <AdminOverview data={overview} now={context.now} />
    </AdminFrame>
  );
}

export default function Page({ searchParams }: PageProps<"/[locale]/admin">) {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<AppSkeleton />}><Content searchParams={searchParams} /></Suspense>;
}

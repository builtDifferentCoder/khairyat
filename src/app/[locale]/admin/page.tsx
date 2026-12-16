import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { AdminFrame } from "@/components/admin/AdminFrame";
import { AdminOverview } from "@/components/admin/AdminOverview";
import { RouteSkeleton } from "@/components/checkin/RouteSkeleton";
import { loginAdmin } from "@/app/actions/admin-login";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Notice } from "@/components/ui/Notice";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getOverview } from "@/lib/admin/data";
import { getAdminContext } from "@/lib/auth/admin";

async function Content({ searchParams }: { searchParams: PageProps<"/[locale]/admin">["searchParams"] }) {
  const [context, t] = await Promise.all([getAdminContext(), getTranslations("admin")]);
  if (!context) {
    const { error } = await searchParams;
    return (
      <main id="main" className="mx-auto flex w-full max-w-login-form flex-col gap-6 px-6 py-10 md:py-16">
        <h1 className="text-app-heading tracking-heading">{t("title")}</h1>
        <form action={loginAdmin} className="flex flex-col gap-5">
          <label className="flex flex-col gap-2 font-bold">{t("email")}
            <Input type="email" name="email" autoComplete="username" required />
          </label>
          <label className="flex flex-col gap-2 font-bold">{t("password")}
            <Input type="password" name="password" autoComplete="current-password" required />
          </label>
          {error === "login" && <Notice tone="error">{t("invalid")}</Notice>}
          <Button type="submit" data-primary-action>{t("signIn")}</Button>
        </form>
      </main>
    );
  }
  const overview = await getOverview(context);
  return (
    <AdminFrame active="overview" title={t("overview.title")}>
      <AdminOverview data={overview} now={context.now} />
    </AdminFrame>
  );
}

export default function Page({ searchParams }: PageProps<"/[locale]/admin">) {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<RouteSkeleton screen="admin-overview" />}><Content searchParams={searchParams} /></Suspense>;
}

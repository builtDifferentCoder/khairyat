import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";
import { AdminFrame } from "@/components/admin/AdminFrame";
import { AdminUserDetails } from "@/components/admin/AdminUserDetails";
import { RouteSkeleton } from "@/components/checkin/RouteSkeleton";
import { TextLink } from "@/components/ui/TextLink";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getUserDetail } from "@/lib/admin/data";
import { adminUserMonth } from "@/lib/admin/users-url";
import { getAdminContext } from "@/lib/auth/admin";
import { getSession } from "@/lib/auth/session";

async function Content({ params, searchParams }: Pick<PageProps<"/[locale]/admin/users/[id]">, "params" | "searchParams">) {
  await connection();
  const [session, input, query, t] = await Promise.all([getSession(), params, searchParams, getTranslations()]);
  if (!session) redirect("/admin");
  const context = await getAdminContext();
  if (!context || !z.uuid().safeParse(input.id).success) notFound();
  const selected = adminUserMonth(query.month);
  const detail = await getUserDetail(context, input.id, selected);
  if (!detail) notFound();
  const title = detail.profile?.display_name || detail.user.email || t("admin.users.anonymous");
  return (
    <AdminFrame active="users" title={title}>
      <TextLink data-primary-action href="/admin/users" className="self-start">{t("admin.user.back")}</TextLink>
      <AdminUserDetails context={context} detail={detail} month={selected} />
    </AdminFrame>
  );
}

export default function Page({ params, searchParams }: PageProps<"/[locale]/admin/users/[id]">) {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<RouteSkeleton screen="admin-detail" />}><Content params={params} searchParams={searchParams} /></Suspense>;
}

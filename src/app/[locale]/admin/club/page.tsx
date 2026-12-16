import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { AdminFrame } from "@/components/admin/AdminFrame";
import { ClubMembers, ClubAdminFlags, ClubAdminLeaderboard, ClubAdminNav, ClubAdminOverview, ClubAdminReports } from "@/components/admin/ClubAdmin";
import { RouteSkeleton } from "@/components/checkin/RouteSkeleton";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getAdminContext } from "@/lib/auth/admin";

const views = z.enum(["overview", "reports", "flagged", "leaderboard", "members"]);

async function Content({ searchParams }: { searchParams: PageProps<"/[locale]/admin/club">["searchParams"] }) {
  const [context, query, t] = await Promise.all([getAdminContext(), searchParams, getTranslations("adminClub")]);
  if (!context) notFound();
  const view = views.safeParse(query.view).data ?? "overview";
  const selected = z.uuid().safeParse(query.report).data ?? null;
  const week = z.iso.date().safeParse(query.week).data ?? null;
  return (
    <AdminFrame active="club" title={t("title")}>
      <ClubAdminNav view={view} />
      {view === "members" && <ClubMembers context={context} page={z.coerce.number().int().positive().max(100000).catch(1).parse(query.page)} />}
      {view === "overview" && <ClubAdminOverview context={context} />}
      {view === "reports" && <ClubAdminReports context={context} selected={selected} />}
      {view === "flagged" && <ClubAdminFlags context={context} />}
      {view === "leaderboard" && <ClubAdminLeaderboard context={context} week={week} />}
    </AdminFrame>
  );
}

export default function Page({ searchParams }: PageProps<"/[locale]/admin/club">) {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<RouteSkeleton screen="admin-club" />}><Content searchParams={searchParams} /></Suspense>;
}

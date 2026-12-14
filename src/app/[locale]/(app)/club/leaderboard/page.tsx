import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { MostKept } from "@/components/club/MostKept";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getClubContext } from "@/lib/club/data";
import { getLeaderboard } from "@/lib/club/leaderboard";
import Loading from "./loading";

export async function generateMetadata() {
  const t = await getTranslations("club.board");
  return { title: t("title"), robots: { index: false, follow: false } };
}

async function Board() {
  const context = await getClubContext();
  if (!context) redirect("/login");
  return <MostKept board={await getLeaderboard(context)} />;
}

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<Loading />}><Board /></Suspense>;
}

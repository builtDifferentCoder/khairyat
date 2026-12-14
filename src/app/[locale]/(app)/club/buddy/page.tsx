import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { BuddyChat } from "@/components/club/BuddyChat";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getClubContext } from "@/lib/club/data";
import { ghostNow, readBuddyMessages, readGhostState } from "@/lib/club/ghost-data";
import { fixtureGhost } from "@/lib/club/ghost-fixture";
import Loading from "./loading";

type Props = PageProps<"/[locale]/club/buddy">;

export async function generateMetadata() {
  const t = await getTranslations("club.ghost");
  return { title: t("chatMore"), robots: { index: false, follow: false } };
}

async function Chat({ searchParams }: Pick<Props, "searchParams">) {
  const [context, query] = await Promise.all([getClubContext(), searchParams]);
  if (!context) redirect("/login");
  const parsed = z.uuid().safeParse(query.peer);
  if (!parsed.success) notFound();
  const peer = parsed.data;
  const now = await ghostNow(context);
  const [state, messages] = await Promise.all([readGhostState(context, peer, now), readBuddyMessages(context, peer, now)]);
  if (state?.phase !== "kept" || messages === null || !state.firstName) notFound();
  const preview = context.test && fixtureGhost(context.user.id, peer, +now)?.preview === "buddy";
  return <BuddyChat name={state.firstName} peer={peer} initial={messages} preview={preview} />;
}

export default function Page({ searchParams }: Props) {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<Loading />}><Chat searchParams={searchParams} /></Suspense>;
}

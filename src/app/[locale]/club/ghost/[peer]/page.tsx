import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { GhostRoom } from "@/components/club/GhostRoom";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getClubContext } from "@/lib/club/data";
import { ghostDisplay } from "@/lib/club/fonts";
import { ghostNow, readGhostState } from "@/lib/club/ghost-data";
import { fixtureGhost } from "@/lib/club/ghost-fixture";
import Loading from "./loading";

type Props = PageProps<"/[locale]/club/ghost/[peer]">;
const sample = ["ok so what is your excuse for being on here", "my sister made me add 3 people. now i talk to ghosts",
  "same lol. what time is it there?", "almost midnight. you?", "add me on @sample"];

export async function generateMetadata() {
  const t = await getTranslations("club.ghost");
  return { title: t("title"), robots: { index: false, follow: false } };
}

async function Room({ params }: Pick<Props, "params">) {
  const [context, { peer }] = await Promise.all([getClubContext(), params]);
  if (!context) redirect("/login");
  if (!z.uuid().safeParse(peer).success) notFound();
  const now = await ghostNow(context);
  const initial = await readGhostState(context, peer, now);
  if (!initial) notFound();
  const preview = context.test ? fixtureGhost(context.user.id, peer, +now)?.preview : undefined;
  const initialLines = preview === "live" || preview === "report" ? sample.map((text, index) =>
    ({ id: String(index), text, own: index % 2 === 1 })) : [];
  return <div className={`ghost-room-scope ${ghostDisplay.variable}`}><GhostRoom initial={initial} now={+now} test={context.test}
    terms={context.settings.blocked_terms} preview={preview} initialLines={initialLines} /></div>;
}

export default function Page({ params }: Props) {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<Loading />}><Room params={params} /></Suspense>;
}

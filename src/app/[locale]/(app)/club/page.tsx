import { Space_Grotesk } from "next/font/google";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { Suspense } from "react";
import { z } from "zod";
import { RouteSkeleton } from "@/components/checkin/RouteSkeleton";
import { ClubDirectory } from "@/components/club/ClubDirectory";
import { ClubJoinForm } from "@/components/club/ClubForms";
import { ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { Link } from "@/i18n/navigation";
import { clubOverview, getClubContext } from "@/lib/club/data";
import { clubView, countryName } from "@/lib/club/model";

const space = Space_Grotesk({ subsets: ["latin"], weight: ["500", "700"], variable: "--font-ghost-display" });
type Props = PageProps<"/[locale]/club">;

export async function generateMetadata() {
  const t = await getTranslations("club");
  return { title: t("title"), robots: { index: false, follow: false } };
}

async function ClubPage({ searchParams }: Pick<Props, "searchParams">) {
  const [context, t, query] = await Promise.all([getClubContext(), getTranslations("club"), searchParams]);
  if (!context) redirect("/login");
  const view = clubView.safeParse(query.view).data ?? "everyone";
  const cursor = z.uuid().safeParse(query.after).data ?? null;
  const data = context.settings.club_enabled ? await clubOverview(context, cursor, view).catch(() => null) : null;
  return (
    <>
      {data === null ? (
        <div data-clear-state className="grid max-w-app gap-3">
          <Notice tone="info">{t("status.unavailable")}</Notice>
          <ButtonLink href="/club" variant="secondary">{t("refresh")}</ButtonLink>
        </div>
      ) : data.accepted < 3 ? (
        <section className="grid max-w-app gap-3 rounded-block border border-border bg-surface p-5">
          <h2 className="text-2xl">{t("locked")}</h2>
          <p className="text-text-muted">{t("progress", { count: data.accepted })}</p>
          <ButtonLink href="/people" variant="secondary" data-primary-action>{t("people")}</ButtonLink>
        </section>
      ) : !data.joined ? (
        <ClubJoinForm country={countryName(context.detected) ?? t("somewhere")} />
      ) : !data.active ? (
        <Notice tone="info">{t("status.unavailable")}</Notice>
      ) : (
        <div data-club-directory className={`flex min-w-0 flex-col gap-4 ${space.variable}`}>
          <nav aria-label={t("title")} className="flex flex-wrap gap-2">
            {clubView.options.map((tab) => (
              <Link href={tab === "everyone" ? "/club" : `/club?view=${tab}`} key={tab} prefetch={null}
                aria-current={view === tab ? "page" : undefined} data-primary-action={view === tab || undefined}
                className={`app-button inline-flex min-h-control items-center rounded-control px-3 text-sm font-bold ${view === tab ? "bg-plum text-on-plum" : "bg-surface-soft text-text"}`}>
                {t(tab)}
              </Link>
            ))}
          </nav>
          {!context.settings.ghost_room_enabled && <Notice tone="info">{t("status.paused")}</Notice>}
          <ClubDirectory members={data.members} canRespond={context.settings.ghost_room_enabled} view={view} />
          {(cursor || data.next) && <div className="flex flex-wrap gap-2">
            {cursor && <ButtonLink href={`/club?view=${view}`} variant="secondary">{t("first")}</ButtonLink>}
            {data.next && <ButtonLink href={`/club?view=${view}&after=${data.next}`} variant="secondary">{t("next")}</ButtonLink>}
          </div>}
        </div>
      )}
    </>
  );
}

export default async function Page({ searchParams }: Props) {
  setRequestLocale(DEFAULT_LOCALE);
  const t = await getTranslations("club");
  return <>
    <h1 className="text-app-heading tracking-heading md:text-page">{t("title")}</h1>
    <Suspense fallback={<RouteSkeleton screen="club" showTitle={false} />}><ClubPage searchParams={searchParams} /></Suspense>
  </>;
}

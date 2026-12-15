import { Suspense } from "react";
import { Ghost } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { requireProfile } from "@/lib/checkin/session";
import { inbox } from "@/lib/checkin/inbox";
import { countryName } from "@/lib/club/model";
import { RouteSkeleton } from "@/components/checkin/RouteSkeleton";
import { WatchRequestActions } from "@/components/checkin/WatchActions";
import { RoomActions, ShareInvite } from "@/components/checkin/InviteActions";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

async function Content() {
  const [data, t, app] = await Promise.all([inbox(), getTranslations(), requireProfile()]);
  if (!data) throw new Error(t("invites.error"));
  const needsPush = data.requests.some(item => item.direct) && !await app.store.hasPush();
  return (<>
    <div className="flex items-center gap-3">
      <h1 className="text-app-heading">{t("tabs.invites")}</h1>
      {data.requests.length > 0 && <span className="rounded-full bg-alert-soft px-3 py-1 text-sm font-bold text-alert-text">{t("invites.new", { count: data.requests.length })}</span>}
    </div>
    <div className="grid min-w-0 items-start gap-4 lg:grid-cols-2">
      {data.requests.length ? <section aria-label={t("checkin.lookingOut.requests")}>
        <ul className="grid gap-3">{data.requests.map(({ kind, id, name, country, direct }) => {
          const room = kind === "club";
          return <li key={id}><Card className="grid gap-3 p-4">
            <div className="flex items-center gap-3">
              <span aria-hidden className={`grid size-control shrink-0 place-items-center rounded-tile font-display text-xl font-heavy ${room ? "bg-ghost-bg text-ghost-ink" : "bg-sun text-on-bright"}`}>
                {room ? <Ghost className="size-7" /> : Array.from(name)[0]?.toUpperCase()}
              </span>
              <div className="min-w-0 wrap-anywhere">
                <strong>{t(room ? "invites.room" : "invites.person", { name })}</strong>
                <p className="text-sm text-text-muted">{room ? [t("tabs.club"), countryName(country) ?? t("club.somewhere")].join(" · ") : t("invites.detail")}</p>
              </div>
            </div>
            {direct && needsPush && <ButtonLink variant="secondary" className="text-center text-sm" href="/settings">{t("checkin.lookingOut.enable")}</ButtonLink>}
            {room ? <RoomActions id={id} /> : <WatchRequestActions id={id} needsPush={direct && needsPush} />}
          </Card></li>;
        })}</ul>
      </section> : <Card data-clear-state>{t("invites.empty")}</Card>}
      <ShareInvite token={data.token} />
    </div>
  </>);
}

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<RouteSkeleton screen="invites" />}><Content /></Suspense>;
}

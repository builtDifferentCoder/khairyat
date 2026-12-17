import { Suspense } from "react";
import { declineLink } from "@/app/actions/invites";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Bell, Ghost, PhoneCall, UsersRound } from "lucide-react";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { AlertBanner } from "@/components/checkin/AlertBanner";
import { feedPage, inboxSummary } from "@/lib/checkin/feed";
import { requireApp } from "@/lib/checkin/session";
import { displayTime } from "@/lib/checkin/schedule";
import { countryName } from "@/lib/club/model";
import { RouteSkeleton } from "@/components/checkin/RouteSkeleton";
import { WatchAlertActions, WatchRequestActions } from "@/components/checkin/WatchActions";
import { RoomActions } from "@/components/checkin/InviteActions";
import { InboxFeed, Yep } from "@/components/checkin/InboxFeed";

const tile = "grid size-10 shrink-0 place-items-center rounded-tile ";
const card = "flex min-w-0 flex-wrap items-center gap-2 rounded-card border border-border bg-surface p-3";
const copy = "min-w-0 flex-1 text-sm leading-snug wrap-anywhere";
const detail = "text-xs text-text-muted";

async function Content() {
  await requireApp();
  const [data, feed, t] = await Promise.all([inboxSummary(), feedPage(), getTranslations()]);
  if (!data) throw new Error(t("invites.error"));
  const {count, alerts, pending, now, zone, unread, requests} = data;
  const needs = count - unread;
  return <div data-warm-screen className="mx-auto grid w-full max-w-text min-w-0 gap-3">
    <div className="flex items-center gap-3">
      <h1 className="text-app-heading">{t("tabs.inbox")}</h1>
      {count > 0 && <span className="rounded-full bg-invite-count px-3 py-1 text-sm font-heavy text-ghost-black">{t("invites.new", {count})}</span>}
    </div>
    <AlertBanner />
    {needs > 0 && <section aria-label={t("checkin.lookingOut.requests")}>
      <h2 className="mb-2 font-sans text-xs font-heavy tracking-wide text-active-tab uppercase">{t("invites.needs", {count:needs})}</h2>
      <ul className="grid gap-2">
        {alerts.map(entry => <li key={entry.person_id} className="grid gap-3 rounded-card border-2 border-alert-text bg-alert-soft p-3">
          <div className="flex items-center gap-3">
            <span aria-hidden className={tile + "bg-invite-count text-ghost-black"}><PhoneCall className="size-5" /></span>
            <div className={copy}><strong>{t("invites.missed", {name:entry.name})}</strong>
              {entry.alert_at && <p className="text-xs">{t("invites.when", {time:displayTime(entry.alert_at, entry.timezone ?? zone),
                minutes:Math.max(0, Math.floor((now.getTime()-Date.parse(entry.alert_at))/60000))})}</p>}
            </div>
          </div>
          <WatchAlertActions id={entry.person_id} checkin={entry.checkin_id!} name={entry.name} phone={entry.phone} />
        </li>)}
        {pending && <li className={card}>
          <span aria-hidden className={tile + "bg-sun text-on-bright"}><Bell className="size-5" /></span>
          <div className={copy}><strong>{t("invites.pending")}</strong>
            <p className={detail}>{t("invites.deadline", {time:displayTime(pending.alert_at,zone)})}</p></div>
          <Yep id={pending.id} />
        </li>}
        {data.links.map(({id, name, token}) => <li key={id} className={card}>
          <span aria-hidden className={tile + "bg-surface-soft text-text"}><UsersRound /></span>
          <strong className={copy + " min-w-24"}>{t("invites.person", {name})}</strong>
          <form action={declineLink.bind(null, id)} className="flex flex-wrap gap-2">
            <ButtonLink href={"/i/" + token} className="px-3 text-sm">{t("invites.continue")}</ButtonLink>
            <Button type="submit" variant="secondary" className="px-3 text-sm">{t("checkin.lookingOut.decline")}</Button>
          </form>
        </li>)}
        {requests.map(({kind,id,name,country}) => {
          const room = kind === "club";
          return <li key={id} className={card}>
            <span aria-hidden className={tile + "bg-surface-soft text-text"}>{room ? <Ghost /> : <UsersRound />}</span>
            <div className={copy + " min-w-24"}>
              <strong>{t(room ? "invites.room" : "invites.invited", {name})}</strong>
              <p className={detail}>{room ? countryName(country) ?? t("club.somewhere") : t("invites.toBe")}</p>
            </div>
            {room ? <RoomActions id={id} /> : <WatchRequestActions id={id} />}
          </li>;
        })}
      </ul>
    </section>}
    {!needs && !feed.rows.length && <p data-clear-state className="rounded-card bg-surface p-5">{t("invites.empty")}</p>}
    <InboxFeed key={[feed.rows[0]?.id, unread].join("-")} initial={feed} now={now} zone={zone} unread={unread} />
  </div>;
}

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<RouteSkeleton screen="inbox" />}><Content /></Suspense>;
}

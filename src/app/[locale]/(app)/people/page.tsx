import { inbox } from "@/lib/checkin/inbox";
import { ShareInvite } from "@/components/checkin/InviteActions";
import { alertChannels } from "@/lib/checkin/alert-channels";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { PeopleSegments } from "@/components/checkin/PeopleSegments";
import { RouteSkeleton } from "@/components/checkin/RouteSkeleton";
import { deliveryStatus } from "@/lib/notifications/status";
import { Plus } from "lucide-react";
import { PeopleActions } from "@/components/checkin/PeopleActions";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { requireApp } from "@/lib/checkin/session";

async function Content() {
  const [app, t] = await Promise.all([requireApp(), getTranslations()]);
  const [profile, people, channels, links] = await Promise.all([app.store.profile(), app.store.people(), alertChannels(), inbox()]);
  if (!profile || profile.setup_pending) redirect("/setup/time");
  const statuses = people.map(person => deliveryStatus(person, app.test));
  const pending = people.find((person) => person.status === "invited");
  const hasRoom = people.filter(({ status }) => status === "invited" || status === "accepted").length < 5;
  return (
    <>
      {hasRoom && links?.token && <ShareInvite token={links.token} />}
      {people.length ? (
        <ul data-people-list className="grid gap-3 md:grid-cols-2">
          {people.map((person, index) => (
            <li key={person.id}>
              <PeopleActions id={person.id} name={person.name} resend={person.status !== "accepted" && (Boolean(person.email) || person.status === "invited")}>
                <span className="flex w-full min-w-0 items-center gap-3">
                  <span className="grid size-control shrink-0 place-items-center rounded-control bg-sun font-display text-xl font-heavy text-on-bright" aria-hidden="true">
                    {Array.from(person.name)[0]?.toUpperCase()}
                  </span>
                  <span className="min-w-0 flex-1">
                    <strong className="block text-md">{person.name}</strong>
                    <span className="block text-sm text-text-muted">
                      {[person.relationship, channels.get(person.id) === "off" ? null : channels.get(person.id) === "email" || !person.contact_user_id ? t("checkin.people.viaEmail") : t("checkin.people.push")].filter(Boolean).join(" · ")}
                    </span>
                    {channels.get(person.id) === "off" && <span className="block rounded-control bg-alert-soft px-2 py-1 text-sm font-bold text-alert-text">{t("invites.off")}</span>}
                    {statuses[index] && <span className="block text-sm font-bold">{t(`invites.${statuses[index]}`)}</span>}
                  </span>
                  <Badge tone={person.status === "accepted" ? "success" : person.status === "declined" ? "error" : "warning"}>
                    {t(`checkin.people.${person.status}`)}
                  </Badge>
                </span>
              </PeopleActions>
            </li>
          ))}
        </ul>
      ) : <Card data-people-list data-clear-state><p>{t("checkin.people.empty")}</p></Card>}
      {hasRoom && <ButtonLink data-primary-action variant="secondary" href="/people/add"><Plus className="size-5" aria-hidden="true" />{t("checkin.people.add")}</ButtonLink>}
      {pending && <p className="mt-auto rounded-notification bg-bg-warm p-4 text-sm md:mt-0 md:self-start md:bg-surface">{t("checkin.people.pending", { name: pending.name })}</p>}
    </>
  );
}

export default async function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  const t = await getTranslations();
  return (
    <>
      <div>
        <h1 className="text-app-heading">{t("tabs.people")}</h1>
        <PeopleSegments watching={false} />
        <p className="mt-2 text-text-muted">{t("checkin.people.intro")}</p>
      </div>
      <Suspense fallback={<RouteSkeleton screen="people" showTitle={false} />}><Content /></Suspense>
    </>
  );
}

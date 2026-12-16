import { NextIntlClientProvider } from "next-intl";
import { getMessages, getTranslations } from "next-intl/server";
import { adminDate } from "@/components/admin/AdminOverview";
import { ClubModerationForm } from "@/components/admin/ClubModerationForm";
import { Badge } from "@/components/ui/Badge";
import { ButtonLink } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Notice } from "@/components/ui/Notice";
import { type ClubAdminMember, getClubAdminBoard, getClubAdminFlags, getClubAdminOverview, getClubAdminReports } from "@/lib/admin/club";
import type { AdminContext } from "@/lib/auth/admin";
import { countryName } from "@/lib/club/model";

export const clubAdminViews = ["overview", "reports", "flagged", "leaderboard", "settings", "members"] as const;
export type ClubAdminView = (typeof clubAdminViews)[number];
export const clubMemberOperations = ["warn", "suspend", "ban", "ban-account", "remove-entry"] as const;

async function ClubForm(props: Parameters<typeof ClubModerationForm>[0]) {
  const { adminClub: { action, operations, days, daysHelp, accountConfirm, note, save }, admin: { forms } } = await getMessages();
  return (
    <NextIntlClientProvider messages={{ adminClub: { action, operations, days, daysHelp, accountConfirm, note, save }, admin: { forms } }}>
      <ClubModerationForm {...props} />
    </NextIntlClientProvider>
  );
}

function clubViewPath(view: ClubAdminView) {
  if (view === "overview") return "/admin/club";
  if (view === "settings") return "/admin/club/settings";
  return `/admin/club?view=${view}`;
}

export async function ClubAdminNav({ view }: { view: ClubAdminView }) {
  const t = await getTranslations("adminClub");
  return (
    <nav aria-label={t("title")} className="flex min-w-0 flex-wrap gap-2">
      {clubAdminViews.map((key) => <ButtonLink key={key} href={clubViewPath(key)}
        variant={key === view ? "primary" : "secondary"} className="min-w-touch px-3 text-sm"
        aria-current={key === view ? "page" : undefined}>
        {t(`views.${key}`)}
      </ButtonLink>)}
    </nav>
  );
}

const overviewGroups = {
  membership: ["members", "eligible", "reports", "sanctions"],
  requestActivity: ["requests", "accepted", "declined", "ignored"],
  roomActivity: ["opened", "finished", "noShows", "kept", "ghosted", "rate"],
} as const;

export async function ClubAdminOverview({ context }: { context: AdminContext }) {
  const [t, data] = await Promise.all([getTranslations("adminClub"), getClubAdminOverview(context)]);
  if (!data) return <Notice tone="error">{t("unavailable")}</Notice>;
  const roomOutcomes = data.kept + data.ghosted;
  const rate = new Intl.NumberFormat("en", { style: "percent", maximumFractionDigits: 1 }).format(roomOutcomes ? data.kept / roomOutcomes : 0);
  return (
    <>
      <div className="grid min-w-0 gap-4 lg:grid-cols-3">
        {(Object.keys(overviewGroups) as (keyof typeof overviewGroups)[]).map((group) => (
          <Card key={group} className="flex min-w-0 flex-col gap-4">
            <h2 className="text-2xl">{t(`groups.${group}`)}</h2>
            <dl className="grid grid-cols-2 gap-3">
              {overviewGroups[group].map((field) => <div key={field} className="min-w-0 rounded-control bg-surface-soft p-3">
                <dt className="break-words text-sm text-text-muted">{t(`metrics.${field}`)}</dt>
                <dd className="text-2xl font-bold tabular">{field === "rate" ? rate : data[field]}</dd>
              </div>)}
            </dl>
          </Card>
        ))}
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <h2 className="text-2xl">{t("busyHours")}</h2>
          {data.hours.length ? <ol className="grid gap-2">
            {data.hours.map(({ hour, total }) => <li key={hour} className="flex justify-between gap-2">
              <span>{t("hourUtc", { hour: String(hour).padStart(2, "0") })}</span><Badge>{total}</Badge>
            </li>)}
          </ol> : <p>{t("noActivity")}</p>}
        </Card>
        <Card className="flex flex-col gap-3">
          <h2 className="text-2xl">{t("busyCountries")}</h2>
          {data.countries.length ? <ol className="grid gap-2">
            {data.countries.map(({ country_code, total }) => <li key={country_code} className="flex justify-between gap-2">
              <span>{countryName(country_code)}</span><Badge>{total}</Badge>
            </li>)}
          </ol> : <p>{t("noActivity")}</p>}
        </Card>
      </div>
    </>
  );
}

export async function ClubMemberDetails({ member, title, heading: Heading = "h2", canModerate = false }: {
  member: ClubAdminMember; title: string; heading?: "h2" | "h3"; canModerate?: boolean;
}) {
  const t = await getTranslations("adminClub");
  const HistoryHeading = Heading === "h3" ? "h4" : "h3";
  return (
    <Card className="flex min-w-0 flex-col gap-4">
      <Heading className="text-2xl">{title}</Heading>
      <dl className="grid grid-cols-2 gap-3 text-sm sm:grid-cols-3">
        <div><dt className="text-text-muted">{t("letter")}</dt><dd>{member.letter}</dd></div>
        <div><dt className="text-text-muted">{t("country")}</dt><dd>{countryName(member.country) ?? t("unknown")}</dd></div>
        <div><dt className="text-text-muted">{t("status")}</dt><dd>{t(`statusValues.${member.status}`)}</dd></div>
        <div><dt className="text-text-muted">{t("adult")}</dt><dd>{member.adult ? t("yes") : t("no")}</dd></div>
        <div><dt className="text-text-muted">{t("buddies")}</dt><dd>{member.buddies}</dd></div>
        <div><dt className="text-text-muted">{t("reportsMadeReceived")}</dt><dd>{t("countMadeReceived", { made: member.made, received: member.received })}</dd></div>
      </dl>
      <div className="grid gap-4">
        <div className="grid gap-2">
          <HistoryHeading className="font-bold">{t("countryHistory")}</HistoryHeading>
          {member.countries.length ? <ul className="grid gap-2 text-sm">
            {member.countries.map((check) => <li key={check.checked_at} className="flex flex-wrap items-center gap-2">
              <span>{adminDate(check.checked_at)} · {countryName(check.country_code) ?? t("unknown")}</span>
              {check.changed && <Badge>{t("countryUpdated")}</Badge>}
              {check.timezone_mismatch && <Badge>{t("flagReasons.timezone")}</Badge>}
            </li>)}
          </ul> : <p className="text-sm text-text-muted">{t("noActivity")}</p>}
        </div>
        <div className="grid gap-2">
          <HistoryHeading className="font-bold">{t("roomHistory")}</HistoryHeading>
          {member.rooms.length ? <ul className="grid gap-2 text-sm">
            {member.rooms.map((room, index) => <li key={room.ended_at + index}>{adminDate(room.ended_at)} · {t(`outcomes.${room.outcome}`)}</li>)}
          </ul> : <p className="text-sm text-text-muted">{t("noActivity")}</p>}
        </div>
        <div className="grid gap-2">
          <HistoryHeading className="font-bold">{t("reportHistory")}</HistoryHeading>
          {member.reports.length ? <ul className="grid gap-2">
            {member.reports.map((report) => <li key={report.id}>
              <ButtonLink variant="secondary" className="w-full justify-start text-start sm:w-auto" href={reportPath(report.id)}>
                {adminDate(report.created_at)} · {t(report.made ? "reportMade" : "reportReceived")} · {t(`reasons.${report.reason}`)} · {t(`statusValues.${report.status}`)}
              </ButtonLink>
            </li>)}
          </ul> : <p className="text-sm text-text-muted">{t("noActivity")}</p>}
        </div>
        <div className="grid gap-2">
          <HistoryHeading className="font-bold">{t("sanctionHistory")}</HistoryHeading>
          {member.sanctions.length ? <ul className="grid gap-2 text-sm">
            {member.sanctions.map((item, index) => <li key={item.starts_at + index} className="break-words">
              {adminDate(item.starts_at)} · {t(`sanctionTypes.${item.type}`)}{item.ends_at && ` · ${t("until", { date: adminDate(item.ends_at) })}`}
              <p className="text-text-muted">{item.reason}</p>
            </li>)}
          </ul> : <p className="text-sm text-text-muted">{t("noActivity")}</p>}
        </div>
      </div>
      {canModerate && <ClubForm member={member.id} operations={clubMemberOperations} />}
    </Card>
  );
}

function reportPath(id: string) {
  return `/admin/club?view=reports&report=${id}`;
}

export async function ClubAdminReports({ context, selected }: { context: AdminContext; selected: string | null }) {
  const [t, data] = await Promise.all([getTranslations("adminClub"), getClubAdminReports(context, selected)]);
  if (!data) return <Notice tone="error">{t("unavailable")}</Notice>;
  const { detail, queue } = data;
  return (
    <>
      <Card className="flex min-w-0 flex-col gap-3">
        <h2 className="text-2xl">{t("queue")}</h2>
        {queue.length ? <ul className="grid gap-2">
          {queue.map((item) => <li key={item.id}>
            <ButtonLink variant={selected === item.id ? "primary" : "secondary"} aria-current={selected === item.id ? "true" : undefined}
              className="w-full flex-wrap justify-between gap-2 text-start" href={reportPath(item.id)}>
              <span>{t(`reasons.${item.reason}`)} · {item.letter ?? t("removedMember")}{item.country_code && ` · ${countryName(item.country_code)}`}</span>
              <span className="text-sm">{adminDate(item.created_at)}{item.total !== null && ` · ${t("reportCount", { count: item.total })}`}</span>
            </ButtonLink>
          </li>)}
        </ul> : <p>{t("noReports")}</p>}
      </Card>
      {selected && !detail && <Notice tone="error">{t("missingReport")}</Notice>}
      {detail && (
        <>
          <Card className="flex min-w-0 flex-col gap-4">
            <h2 className="text-2xl">{t(`reasons.${detail.reason}`)}</h2>
            <p className="text-text-muted">{t(`sources.${detail.source}`)} · {adminDate(detail.created_at)} · {t(`statusValues.${detail.status}`)}</p>
            {detail.details && <p className="whitespace-pre-wrap break-words">{detail.details}</p>}
            <h3 className="font-bold">{t("evidence")}</h3>
            {detail.transcript?.length ? (
              <>
                <Notice tone="info">{t("unverified")}</Notice>
                <ol className="grid min-w-0 gap-2">
                  {detail.transcript.map((line, index) => <li key={index} className="min-w-0 rounded-control bg-surface-soft p-3">
                    <strong>{t(line.own ? "reporter" : "reported")}</strong>
                    <p className="whitespace-pre-wrap break-words">{line.text}</p>
                  </li>)}
                </ol>
              </>
            ) : <p>{t("noEvidence")}</p>}
            {detail.note && <p className="whitespace-pre-wrap break-words"><strong>{t("note")}</strong> {detail.note}</p>}
            {detail.status === "open" && detail.reported?.id !== context.user.id && <ClubForm
              key={detail.id} member={detail.reported?.id} report={detail.id}
              operations={detail.reported ? ["dismiss", ...clubMemberOperations] : ["dismiss"]}
            />}
          </Card>
          <div className="grid min-w-0 gap-4 lg:grid-cols-2">
            {detail.reporter && <ClubMemberDetails member={detail.reporter} title={t("reporter")} />}
            {detail.reported && <ClubMemberDetails member={detail.reported} title={t("reported")} />}
          </div>
        </>
      )}
    </>
  );
}

export async function ClubAdminFlags({ context }: { context: AdminContext }) {
  const [t, data] = await Promise.all([getTranslations("adminClub"), getClubAdminFlags(context)]);
  if (!data) return <Notice tone="error">{t("unavailable")}</Notice>;
  return (
    <Card className="flex flex-col gap-4">
      <h2 className="text-2xl">{t("views.flagged")}</h2>
      <p className="text-text-muted">{t("flagReview")}</p>
      {data.length ? <ul className="grid gap-3">
        {data.map((entry) => <li key={entry.user_id} className="flex flex-wrap items-center justify-between gap-3 rounded-control bg-surface-soft p-3">
          <div className="flex min-w-0 flex-col gap-2">
            <strong>{entry.letter} · {countryName(entry.country_code) ?? t("unknown")}</strong>
            <ul className="flex flex-wrap gap-2">
              {entry.reasons.map((reason) => <li key={reason.kind}><Badge>{t(`flagReasons.${reason.kind}`)} · {reason.count}</Badge></li>)}
            </ul>
          </div>
          <ButtonLink href={`/admin/users/${entry.user_id}`} variant="surface">{t("openProfile")}</ButtonLink>
        </li>)}
      </ul> : <p>{t("noActivity")}</p>}
    </Card>
  );
}

export async function ClubAdminLeaderboard({ context, week }: { context: AdminContext; week: string | null }) {
  const [t, data] = await Promise.all([getTranslations("adminClub"), getClubAdminBoard(context, week)]);
  if (!data) return <Notice tone="error">{t("unavailable")}</Notice>;
  return (
    <>
      <Card className="flex flex-col gap-3">
        <h2 className="text-2xl">{t("views.leaderboard")}</h2>
        <nav className="flex flex-wrap gap-2" aria-label={t("weeks")}>
          <ButtonLink href={clubViewPath("leaderboard")} variant={data.live ? "primary" : "secondary"}
            aria-current={data.live ? "page" : undefined}>{t("liveWeek")}</ButtonLink>
          {data.weeks.map((past) => <ButtonLink key={past} href={`/admin/club?view=leaderboard&week=${past}`}
            variant={past === data.week ? "primary" : "secondary"} aria-current={past === data.week ? "page" : undefined}>{adminDate(past)}</ButtonLink>)}
        </nav>
      </Card>
      <Card className="flex flex-col gap-3">
        <h2 className="text-2xl">{t("weekOf", { date: adminDate(data.week) })}</h2>
        {data.entries.length ? <ol className="grid min-w-0 gap-3 lg:grid-cols-2">
          {data.entries.map((entry) => (
            <li key={entry.user_id} className="grid min-w-0 gap-3 rounded-control bg-surface-soft p-3" value={entry.rank}>
              <div className="flex flex-wrap items-center gap-2">
                <strong>{t("rank", { rank: entry.rank })} · {entry.letter} · {countryName(entry.country_code) ?? t("unknown")}</strong>
                <Badge>{t("keepCount", { count: entry.kept_count })}</Badge>
                {entry.badge && <Badge tone="success">{t("ringBadge")}</Badge>}
              </div>
              {entry.user_id !== context.user.id && <ClubForm key={`${data.week}:${entry.user_id}`} member={entry.user_id}
                week={week ?? undefined} operations={["remove-entry", "grant-badge", "remove-badge"]} />}
            </li>
          ))}
        </ol> : <p>{t("noActivity")}</p>}
      </Card>
    </>
  );
}

export async function ClubMembers({ context, page }: { context: AdminContext; page: number }) {
  const t = await getTranslations("adminClub");
  const start = (page - 1) * 24;
  const { data, error } = context.test ? { data: page === 1 ? [
    { user_id: "6c4617b9-4906-4cbb-b301-000000000001", letter: "A", country_code: "GB", joined_at: "2026-12-05T00:00:00Z" },
  ] : [], error: null } : await context.db.from("club_members").select("user_id,letter,country_code,joined_at")
    .order("joined_at", { ascending: false }).order("user_id").range(start, start + 24);
  if (error) throw error;
  return <section className="flex flex-col gap-4">
    <h2 className="text-2xl">{t("views.members")}</h2>
    {!data.length && <p>{t("emptyMembers")}</p>}
    <div className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
      {data.slice(0, 24).map(row => <ButtonLink key={row.user_id} variant="secondary" className="flex-wrap gap-2 py-3"
        href={"/admin/users/" + row.user_id + "?tab=club"}>
        {row.letter} · {countryName(row.country_code) ?? t("unknown")} · {adminDate(row.joined_at)}
      </ButtonLink>)}
    </div>
    <div className="flex flex-wrap gap-2">
      {page > 1 && <ButtonLink variant="secondary" href={"/admin/club?view=members&page=" + (page - 1)}>{t("previousMembers")}</ButtonLink>}
      {data.length > 24 && <ButtonLink variant="secondary" href={"/admin/club?view=members&page=" + (page + 1)}>{t("nextMembers")}</ButtonLink>}
    </div>
  </section>;
}

import { getTranslations } from "next-intl/server";
import { manageUser } from "@/app/actions/admin";
import { AdminActionForm } from "@/components/admin/AdminActionForm";
import { AdminDeleteUser } from "@/components/admin/AdminDeleteUser";
import { adminDate } from "@/components/admin/AdminOverview";
import { ClubMemberDetails } from "@/components/admin/ClubAdmin";
import { ButtonLink } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { TextLink } from "@/components/ui/TextLink";
import { canDeleteAdminUser, moveMonth, type AdminUserDetail } from "@/lib/admin/data";
import { getClubAdminMember } from "@/lib/admin/club";
import { adminUsersUrl, type AdminUserFilters } from "@/lib/admin/users-url";
import type { AdminContext } from "@/lib/auth/admin";
import { dayShift, localDay } from "@/lib/checkin/schedule";
import type { Checkin } from "@/lib/checkin/types";

async function CheckinCalendar({ rows, today, month: selected, historyUrl, Heading }: {
  rows: Checkin[]; today: string; month: string; historyUrl: (month: string) => string; Heading: "h2" | "h3";
}) {
  const t = await getTranslations();
  const first = selected + "-01";
  const month = new Date(first + "T00:00:00Z");
  const offset = (month.getUTCDay() + 6) % 7;
  const start = dayShift(first, -offset);
  const monthEnd = new Date(Date.UTC(month.getUTCFullYear(), month.getUTCMonth() + 1, 0)).getUTCDate();
  const count = Math.ceil((offset + monthEnd) / 7) * 7;
  const history = new Map(rows.map((row) => [row.local_date, row.status]));
  const weekdays = new Intl.DateTimeFormat("en", { weekday: "short", timeZone: "UTC" });
  const captions = Array.from({ length: 7 }, (_, index) => weekdays.format(new Date(Date.UTC(2026, 0, 5 + index))));
  const monthUrl = (delta: number) => historyUrl(moveMonth(selected, delta));
  const statuses = {
    pending: t("admin.user.pending"), missed: t("admin.user.missed"), paused: t("admin.users.paused"),
    checked_in: t("checkin.today.completed"),
  } as const;
  return (
    <Card className="flex flex-col gap-3">
      <Heading className="text-2xl">{t("admin.user.history")}</Heading>
      <p className="text-text-muted">{new Intl.DateTimeFormat("en", { month: "long", year: "numeric", timeZone: "UTC" }).format(month)}</p>
      <div aria-hidden="true" className="grid grid-cols-7 gap-1 text-center text-xs text-text-muted">
        {captions.map((caption) => <span key={caption}>{caption}</span>)}
      </div>
      <ol className="grid grid-cols-7 gap-1">
        {Array.from({ length: count }, (_, index) => {
          const value = dayShift(start, index);
          const date = new Date(value + "T00:00:00Z");
          const status = history.get(value);
          const inside = date.getUTCMonth() === month.getUTCMonth();
          return (
            <li key={value} aria-label={t("admin.user.dateStatus", {
              date: adminDate(value), status: status ? statuses[status] : t("checkin.today.absent"),
            })} aria-current={value === today ? "date" : undefined}
              className={`grid min-h-8 place-items-center rounded-tile p-1 text-sm tabular ${status === "checked_in" ? "bg-ok-soft text-ok-text" :
                status === "missed" ? "bg-alert-soft text-alert-text" : inside ? "bg-surface-soft" : "text-text-subtle"} ${value === today ? "rule-control border-text" : ""}`}>
              <span aria-hidden="true">{date.getUTCDate()}</span>
            </li>
          );
        })}
      </ol>
      <nav aria-label={t("admin.user.historyPages")} className="flex flex-wrap gap-3">
        <TextLink href={monthUrl(-1)}>{t("admin.user.previousMonth")}</TextLink>
        {selected < today.slice(0, 7) && <TextLink href={monthUrl(1)}>{t("admin.user.nextMonth")}</TextLink>}
      </nav>
    </Card>
  );
}

async function PushHistory({ context, user, Heading }: { context: AdminContext; user: string; Heading: "h2" | "h3" }) {
  const t = await getTranslations("admin.user");
  const { data, error } = context.test
    ? { data: [{ sent_at: context.now.toISOString(), kind: "ask", result: "accepted", display_result: "shown", error: null }], error: null }
    : await context.db.from("push_deliveries").select("sent_at,kind,result,error,display_result")
      .eq("user_id", user).order("sent_at", { ascending: false }).limit(20);
  type Label = keyof (typeof import("../../../messages/en.json"))["admin"]["user"]["delivery"];
  const label = (value: Label) => t(`delivery.${value}`);
  return <Card className="flex min-w-0 flex-col gap-3 lg:col-span-2">
    <Heading className="text-2xl">{t("pushLog")}</Heading>
    {error ? <p>{t("logUnavailable")}</p> : data?.length ? <ul className="flex flex-col gap-2">
      {data.map((row, i) => <li key={i} className="flex flex-wrap items-center justify-between gap-2 text-sm">
        <strong>{label(row.kind as Label)}</strong>
        <time dateTime={row.sent_at}>{t("pushTime", { time: new Date(row.sent_at).toISOString().slice(0, 19).replace("T", " ") })}</time>
        <span>{label(row.result as Label)}{row.display_result && " · " + label(row.display_result === "failed" ? "displayFailed" : row.display_result as Label)}
          {row.error && " · " + row.error}</span>
      </li>)}
    </ul> : <p>{t("noResult")}</p>}
  </Card>;
}

export async function AdminUserDetails({ context, detail, month, filters, club = false }: {
  context: AdminContext; detail: AdminUserDetail; month?: string; filters?: AdminUserFilters; club?: boolean;
}) {
  const { user, profile, people, checkins, alerts, subscriptions } = detail;
  const [t, canDelete, member] = await Promise.all([getTranslations(), canDeleteAdminUser(context, user), getClubAdminMember(context, user.id)]);
  const today = localDay(context.now, profile?.timezone ?? "UTC");
  const action = manageUser.bind(null, filters);
  const Heading = filters ? "h3" : "h2";
  const historyUrl = (selected: string) => filters
    ? adminUsersUrl(filters, { user: user.id, month: selected })
    : `/admin/users/${user.id}?month=${selected}`;
  return (
    <>
      <p className="text-text-muted">{user.email ?? t("admin.users.unset")} · {t("admin.users.joined")} {adminDate(user.joined_at)}</p>
      {member && <nav className="flex flex-wrap gap-2" aria-label={t("admin.profile")}>
        <ButtonLink href={"/admin/users/" + user.id} variant={!club ? "primary" : "secondary"} aria-current={!club ? "page" : undefined}>{t("admin.profile")}</ButtonLink>
        <ButtonLink href={"/admin/users/" + user.id + "?tab=club"} variant={club ? "primary" : "secondary"} aria-current={club ? "page" : undefined}>{t("adminClub.memberTitle")}</ButtonLink>
      </nav>}
      {club && member ? <ClubMemberDetails member={member} title={t("adminClub.memberTitle")} heading={Heading} canModerate /> :
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <Heading className="text-2xl">{t("admin.user.settings")}</Heading>
          {profile ? <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-text-muted">{t("admin.users.streak")}</dt><dd>{profile.current_streak ?? 0}</dd></div>
            <div><dt className="text-text-muted">{t("admin.best")}</dt><dd>{profile.best_streak ?? 0}</dd></div>
            <div><dt className="text-text-muted">{t("admin.users.timezone")}</dt><dd>{profile.timezone}</dd></div>
            <div><dt className="text-text-muted">{t("admin.user.schedule")}</dt><dd className="tabular">{profile.checkin_time.slice(0, 5)}</dd></div>
            <div><dt className="text-text-muted">{t("admin.user.reminder")}</dt><dd>{t("checkin.settings.minutesValue", { minutes: profile.reminder_after_minutes })}</dd></div>
            <div><dt className="text-text-muted">{t("admin.user.deadline")}</dt><dd>{t("checkin.settings.minutesValue", { minutes: profile.alert_after_minutes })}</dd></div>
            {profile.paused_until && <div><dt className="text-text-muted">{t("admin.user.pausedUntil")}</dt><dd>{adminDate(profile.paused_until)}</dd></div>}
          </dl> : <p>{t("admin.user.noProfile")}</p>}
        </Card>
        <Card className="flex flex-col gap-3">
          <Heading className="text-2xl">{t("admin.user.people")}</Heading>
          {people.length ? <ul className="flex flex-col gap-2">
            {people.map((person) => (
              <li key={person.id} className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0"><strong>{person.name}</strong><p className="text-sm text-text-muted">{person.email}</p></div>
                <Badge tone={person.status === "accepted" ? "success" : "neutral"}>{t(`checkin.people.${person.status}`)}</Badge>
              </li>
            ))}
          </ul> : <p>{t("admin.user.noResult")}</p>}
        </Card>
        <CheckinCalendar rows={checkins} today={today} month={month ?? today.slice(0, 7)} historyUrl={historyUrl} Heading={Heading} />
        <Card className="flex flex-col gap-3">
          <Heading className="text-2xl">{t("admin.user.alerts")}</Heading>
          {alerts.length ? <ul className="flex flex-col gap-2">
            {alerts.map((item) => (
              <li key={item.id} className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <strong>{item.person?.name ?? t("admin.users.unset")}</strong>
                  <p className="text-sm text-text-muted">{t(item.channel === "push" ? "admin.user.pushChannel" : "admin.user.emailChannel")}
                    {item.sent_at ? ` · ${adminDate(item.sent_at)}` : ""}</p>
                </div>
                <Badge tone={item.delivery_status === "sent" ? "success" : "neutral"}>{
                  t(item.delivery_status === "sent" ? "admin.user.sent" : item.delivery_status === "failed" ? "admin.user.failed" :
                    item.delivery_status === "skipped" ? "admin.user.skipped" : "admin.user.pending")
                }</Badge>
              </li>
            ))}
          </ul> : <p>{t("admin.user.noResult")}</p>}
        </Card>
        <Card className="flex flex-col gap-3">
          <Heading className="text-2xl">{t("admin.user.subscriptions")}</Heading>
          {subscriptions.length ? <ul className="flex flex-col gap-2">
            {subscriptions.map((device) => (
              <li key={device.id} className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <strong>{device.user_agent ?? t("admin.user.device")}</strong>
                  {device.last_success_at && <p className="text-sm text-text-muted">{t("admin.user.lastSuccess")} {adminDate(device.last_success_at)}</p>}
                </div>
                <Badge tone={device.failed_count ? "error" : "success"}>{t(device.failed_count ? "admin.user.failed" : "admin.user.working")}</Badge>
              </li>
            ))}
          </ul> : <p>{t("admin.user.noResult")}</p>}
        </Card>
        <Card className="flex flex-col gap-4">
          <Heading className="text-2xl">{t("admin.user.actions")}</Heading>
          {subscriptions.length > 0 && <AdminActionForm action={action} label={t("admin.user.test")} variant="secondary">
            <input type="hidden" name="user_id" value={user.id} /><input type="hidden" name="operation" value="test-push" />
          </AdminActionForm>}
          {profile && (
            <AdminActionForm action={action} label={t(profile.paused_until && profile.paused_until >= today ? "admin.user.resume" : "admin.user.pause")} variant="secondary">
              <input type="hidden" name="user_id" value={user.id} />
              {profile.paused_until && profile.paused_until >= today ? <input type="hidden" name="operation" value="resume" /> : (
                <>
                  <input type="hidden" name="operation" value="pause" />
                  <label htmlFor="admin-until" className="font-bold">{t("admin.user.pauseUntil")}</label>
                  <Input id="admin-until" name="until" type="date" min={today} defaultValue={today} required />
                </>
              )}
            </AdminActionForm>
          )}
          {canDelete && user.email && <AdminDeleteUser userId={user.id} email={user.email} action={action} />}
          <p className="text-sm text-text-muted">{t("admin.user.audit")}</p>
        </Card>
        <PushHistory context={context} user={user.id} Heading={Heading} />
      </div>}
      {filters && member && <ClubMemberDetails member={member} title={t("adminClub.memberTitle")} heading={Heading} canModerate={context.user.id !== user.id} />}
    </>
  );
}

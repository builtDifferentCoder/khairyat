import { getTranslations, setRequestLocale } from "next-intl/server";
import { notFound, redirect } from "next/navigation";
import { connection } from "next/server";
import { Suspense } from "react";
import { z } from "zod";
import { manageUser } from "@/app/actions/admin";
import { AdminActionForm } from "@/components/admin/AdminActionForm";
import { AdminFrame } from "@/components/admin/AdminFrame";
import { adminDate } from "@/components/admin/AdminOverview";
import { AppSkeleton } from "@/components/checkin/AppSkeleton";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Input } from "@/components/ui/Input";
import { TextLink } from "@/components/ui/TextLink";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getUserDetail, moveMonth } from "@/lib/admin/data";
import { getAdminContext } from "@/lib/auth/admin";
import { getSession } from "@/lib/auth/session";
import { dayShift, localDay } from "@/lib/checkin/schedule";
import type { Checkin } from "@/lib/checkin/types";

// HTML patterns use Unicode set mode. Match punctuation and every other character literally.
function emailPattern(email: string) {
  return Array.from(email, (character) => "\\u{" + character.codePointAt(0)!.toString(16) + "}").join("");
}

async function CheckinCalendar({ rows, today, month: selected, userId }: {
  rows: Checkin[]; today: string; month: string; userId: string;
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
  const monthUrl = (delta: number) => `/admin/users/${userId}?month=${moveMonth(selected, delta)}`;
  const statuses = {
    pending: t("admin.user.pending"), missed: t("admin.user.missed"), paused: t("admin.users.paused"),
    checked_in: t("checkin.today.completed"),
  } as const;
  return (
    <Card className="flex flex-col gap-3">
      <h2 className="text-2xl">{t("admin.user.history")}</h2>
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

async function Content({ params, searchParams }: Pick<PageProps<"/[locale]/admin/users/[id]">, "params" | "searchParams">) {
  await connection();
  const [session, input, query, t] = await Promise.all([getSession(), params, searchParams, getTranslations()]);
  if (!session) redirect("/admin");
  const context = await getAdminContext();
  if (!context || !z.uuid().safeParse(input.id).success) notFound();
  const selected = typeof query.month === "string" && /^20\d{2}-(0[1-9]|1[0-2])$/.test(query.month) ? query.month : undefined;
  const detail = await getUserDetail(context, input.id, selected);
  if (!detail) notFound();
  const { user, profile, people, checkins, alerts, subscriptions } = detail;
  const title = profile?.display_name || user.email || t("admin.users.anonymous");
  const today = localDay(context.now, profile?.timezone ?? "UTC");
  return (
    <AdminFrame active="users" title={title}>
      <TextLink data-primary-action href="/admin/users" className="self-start">{t("admin.user.back")}</TextLink>
      <p className="text-text-muted">{user.email ?? t("admin.users.unset")} · {t("admin.users.joined")} {adminDate(user.joined_at)}</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="flex flex-col gap-3">
          <h2 className="text-2xl">{t("admin.user.settings")}</h2>
          {profile ? <dl className="grid grid-cols-2 gap-3 text-sm">
            <div><dt className="text-text-muted">{t("admin.users.timezone")}</dt><dd>{profile.timezone}</dd></div>
            <div><dt className="text-text-muted">{t("admin.user.schedule")}</dt><dd className="tabular">{profile.checkin_time.slice(0, 5)}</dd></div>
            <div><dt className="text-text-muted">{t("admin.user.reminder")}</dt><dd>{t("checkin.settings.minutesValue", { minutes: profile.reminder_after_minutes })}</dd></div>
            <div><dt className="text-text-muted">{t("admin.user.deadline")}</dt><dd>{t("checkin.settings.minutesValue", { minutes: profile.alert_after_minutes })}</dd></div>
            {profile.paused_until && <div><dt className="text-text-muted">{t("admin.user.pausedUntil")}</dt><dd>{adminDate(profile.paused_until)}</dd></div>}
          </dl> : <p>{t("admin.user.noProfile")}</p>}
        </Card>
        <Card className="flex flex-col gap-3">
          <h2 className="text-2xl">{t("admin.user.people")}</h2>
          {people.length ? <ul className="flex flex-col gap-2">
            {people.map((person) => (
              <li key={person.id} className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0"><strong>{person.name}</strong><p className="text-sm text-text-muted">{person.email}</p></div>
                <Badge tone={person.status === "accepted" ? "success" : "neutral"}>{t(`checkin.people.${person.status}`)}</Badge>
              </li>
            ))}
          </ul> : <p>{t("admin.user.noResult")}</p>}
        </Card>
        <CheckinCalendar rows={checkins} today={today} month={selected ?? today.slice(0, 7)} userId={user.id} />
        <Card className="flex flex-col gap-3">
          <h2 className="text-2xl">{t("admin.user.alerts")}</h2>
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
          <h2 className="text-2xl">{t("admin.user.subscriptions")}</h2>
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
          <h2 className="text-2xl">{t("admin.user.actions")}</h2>
          {subscriptions.length > 0 && <AdminActionForm action={manageUser} label={t("admin.user.test")} variant="secondary">
            <input type="hidden" name="user_id" value={user.id} /><input type="hidden" name="operation" value="test-push" />
          </AdminActionForm>}
          {profile && (
            <AdminActionForm action={manageUser} label={t(profile.paused_until && profile.paused_until >= today ? "admin.user.resume" : "admin.user.pause")} variant="secondary">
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
          {user.email && context.user.id !== user.id && (
            <details className="rounded-card border border-border px-3">
              <summary className="min-h-control w-full py-3 font-bold text-alert-text">{t("admin.user.delete")}</summary>
              <div className="flex flex-col gap-3 pb-3">
                <p className="text-sm text-text-muted">{t("admin.user.deleteHint")}</p>
                <AdminActionForm action={manageUser} label={t("admin.user.delete")} variant="danger">
                  <input type="hidden" name="user_id" value={user.id} /><input type="hidden" name="operation" value="delete-user" />
                  <label htmlFor="admin-delete-confirm" className="font-bold">{t("admin.user.confirm")}</label>
                  <Input id="admin-delete-confirm" name="confirm" type="email" autoComplete="off" required pattern={emailPattern(user.email)} />
                </AdminActionForm>
              </div>
            </details>
          )}
          <p className="text-sm text-text-muted">{t("admin.user.audit")}</p>
        </Card>
      </div>
    </AdminFrame>
  );
}

export default function Page({ params, searchParams }: PageProps<"/[locale]/admin/users/[id]">) {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<AppSkeleton />}><Content params={params} searchParams={searchParams} /></Suspense>;
}

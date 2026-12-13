import { getTranslations } from "next-intl/server";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { RESEND_FREE_DAILY_LIMIT, type AdminOverview as Overview } from "@/lib/admin/data";
import { healthyHeartbeat } from "@/lib/monitoring/health";

export const adminDate = (value: string | Date) => new Intl.DateTimeFormat("en", {
  timeZone: "UTC", year: "numeric", month: "short", day: "numeric",
}).format(new Date(value));

const time = (value: string) => new Intl.DateTimeFormat("en-GB", {
  timeZone: "UTC", dateStyle: "medium", timeStyle: "short",
}).format(new Date(value)) + " UTC";

function Metrics({ title, items }: { title: string; items: readonly [string, number | string][] }) {
  return (
    <section className="flex flex-col gap-3">
      <h2 className="text-2xl">{title}</h2>
      <dl className="grid grid-cols-2 gap-3 md:grid-cols-3 lg:grid-cols-4">
        {items.map(([label, metric]) => (
          <div key={label} className="flex min-w-0 flex-col gap-2 rounded-card border border-border bg-surface p-4">
            <dt className="text-sm text-text-muted">{label}</dt>
            <dd className="font-display text-2xl font-heavy tabular">{metric}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

export async function AdminOverview({ data, now }: { data: Overview; now: Date }) {
  const t = await getTranslations("admin.overview");
  const max = Math.max(1, ...data.chart.map(({ count }) => count));
  const healthy = healthyHeartbeat(data.heartbeat, now);
  return (
    <>
      <Metrics title={t("users")} items={[
        [t("total"), data.total], [t("newToday"), data.new_today], [t("newWeek"), data.new_week],
        [t("newMonth"), data.new_month], [t("active"), data.active],
      ]} />
      <Card className="flex flex-col gap-4">
        <h2 className="text-xl">{t("newUsers")}</h2>
        <ul className="grid grid-cols-7 gap-2">
          {data.chart.map(({ day, count }) => (
            <li key={day} aria-label={t("chartLabel", { date: adminDate(day), count })} className="flex min-w-0 flex-col gap-1 text-center">
              <div aria-hidden="true" className="flex h-20 items-end rounded-tile bg-surface-soft">
                <span className="w-full rounded-tile bg-coral" style={{ blockSize: `${count / max * 100}%` }} />
              </div>
              <span aria-hidden="true" className="text-xs tabular">{count}</span>
              <time dateTime={day} aria-hidden="true" className="text-xs text-text-muted">{day.slice(-2)}</time>
            </li>
          ))}
        </ul>
      </Card>
      <Metrics title={t("checkins")} items={[
        [t("done"), data.done], [t("pending"), data.pending], [t("missed"), data.missed],
        [t("rate"), new Intl.NumberFormat("en", { style: "percent" }).format(data.checkin_rate / 100)],
      ]} />
      <Metrics title={t("people")} items={[
        [t("invited"), data.invited], [t("accepted"), data.accepted], [t("pushWorking"), data.push_working],
        [t("pushFailed"), data.push_failed], [t("paused"), data.paused], [t("alertsToday"), data.alerts_today],
        [t("alertsWeek"), data.alerts_week], [t("emails"), t("emailQuota", { count: data.emails_today, limit: RESEND_FREE_DAILY_LIMIT })],
      ]} />
      <Card className="flex flex-col gap-2">
        <div className="flex flex-wrap items-center gap-3">
          <h2 className="text-2xl">{t("scheduler")}</h2>
          <Badge tone={healthy ? "success" : "warning"}>{t(healthy ? "healthy" : "stale")}</Badge>
        </div>
        <p className="text-text-muted">{data.heartbeat
          ? <>{t("heartbeat")} <time dateTime={data.heartbeat}>{time(data.heartbeat)}</time></>
          : t("noHeartbeat")}</p>
      </Card>
    </>
  );
}

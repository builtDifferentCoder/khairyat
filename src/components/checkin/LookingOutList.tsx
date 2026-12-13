import { getTranslations } from "next-intl/server";
import { WatchAlertActions, WatchRequestActions } from "@/components/checkin/WatchActions";
import { LookingOutEmpty } from "@/components/checkin/LookingOutEmpty";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { displayTime } from "@/lib/checkin/schedule";
import type { WatchEntry } from "@/lib/checkin/types";

const tones = {
  checked: "success",
  waiting: "warning",
  missed: "error",
  paused: "neutral",
  notAsked: "neutral",
} as const;

const avatar = {
  checked: "bg-sun text-on-bright",
  waiting: "bg-surface-soft text-text",
  missed: "bg-alert-soft text-alert-text",
  paused: "bg-surface-soft text-text",
  notAsked: "bg-surface-soft text-text",
} as const;

async function WatchCard({ entry, timezone, heading: Heading }: { entry: WatchEntry; timezone: string; heading: "h2" | "h3" }) {
  const t = await getTranslations("checkin.lookingOut");
  const format = (value: string) => {
    const local = displayTime(value, timezone);
    const owner = entry.timezone;
    if (!owner || owner === timezone) return local;
    const time = displayTime(value, owner);
    const zone = owner.split("/").at(-1)?.replaceAll("_", " ") ?? owner;
    return t("otherZone", { local, time, zone });
  };
  let status: keyof typeof tones = "notAsked";
  let detail: string | undefined;
  if (entry.status === "checked_in" && entry.checked_in_at) {
    status = "checked";
    detail = t("checkedAt", { time: format(entry.checked_in_at) });
  } else if (entry.status === "missed" && entry.alert_at) {
    status = "missed";
    detail = t("missedAt", { time: format(entry.alert_at) });
  } else if (entry.paused || entry.status === "paused") {
    status = "paused";
  } else if (entry.asked_at && entry.alert_at) {
    status = "waiting";
    detail = t("waitingUntil", { asked: format(entry.asked_at), until: format(entry.alert_at) });
  }
  const needsAttention = status === "missed" && entry.checkin_id && !entry.resolved_at;
  return (
    <Card className="flex h-full min-w-0 flex-col gap-3 p-4">
      <div className="flex min-w-0 items-start gap-3">
        <span aria-hidden="true" className={`grid size-control shrink-0 place-items-center rounded-tile font-display text-xl font-heavy ${avatar[status]}`}>
          {Array.from(entry.name)[0]?.toUpperCase()}
        </span>
        <div className="min-w-0 flex-1 wrap-anywhere">
          <div className="flex flex-wrap items-start gap-x-2 gap-y-1">
            <Heading className="min-w-0 grow basis-auto font-sans text-lg font-bold">{entry.name}</Heading>
            <Badge data-clear-state={!needsAttention ? true : undefined} tone={tones[status]} className="whitespace-nowrap">{t(status)}</Badge>
          </div>
          {detail && <p className="text-sm text-text-muted">{detail}</p>}
        </div>
      </div>
      {status === "missed" && entry.checkin_id && (entry.resolved_at
        ? <p className="text-sm font-bold text-text-muted">{t("reached")}</p>
        : <WatchAlertActions id={entry.person_id} checkin={entry.checkin_id} phone={entry.phone} name={entry.name} />)}
    </Card>
  );
}

export async function LookingOutList({ entries, timezone, dashboard = false }: { entries: WatchEntry[]; timezone: string; dashboard?: boolean }) {
  const t = await getTranslations("checkin.lookingOut");
  const requests = entries.filter(({ request }) => request);
  const accepted = entries.filter(({ request }) => !request);
  const Heading = dashboard ? "h3" : "h2";
  if (!entries.length) return <LookingOutEmpty />;
  return (
    <div className="flex flex-col gap-4">
      {requests.length > 0 && (
        <section aria-labelledby="watch-requests" className="flex flex-col gap-2">
          <Heading id="watch-requests" className="font-sans text-lg font-bold">{t("requests")}</Heading>
          <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
            {requests.map(({ person_id, name }) => (
              <li key={person_id} className="rule-control flex min-w-0 flex-col justify-between gap-3 rounded-card border-border bg-bg-warm p-4">
                <p className="font-bold wrap-anywhere">{t("request", { name })}</p>
                <WatchRequestActions id={person_id} />
              </li>
            ))}
          </ul>
        </section>
      )}
      {accepted.length > 0 && (
        <ul className="grid gap-3 md:grid-cols-2 lg:grid-cols-3">
          {accepted.map((entry) => <li key={entry.person_id} className="min-w-0"><WatchCard entry={entry} timezone={timezone} heading={Heading} /></li>)}
        </ul>
      )}
    </div>
  );
}

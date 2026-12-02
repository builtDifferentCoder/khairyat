import type { StatusKind } from "@/components/ui/Status";
import type { Checkin, CheckinStatus } from "./types";

export const WEEKDAYS = ["sun", "mon", "tue", "wed", "thu", "fri", "sat"] as const;
export type Weekday = (typeof WEEKDAYS)[number];

/** Status word keys in messages (dashboard.status.*). */
export type StatusLabel = CheckinStatus | "none";

export const STATUS_KIND: Record<CheckinStatus, StatusKind> = {
  replied_ok: "ok",
  needs_help: "alert",
  missed: "alert",
  reminded: "warn",
  sent: "pending",
  scheduled: "pending",
};

export type DayCell = {
  /** Local date in the parent's timezone, "YYYY-MM-DD". */
  date: string;
  weekday: Weekday;
  status: StatusKind;
  label: StatusLabel;
  /** "HH:MM" in the parent's timezone, or null when there's nothing to show. */
  time: string | null;
};

function parts(at: Date | string, timeZone: string): Record<string, string> {
  const f = new Intl.DateTimeFormat("en-CA", {
    timeZone,
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hourCycle: "h23",
  });
  return Object.fromEntries(f.formatToParts(new Date(at)).map((p) => [p.type, p.value]));
}

/** "YYYY-MM-DD" in the given timezone. */
export function localDate(at: Date | string, timeZone: string): string {
  const p = parts(at, timeZone);
  return `${p.year}-${p.month}-${p.day}`;
}

/** "HH:MM" (24-hour) in the given timezone. */
export function localTime(at: Date | string, timeZone: string): string {
  const p = parts(at, timeZone);
  return `${p.hour}:${p.minute}`;
}

/** "YYYY-MM-DD HH:MM" in the given timezone: unambiguous in every language. */
export function localDateTime(at: Date | string, timeZone: string): string {
  return `${localDate(at, timeZone)} ${localTime(at, timeZone)}`;
}

/** The last 7 local dates, oldest first, ending today in the parent's timezone. */
export function lastSevenDays(now: Date, timeZone: string): Array<{ date: string; weekday: Weekday }> {
  const [y, m, d] = localDate(now, timeZone).split("-").map(Number);
  return Array.from({ length: 7 }, (_, i) => {
    const day = new Date(Date.UTC(y, m - 1, d - (6 - i)));
    return { date: day.toISOString().slice(0, 10), weekday: WEEKDAYS[day.getUTCDay()] };
  });
}

/** The time that matters for each status: the reply, the send, or the scheduled time. */
function shownAt(c: Checkin): string {
  if ((c.status === "replied_ok" || c.status === "needs_help") && c.replied_at) return c.replied_at;
  if ((c.status === "sent" || c.status === "reminded") && c.sent_at) return c.sent_at;
  return c.scheduled_at;
}

function cell(date: string, weekday: Weekday, c: Checkin | undefined, timeZone: string): DayCell {
  if (!c) return { date, weekday, status: "pending", label: "none", time: null };
  return { date, weekday, status: STATUS_KIND[c.status], label: c.status, time: localTime(shownAt(c), timeZone) };
}

/** Latest check-in per local day. */
function byDay(checkins: ReadonlyArray<Checkin>, timeZone: string): Map<string, Checkin> {
  const map = new Map<string, Checkin>();
  for (const c of [...checkins].sort((a, b) => a.scheduled_at.localeCompare(b.scheduled_at))) {
    map.set(localDate(c.scheduled_at, timeZone), c);
  }
  return map;
}

export type Week = { days: DayCell[]; replied: number; total: number };

/** The week grid: one cell per day, plus "replied / days with a check-in". */
export function buildWeek(checkins: ReadonlyArray<Checkin>, now: Date, timeZone: string): Week {
  const map = byDay(checkins, timeZone);
  const days = lastSevenDays(now, timeZone).map(({ date, weekday }) => cell(date, weekday, map.get(date), timeZone));
  const withCheckin = days.filter((d) => d.label !== "none");
  return { days, replied: withCheckin.filter((d) => d.label === "replied_ok").length, total: withCheckin.length };
}

/** Today's line. Without a check-in yet it shows the next check-in time. */
export function todayStatus(
  checkins: ReadonlyArray<Checkin>,
  now: Date,
  timeZone: string,
  checkinTime: string,
): DayCell {
  const today = lastSevenDays(now, timeZone)[6];
  const c = byDay(checkins, timeZone).get(today.date);
  if (!c) return { ...today, status: "pending", label: "scheduled", time: checkinTime };
  return cell(today.date, today.weekday, c, timeZone);
}

import { Temporal } from "@js-temporal/polyfill";
import type { Checkin, Profile } from "./types";

export function localDay(now: Date, zone: string) {
  return Temporal.Instant.fromEpochMilliseconds(now.getTime()).toZonedDateTimeISO(zone).toPlainDate().toString();
}

export function scheduleForDay(day: string, profile: Profile) {
  const ask = Temporal.PlainDateTime.from(`${day}T${profile.checkin_time}`)
    .toZonedDateTime(profile.timezone, { disambiguation: "later" }).toInstant();
  return {
    local_date: day,
    ask_at: ask.toString(),
    remind_at: ask.add({ minutes: profile.reminder_after_minutes }).toString(),
    alert_at: ask.add({ minutes: profile.alert_after_minutes }).toString(),
  };
}

export function streak(rows: readonly Checkin[], today: string) {
  const days = new Set(rows.filter((row) => row.status === "checked_in").map((row) => row.local_date));
  let cursor = Temporal.PlainDate.from(today);
  if (!days.has(today)) cursor = cursor.subtract({ days: 1 });
  let count = 0;
  while (days.has(cursor.toString())) {
    count += 1;
    cursor = cursor.subtract({ days: 1 });
  }
  return count;
}

export function displayTime(value: string, timezone: string) {
  return new Intl.DateTimeFormat("en-GB", { timeZone: timezone, hour: "2-digit", minute: "2-digit" }).format(new Date(value));
}

export function dayShift(day: string, days: number) {
  return Temporal.PlainDate.from(day).add({ days }).toString();
}

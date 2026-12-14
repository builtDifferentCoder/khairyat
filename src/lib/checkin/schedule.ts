import { Temporal } from "@js-temporal/polyfill";
import type { CheckinDay, Profile } from "./types";

export function localDay(now: Date, zone: string) {
  return Temporal.Instant.fromEpochMilliseconds(now.getTime()).toZonedDateTimeISO(zone).toPlainDate().toString();
}

export function localGreeting(now: Date, timezone: string) {
  const hour = Temporal.Instant.fromEpochMilliseconds(now.getTime()).toZonedDateTimeISO(timezone).hour;
  if (hour >= 5 && hour < 12) return "greetingMorning";
  if (hour >= 12 && hour < 17) return "greetingAfternoon";
  return "greetingEvening";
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

export function streak(rows: readonly CheckinDay[], today: string) {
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

export function nextSchedule(day: string, profile: Profile) {
  const lastDay = profile.paused_until && profile.paused_until > day ? profile.paused_until : day;
  return scheduleForDay(dayShift(lastDay, 1), profile);
}

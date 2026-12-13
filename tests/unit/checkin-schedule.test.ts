import { afterEach, describe, expect, it, vi } from "vitest";
import { localDay, localGreeting, nextSchedule, scheduleForDay } from "@/lib/checkin/schedule";
import { scheduleFields } from "@/lib/checkin/validation";
import type { Profile } from "@/lib/checkin/types";

const profile: Profile = {
  user_id: "person", display_name: "Alex", timezone: "Europe/London", checkin_time: "09:00",
  reminder_after_minutes: 75, alert_after_minutes: 120, paused_until: null,
};

describe("daily check-in scheduling", () => {
  afterEach(() => vi.useRealTimers());
  it.each([
    ["Europe/London", "2026-03-28", "2026-03-28T09:00:00Z"],
    ["Europe/London", "2026-03-29", "2026-03-29T08:00:00Z"],
    ["Europe/London", "2026-10-25", "2026-10-25T09:00:00Z"],
    ["America/New_York", "2026-03-08", "2026-03-08T13:00:00Z"],
    ["America/New_York", "2026-11-01", "2026-11-01T14:00:00Z"],
    ["Asia/Dubai", "2026-12-12", "2026-12-12T05:00:00Z"],
    ["Australia/Sydney", "2026-12-12", "2026-12-11T22:00:00Z"],
    ["Australia/Sydney", "2026-04-05", "2026-04-04T23:00:00Z"],
  ])("resolves %s on %s", (timezone, date, ask_at) => {
    const schedule = scheduleForDay(date, { ...profile, timezone });
    expect(schedule.ask_at).toBe(ask_at);
    expect(Date.parse(schedule.remind_at) - Date.parse(schedule.ask_at)).toBe(75 * 60_000);
    expect(Date.parse(schedule.alert_at) - Date.parse(schedule.ask_at)).toBe(2 * 60 * 60_000);
  });

  it("handles a nonexistent or repeated local time", () => {
    expect(scheduleForDay("2026-03-29", { ...profile, checkin_time: "01:30" }).ask_at).toBe("2026-03-29T01:30:00Z");
    expect(scheduleForDay("2026-10-25", { ...profile, checkin_time: "01:30" }).ask_at).toBe("2026-10-25T01:30:00Z");
    expect(scheduleForDay("2026-11-01", { ...profile, timezone: "America/New_York", checkin_time: "01:30" }).ask_at)
      .toBe("2026-11-01T06:30:00Z");
    expect(scheduleForDay("2026-10-04", { ...profile, timezone: "Australia/Sydney", checkin_time: "02:30" }).ask_at)
      .toBe("2026-10-03T16:30:00Z");
  });

  it("uses the current local day after a timezone change across midnight", () => {
    const time = new Date("2026-12-12T00:15:00Z");
    expect(localDay(time, "Europe/London")).toBe("2026-12-12");
    expect(localDay(time, "America/New_York")).toBe("2026-12-11");
  });

  it.each([
    ["23:59", "greetingEvening"], ["04:59", "greetingEvening"],
    ["05:00", "greetingMorning"], ["11:59", "greetingMorning"],
    ["12:00", "greetingAfternoon"], ["16:59", "greetingAfternoon"],
    ["17:00", "greetingEvening"], ["23:30", "greetingEvening"],
  ])("greets according to local time %s", (clock, greeting) => {
    expect(localGreeting(new Date(`2026-12-12T${clock}:00+05:00`), "Asia/Karachi")).toBe(greeting);
  });

  it("finds the next ask after a pause using its local date and offset", () => {
    expect(nextSchedule("2026-03-27", { ...profile, paused_until: "2026-03-28" }).ask_at)
      .toBe("2026-03-29T08:00:00Z");
  });

  it("recalculates the remaining morning schedule when a person changes timezone mid-day", () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-03-29T10:00:00Z"));
    const time = new Date();
    const edited = { ...profile, timezone: "America/New_York" };
    const before = scheduleForDay(localDay(time, profile.timezone), profile);
    const after = scheduleForDay(localDay(time, edited.timezone), edited);
    expect(before.local_date).toBe(after.local_date);
    expect(Date.parse(before.alert_at)).toBe(Date.now());
    expect(after.ask_at).toBe("2026-03-29T13:00:00Z");
    expect(after.alert_at).toBe("2026-03-29T15:00:00Z");
  });

  it("rejects invalid zones and an alert before the reminder", () => {
    expect(scheduleFields.safeParse({ ...profile, timezone: "Not/A_Zone" }).success).toBe(false);
    expect(scheduleFields.safeParse({ ...profile, alert_after_minutes: 70 }).success).toBe(false);
  });
});

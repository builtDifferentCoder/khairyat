import { describe, expect, it } from "vitest";
import { buildWeek, lastSevenDays, localDateTime, localTime, todayStatus } from "@/lib/dashboard/status";
import type { Checkin, CheckinStatus } from "@/lib/dashboard/types";

const TZ = "Asia/Karachi"; // UTC+5
const now = new Date("2026-12-02T10:30:00Z"); // Wed 15:30 in Karachi

function checkin(scheduledUtc: string, status: CheckinStatus, extra: Partial<Checkin> = {}): Checkin {
  return { id: scheduledUtc, parent_id: "p1", scheduled_at: scheduledUtc, sent_at: scheduledUtc, status, replied_at: null, ...extra };
}

describe("time helpers", () => {
  it("formats in the parent's timezone, 24-hour, Latin digits", () => {
    expect(localTime("2026-12-02T04:12:00Z", TZ)).toBe("09:12");
    expect(localDateTime("2026-12-01T20:00:00Z", TZ)).toBe("2026-12-02 01:00");
  });

  it("lists the last 7 local days, oldest first, ending today", () => {
    const days = lastSevenDays(now, TZ);
    expect(days.map((d) => d.date)).toEqual([
      "2026-11-26",
      "2026-11-27",
      "2026-11-28",
      "2026-11-29",
      "2026-11-30",
      "2026-12-01",
      "2026-12-02",
    ]);
    expect(days.map((d) => d.weekday)).toEqual(["thu", "fri", "sat", "sun", "mon", "tue", "wed"]);
  });

  it("uses the parent's date, not UTC's, near midnight", () => {
    // 20:30 UTC on Dec 1 is already Dec 2 in Karachi.
    expect(lastSevenDays(new Date("2026-12-01T20:30:00Z"), TZ)[6].date).toBe("2026-12-02");
  });
});

describe("todayStatus", () => {
  it("before any check-in today, shows the next check-in time", () => {
    expect(todayStatus([], now, TZ, "09:00")).toMatchObject({ status: "pending", label: "scheduled", time: "09:00" });
  });

  it("shows a reply with the reply time", () => {
    const c = checkin("2026-12-02T04:00:00Z", "replied_ok", { replied_at: "2026-12-02T04:12:00Z" });
    expect(todayStatus([c], now, TZ, "09:00")).toMatchObject({ status: "ok", label: "replied_ok", time: "09:12" });
  });

  it.each([
    ["needs_help", "alert"],
    ["missed", "alert"],
    ["reminded", "warn"],
    ["sent", "pending"],
  ] as const)("maps %s to a %s dot", (status, kind) => {
    const c = checkin("2026-12-02T04:00:00Z", status, { replied_at: "2026-12-02T05:00:00Z" });
    expect(todayStatus([c], now, TZ, "09:00")).toMatchObject({ status: kind, label: status });
  });
});

describe("buildWeek", () => {
  it("fills 7 cells, counts replies and days with a check-in", () => {
    const week = buildWeek(
      [
        checkin("2026-11-30T04:00:00Z", "replied_ok", { replied_at: "2026-11-30T04:04:00Z" }),
        checkin("2026-12-01T04:00:00Z", "missed"),
        checkin("2026-12-02T04:00:00Z", "replied_ok", { replied_at: "2026-12-02T04:20:00Z" }),
        // Too old for the grid:
        checkin("2026-11-20T04:00:00Z", "replied_ok"),
      ],
      now,
      TZ,
    );
    expect(week.days).toHaveLength(7);
    expect(week.days.map((d) => d.label)).toEqual(["none", "none", "none", "none", "replied_ok", "missed", "replied_ok"]);
    expect(week.days[4].time).toBe("09:04");
    expect(week.days[0]).toMatchObject({ status: "pending", time: null });
    expect(week).toMatchObject({ replied: 2, total: 3 });
  });

  it("with no history, total is 0", () => {
    expect(buildWeek([], now, TZ)).toMatchObject({ replied: 0, total: 0 });
  });
});

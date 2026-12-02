import { afterEach, describe, expect, it, vi } from "vitest";
import { MINUTE, nextEscalation, scheduledToday, type EngineCheckin } from "@/lib/whatsapp/escalation";

const time = "2026-12-02T04:00:00.000Z";
const parent = { active: true, reminder_after_min: 120, alert_after_min: 240, backup_after_min: 300 };
const row: EngineCheckin = { id: "1", parent_id: "2", scheduled_at: time, status: "scheduled", sent_at: null, replied_at: null, wa_planned: [] };
const at = (minutes: number) => new Date(Date.parse(time) + minutes * MINUTE);

afterEach(() => vi.useRealTimers());

describe("local schedule", () => {
  it.each([
    ["Asia/Karachi", "2026-12-02T00:00:00Z", "09:00", "2026-12-02T04:00:00.000Z"],
    ["Asia/Dubai", "2026-12-01T21:00:00Z", "09:00", "2026-12-02T05:00:00.000Z"],
    ["Europe/London", "2026-03-28T08:00:00Z", "09:00", "2026-03-28T09:00:00.000Z"],
    ["Europe/London", "2026-03-29T08:00:00Z", "09:00", "2026-03-29T08:00:00.000Z"],
    ["Europe/London", "2026-03-29T00:00:00Z", "01:30", "2026-03-29T01:30:00.000Z"],
    ["Europe/London", "2026-10-25T06:00:00Z", "01:30", "2026-10-25T00:30:00.000Z"],
  ])("schedules %s on %s at %s", (zone, now, local, expected) => {
    vi.useFakeTimers({ now: new Date(now) });
    expect(scheduledToday(new Date(), zone, local).toISOString()).toBe(expected);
  });
});

describe("escalation", () => {
  it("moves through each default threshold exactly once", () => {
    expect(nextEscalation(row, parent, [], at(-1))).toBe("wait");
    expect(nextEscalation(row, parent, [], at(0))).toBe("checkin");
    const sent: EngineCheckin = { ...row, status: "sent", wa_planned: ["checkin"] };
    expect(nextEscalation(sent, parent, [], at(119))).toBe("wait");
    expect(nextEscalation(sent, parent, [], at(120))).toBe("reminder");
    const reminded: EngineCheckin = { ...row, status: "reminded", wa_planned: ["checkin", "reminder"] };
    expect(nextEscalation(reminded, parent, [], at(239))).toBe("wait");
    expect(nextEscalation(reminded, parent, [], at(240))).toBe("missed");
    const missed: EngineCheckin = { ...row, status: "missed", wa_planned: ["checkin", "reminder", "missed"] };
    expect(nextEscalation(missed, parent, [], at(299))).toBe("wait");
    expect(nextEscalation(missed, parent, [], at(300))).toBe("backup");
    expect(nextEscalation({ ...missed, wa_planned: [...missed.wa_planned, "backup"] }, parent, [], at(301))).toBe("stop");
  });

  it("prioritizes need help, stops on any acknowledgement or fine reply, and ignores inactive parents", () => {
    const help: EngineCheckin = { ...row, status: "needs_help" };
    expect(nextEscalation(help, parent, [], at(2))).toBe("help");
    expect(nextEscalation(help, parent, [null, time], at(2))).toBe("stop");
    expect(nextEscalation({ ...help, wa_planned: ["help"] }, parent, [], at(360))).toBe("stop");
    expect(nextEscalation({ ...row, status: "replied_ok" }, parent, [], at(300))).toBe("stop");
    expect(nextEscalation(row, { ...parent, active: false }, [], at(300))).toBe("stop");
  });

  it("uses custom timings and skips obsolete messages after an outage", () => {
    const custom = { ...parent, reminder_after_min: 20, alert_after_min: 30, backup_after_min: 40 };
    expect(nextEscalation({ ...row, status: "sent" }, custom, [], at(20))).toBe("reminder");
    expect(nextEscalation(row, custom, [], at(31))).toBe("stop");
    expect(nextEscalation({ ...row, status: "sent" }, custom, [], at(31))).toBe("missed");
    expect(nextEscalation(row, custom, [], at(1440))).toBe("stop");
  });
});

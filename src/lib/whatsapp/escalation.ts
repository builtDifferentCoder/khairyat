import { localDate, localTime } from "@/lib/dashboard/status";
import type { Checkin, Parent } from "@/lib/dashboard/types";

export type Stage = "checkin" | "reminder" | "missed" | "help" | "backup";
export type EngineCheckin = Checkin & { wa_planned: Stage[] };
export const MINUTE = 60_000;
export const DAY = 1_440 * MINUTE;

/** Interpret the wall time using the earlier occurrence at a fold and move forward by the gap in spring. */
export function scheduledToday(now: Date, timezone: string, time = "09:00") {
  const wall = `${localDate(now, timezone)}T${time.slice(0, 5)}`;
  const target = Date.parse(`${wall}:00Z`);
  const offsetAt = (timestamp: number) => {
    const at = new Date(timestamp);
    return Date.parse(`${localDate(at, timezone)}T${localTime(at, timezone)}:00Z`) - timestamp;
  };
  const candidates = [...new Set([target - offsetAt(target - DAY), target - offsetAt(target + DAY)])].sort((a, b) => a - b);
  const match = candidates.find((timestamp) => {
    const at = new Date(timestamp);
    return `${localDate(at, timezone)}T${localTime(at, timezone)}` === wall;
  });
  return new Date(match ?? candidates[candidates.length - 1]);
}

type Settings = Pick<Parent, "active" | "reminder_after_min" | "alert_after_min" | "backup_after_min">;
export type EscalationAction = Stage | "stop" | "wait";

export function nextEscalation(checkin: EngineCheckin, parent: Settings, acks: ReadonlyArray<string | null>, now: Date): EscalationAction {
  if (!parent.active || acks.some(Boolean) || checkin.status === "replied_ok") return "stop";
  const planned = checkin.wa_planned;
  if (checkin.status === "needs_help") return planned.includes("help") ? "stop" : "help";

  const elapsed = now.getTime() - Date.parse(checkin.scheduled_at);
  if (elapsed < 0) return "wait";
  if (elapsed >= DAY) return "stop";
  if (elapsed >= parent.alert_after_min * MINUTE) {
    if (checkin.status === "scheduled" && !planned.includes("checkin")) return "stop";
    if (!planned.includes("missed")) return "missed";
    if (elapsed >= parent.backup_after_min * MINUTE) return planned.includes("backup") ? "stop" : "backup";
    return "wait";
  }
  if (!planned.includes("checkin") && checkin.status === "scheduled") return "checkin";
  if (elapsed >= parent.reminder_after_min * MINUTE && !planned.includes("reminder") && checkin.status !== "reminded") return "reminder";
  return "wait";
}

import { dayShift, localDay } from "./schedule";
import type { WatchEntry } from "./types";

export type FeedRow = {
  id: string; kind: string; body: string; url: string; created_at: string; read_at: string | null;
};
export type Cursor = Pick<FeedRow, "created_at" | "id">;

export function groupDay(timestamp: string, now: Date, zone: string) {
  const day = localDay(new Date(timestamp), zone);
  const today = localDay(now, zone);
  return day === today ? "today" : day === dayShift(today, -1) ? "yesterday" : "earlier";
}

export function needsReach(entry: WatchEntry) {
  return entry.status === "missed" && !entry.resolved_at && !!entry.checkin_id && !entry.paused;
}

export function badgeCount(unread: number, requests: number, alerts: number, pending: boolean) {
  return unread + requests + alerts + Number(pending);
}

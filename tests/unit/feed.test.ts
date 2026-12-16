import {expect, it} from "vitest";
import {badgeCount, groupDay, needsReach} from "@/lib/checkin/feed-model";
import type {WatchEntry} from "@/lib/checkin/types";

it("groups by local calendar date across DST and midnight", () => {
  const now = new Date("2026-03-29T23:15Z");
  const stamp = "2026-03-29T17:00Z";
  expect(groupDay(stamp,now,"Europe/London")).toBe("yesterday");
  expect(groupDay(stamp,now,"Asia/Karachi")).toBe("yesterday");
  expect(groupDay(stamp,now,"America/New_York")).toBe("today");
  expect(groupDay("2026-03-28T22:00Z",now,"Europe/London")).toBe("earlier");
});

it("adds pending actions once and drops resolved alerts for every watcher", () => {
  const entry = {status:"missed", checkin_id:"a"} as WatchEntry;
  expect(needsReach(entry)).toBe(true);
  expect(needsReach({...entry,resolved_at:"2026-03-28T22:00Z"})).toBe(false);
  expect(badgeCount(2,1,1,true)).toBe(5);
});

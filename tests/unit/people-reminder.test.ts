import { expect, it } from "vitest";
import { reminderCookie, reminderLifetime, showReminder } from "@/lib/checkin/people-reminder";

it("warns until someone has accepted, even if all five invites have been sent", () => {
  expect(showReminder([], false)).toBe(true);
  expect(showReminder(Array(5).fill({ status: "invited" }), false)).toBe(true);
  expect(showReminder([{ status: "declined" }, { status: "accepted" }], false)).toBe(false);
});

it("scopes the seven-day dismissal to the current account", () => {
  expect(showReminder([], true)).toBe(false);
  expect(reminderLifetime).toBe(604800);
  expect(reminderCookie("first")).not.toBe(reminderCookie("second"));
  expect(reminderCookie("first")).not.toContain("first");
});

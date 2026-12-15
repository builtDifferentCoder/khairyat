import { createHash } from "node:crypto";

export const reminderLifetime = 7 * 24 * 60 * 60;

export function reminderCookie(userId: string) {
  return "khairyat-people-" + createHash("sha256").update(userId).digest("hex").slice(0, 24);
}

export function showReminder(people: readonly { status: string }[], dismissed: boolean) {
  return !dismissed && !people.some(person => person.status === "accepted");
}

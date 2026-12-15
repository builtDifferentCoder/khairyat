"use server";

import { refresh } from "next/cache";
import { z } from "zod";
import { getAppContext } from "@/lib/checkin/store";

export type WatchActionResult = { status: "idle" | "unavailable" | "saved" };

export async function addBack(person: string): Promise<"sent" | "added" | "full" | "unavailable"> {
  if (!z.uuid().safeParse(person).success) return "unavailable";
  try {
    const app = await getAppContext();
    if (!app?.session.user.emailVerified) return "unavailable";
    const status = await app.store.addBack(person);
    if (status === "sent" || status === "added") refresh();
    return status;
  } catch { return "unavailable"; }
}

export async function answerWatchRequest(person: string, _state: WatchActionResult, data: FormData): Promise<WatchActionResult> {
  const answer = z.enum(["accepted", "declined"]).safeParse(data.get("answer"));
  if (!z.uuid().safeParse(person).success || !answer.success) return { status: "unavailable" };
  try {
    const app = await getAppContext();
    if (!app?.session.user.emailVerified || !(await app.store.answerWatchRequest(person, answer.data))) {
      return { status: "unavailable" };
    }
  } catch {
    return { status: "unavailable" };
  }
  refresh();
  return { status: "saved" };
}

export async function resolveWatchAlert(person: string, _state: WatchActionResult, data: FormData): Promise<WatchActionResult> {
  const checkin = z.uuid().safeParse(data.get("checkin"));
  if (!z.uuid().safeParse(person).success || !checkin.success) return { status: "unavailable" };
  try {
    const app = await getAppContext();
    if (!app?.session.user.emailVerified || !(await app.store.resolveWatchAlert(person, checkin.data))) {
      return { status: "unavailable" };
    }
  } catch {
    return { status: "unavailable" };
  }
  refresh();
  return { status: "saved" };
}

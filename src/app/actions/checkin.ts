"use server";

import { headers } from "next/headers";
import { inviteAllowed } from "@/lib/auth/account-limits";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { refresh } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { ownerAccount } from "@/lib/auth/owner";
import { getAppContext } from "@/lib/checkin/store";
import { localDay } from "@/lib/checkin/schedule";
import { pauseField, personFields, scheduleFields } from "@/lib/checkin/validation";

export type Result = { status: "idle" | "invalid" | "unavailable" | "limit" | "sent" | "cooldown" | "saved" };

export async function saveSchedule(_state: Result, data: FormData): Promise<Result> {
  const parsed = scheduleFields.safeParse(Object.fromEntries(data));
  if (!parsed.success) return { status: "invalid" };
  try {
    const app = await getAppContext();
    if (!app) return { status: "unavailable" };
    await app.store.saveProfile(parsed.data);
  } catch {
    return { status: "unavailable" };
  }
  if (data.get("step") === "setup") redirect("/setup/notifications");
  refresh();
  return { status: "saved" };
}

export async function checkIn(_state: Result, data: FormData): Promise<Result> {
  const id = z.uuid().safeParse(data.get("id"));
  if (!id.success) return { status: "invalid" };
  try {
    const app = await getAppContext();
    if (!app) return { status: "unavailable" };
    const today = await app.store.today();
    if (today?.id !== id.data || !(await app.store.checkIn(id.data))) return { status: "unavailable" };
  } catch {
    return { status: "unavailable" };
  }
  refresh();
  return { status: "saved" };
}

export async function addPerson(_state: Result, data: FormData): Promise<Result> {
  const parsed = personFields.safeParse(Object.fromEntries(data));
  if (!parsed.success) return { status: "invalid" };
  try {
    const app = await getAppContext();
    if (!app || !(await app.store.profile())) return { status: "unavailable" };
    if (app.session.user.email === parsed.data.email) return { status: "invalid" };
    const active = (await app.store.people()).filter((person) => person.status === "accepted" || person.status === "invited");
    if (active.length >= 5 || active.some((person) => person.email === parsed.data.email)) return { status: "limit" };
    if (!app.test && !await inviteAllowed(createSupabaseAdminClient()!,await headers(),"send",app.session.user.id)) return {status:"cooldown"};
    await app.store.addPerson(parsed.data);
  } catch (error) {
    if (typeof error === "object" && error !== null && "code" in error && ["23514", "23505"].includes(String(error.code))) {
      return { status: "limit" };
    }
    return { status: "unavailable" };
  }
  redirect(data.get("step") === "setup" ? "/today" : "/people");
}

export async function changePerson(_state: Result, data: FormData): Promise<Result> {
  const id = z.uuid().safeParse(data.get("id"));
  const operation = z.enum(["resend", "remove"]).safeParse(data.get("operation"));
  if (!id.success || !operation.success) return { status: "invalid" };
  try {
    const app = await getAppContext();
    if (!app) return { status: "unavailable" };
    if (operation.data === "resend" && !app.test && !await inviteAllowed(createSupabaseAdminClient()!, await headers(), "send", app.session.user.id)) return { status: "cooldown" };
    if (!(await app.store.changeInvite(id.data, operation.data))) {
      return { status: operation.data === "resend" ? "cooldown" : "unavailable" };
    }
  } catch {
    return { status: "unavailable" };
  }
  refresh();
  return { status: operation.data === "resend" ? "sent" : "saved" };
}

export async function changePause(_state: Result, data: FormData): Promise<Result> {
  const value = data.get("paused_until");
  const parsed = value ? pauseField.safeParse(value) : { success: true as const, data: null };
  if (!parsed.success) return { status: "invalid" };
  try {
    const app = await getAppContext();
    const profile = await app?.store.profile();
    if (!app || !profile) return { status: "unavailable" };
    if (parsed.data && parsed.data < localDay(app.now, profile.timezone)) return { status: "invalid" };
    await app.store.saveProfile({ paused_until: parsed.data });
  } catch {
    return { status: "unavailable" };
  }
  refresh();
  return { status: "saved" };
}

export async function sharePhone(_state: Result, data: FormData): Promise<Result> {
  const value = data.get("phone");
  if (typeof value !== "string" || value.length > 32) return { status: "invalid" };
  const phone = value.trim().replace(/[()\s-]/g, "");
  if (phone && !/^\+[1-9][0-9]{7,14}$/.test(phone)) return { status: "invalid" };
  try {
    const app = await getAppContext();
    if (!app) return { status: "unavailable" };
    await app.store.sharePhone(phone || null);
  } catch {
    return { status: "unavailable" };
  }
  refresh();
  return { status: "saved" };
}

export async function deleteMyAccount(_state: Result, data: FormData): Promise<Result> {
  try {
    const app = await getAppContext();
    if (!app || !data.get("username") || data.get("username") !== (await ownerAccount())?.username) return { status: "invalid" };
    await app.store.deleteAccount();
    await app.session.signOut().catch(() => {});
  } catch {
    return { status: "unavailable" };
  }
  redirect("/login?status=deleted");
}

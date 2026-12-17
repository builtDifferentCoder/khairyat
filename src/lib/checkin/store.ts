import { randomUUID } from "node:crypto";
import { headers } from "next/headers";
import { connection } from "next/server";
import type { SupabaseClient } from "@supabase/supabase-js";
import { cache } from "react";
import { getSession } from "@/lib/auth/session";
import { testAuthEnabled, testNow } from "@/lib/auth/test-mode";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { localDay, scheduleForDay } from "./schedule";
import type { Checkin, CheckinDay, Person, Profile, ProfileChanges, WatchEntry } from "./types";

type NewPerson = Pick<Person, "email" | "name" | "relationship">;
type Delivery = { person_id: string; sent_at: string };
export class PushEndpointConflict extends Error {}
export type Subscription = { endpoint: string; keys: { p256dh: string; auth: string }; userAgent?: string };
type Store = {
  profile(): Promise<Profile | null>;
  saveProfile(changes: ProfileChanges): Promise<Profile>;
  today(): Promise<Checkin | null>;
  history(limit: number): Promise<CheckinDay[]>;
  checkIn(id: string): Promise<Checkin | null>;
  alertedPeople(id: string): Promise<Delivery[]>;
  people(): Promise<Person[]>;
  addPerson(person: NewPerson): Promise<void>;
  changeInvite(id: string, operation: "resend" | "remove"): Promise<boolean>;
  addBack(id: string): Promise<"sent" | "added" | "full" | "unavailable">;
  watchList(): Promise<WatchEntry[]>;
  answerWatchRequest(id: string, answer: "accepted" | "declined"): Promise<boolean>;
  resolveWatchAlert(id: string, checkinId: string): Promise<boolean>;
  hasPush(): Promise<boolean>;
  subscribe(subscription: Subscription): Promise<void>;
  pushSubscription(endpoint: string): Promise<Omit<Subscription, "userAgent"> | null>;
  sharePhone(phone: string | null): Promise<void>;
  deleteAccount(): Promise<void>;
};

const inviteCooldown = 15 * 60_000;
const personColumns = "id,name,email,relationship,status,invited_at,contact_user_id";
const profileColumns = "user_id,display_name,timezone,checkin_time,reminder_after_minutes,alert_after_minutes,paused_until";

function queryData<T>(result: { data: T; error: unknown }): T {
  if (result.error) throw result.error;
  return result.data;
}

export function createAppStore(db: SupabaseClient, user: string, now: Date): Store {
  const nowIso = now.toISOString();
  return {
    async profile() {
      const base = `${profileColumns},shared_phone,setup_pending`;
      const result = await db.from("profiles").select(`${base},current_streak,best_streak,streak_updated_on`)
        .eq("user_id", user).is("deleted_at", null).maybeSingle();
      if (result.error?.code !== "42703") return queryData(result) as Profile | null;
      return queryData(await db.from("profiles").select(base)
        .eq("user_id", user).is("deleted_at", null).maybeSingle()) as Profile | null;
    },
    async saveProfile(changes) {
      return queryData(await db.rpc("khairyat_save_profile", { p_user: user, p_changes: changes, p_now: nowIso }));
    },
    async today() {
      const row = queryData(await db.rpc("khairyat_ensure_checkin", { p_user: user, p_now: nowIso }));
      return row?.id ? row : null;
    },
    async history(limit) {
      const rows = queryData(await db.from("checkins").select("id,local_date,status").eq("user_id", user)
        .order("local_date", { ascending: false }).limit(limit));
      return (rows ?? []) as CheckinDay[];
    },
    async checkIn(id) {
      const row = queryData(await db.rpc("khairyat_check_in", { p_user: user, p_id: id, p_now: nowIso }));
      return row?.id ? row : null;
    },
    async alertedPeople(id) {
      return queryData(await db.from("alerts").select("person_id,sent_at,checkins!inner(user_id)")
        .eq("checkin_id", id).eq("checkins.user_id", user).eq("delivery_status", "sent")
        .not("sent_at", "is", null).order("sent_at")) ?? [];
    },
    async people() {
      const result = await db.from("people").select("id,name,email,relationship,status,invited_at,contact_user_id,mail_id,delivery_status").eq("owner_id", user)
        .neq("status", "removed").order("invited_at", { ascending: true });
      if (result.error?.code === "42703") return queryData(await db.from("people").select(personColumns).eq("owner_id", user)
        .neq("status", "removed").order("invited_at", { ascending: true })) ?? [];
      return queryData(result) ?? [];
    },
    async addPerson(person) {
      queryData(await db.from("people").insert({ ...person, owner_id: user, invited_at: nowIso }));
    },
    async changeInvite(id, operation) {
      const update = operation === "remove"
        ? { status: "removed", invite_token_hash: null, contact_user_id: null }
        : { status: "invited", mail_id: null, delivery_status: null, invite_token_hash: null, invited_at: nowIso };
      let query = db.from("people").update(update).eq("owner_id", user).eq("id", id);
      query = operation === "remove" ? query.neq("status", "removed")
        : query.in("status", ["invited", "declined"]).lt("invited_at", new Date(now.getTime() - inviteCooldown).toISOString());
      if (operation === "resend") query = query.or("email.not.is.null,status.eq.invited");
      return Boolean(queryData(await query.select("id").maybeSingle()));
    },
    async addBack(id) {
      const result = await db.rpc("khairyat_add_back", { p_viewer: user, p_person: id });
      return queryData(result);
    },
    async watchList() {
      const params = { p_viewer: user, p_now: nowIso };
      let result = await db.rpc("khairyat_watch_cards", params);
      if (result.error?.code === "PGRST202") result = await db.rpc("khairyat_looking_out_for", params);
      // The application can deploy before the production migration is applied.
      if (result.error?.code === "PGRST202") return [];
      return (queryData(result) ?? []).map((item: WatchEntry) => ({ ...item, name: item.name.trim().split(/\s+/)[0] }));
    },
    async answerWatchRequest(id, answer) {
      return queryData(await db.rpc("khairyat_answer_watch_request", {
        p_viewer: user, p_person: id, p_answer: answer, p_now: nowIso,
      }));
    },
    async resolveWatchAlert(id, checkinId) {
      return queryData(await db.rpc("khairyat_resolve_watch_alert", {
        p_viewer: user, p_person: id, p_checkin: checkinId, p_now: nowIso,
      }));
    },
    async hasPush() {
      return Boolean(queryData(await db.from("push_subscriptions").select("id").eq("user_id", user)
        .eq("failed_count", 0).limit(1).maybeSingle()));
    },
    async subscribe(subscription) {
      const fields = { ...subscription.keys, user_agent: subscription.userAgent, failed_count: 0 };
      // Concurrent attempts may share an endpoint. Insert once, then refresh only this account's row.
      queryData(await db.from("push_subscriptions").upsert({ user_id: user, endpoint: subscription.endpoint, ...fields },
        { onConflict: "endpoint", ignoreDuplicates: true }));
      const updated = queryData(await db.from("push_subscriptions").update(fields).eq("endpoint", subscription.endpoint)
        .eq("user_id", user).select("id").maybeSingle());
      if (!updated) throw new PushEndpointConflict();
    },
    async pushSubscription(endpoint) {
      const row = queryData(await db.from("push_subscriptions").select("endpoint,p256dh,auth")
        .eq("endpoint", endpoint).eq("user_id", user).maybeSingle());
      return row ? { endpoint: row.endpoint, keys: { p256dh: row.p256dh, auth: row.auth } } : null;
    },
    async deleteAccount() {
      const { error } = await db.auth.admin.deleteUser(user);
      if (error) throw error;
    },
    async sharePhone(phone) {
      queryData(await db.from("profiles").update({ shared_phone: phone }).eq("user_id", user).is("deleted_at", null)
        .select("user_id").single());
    },
  };
}

type Memory = {
  profile: Profile | null; checkins: Checkin[]; people: Person[]; watch: WatchEntry[];
  hasPush: boolean; push?: Subscription; createdAt?: string;
};
const fixtureGlobal = globalThis as typeof globalThis & { khairyatCheckinTests?: Map<string, Memory> };

function fixture(id: string, now: Date): Memory {
  const data: Memory = { profile: null, checkins: [], people: [], watch: [], hasPush: false };
  if (!id.startsWith("test-audit-")) return data;
  data.profile = {
    user_id: id, display_name: "Alexandria Marguerite Fitzgerald Anderson", timezone: "Europe/London",
    checkin_time: "09:00", reminder_after_minutes: 75, alert_after_minutes: 120, paused_until: null,
  };
  data.people = ["Sara", "Bilal", "Zara", "Dina", "Alexandria Marguerite Fitzgerald Anderson"].map((name, index) => ({
    id: randomUUID(), name, email: `person-${index}@example.test`, relationship: index === 0 ? "Sister" : "Friend",
    delivery_status: index === 2 ? "sent" : index === 3 ? "delivered" : index === 4 ? "bounced" : null,
    status: index < 2 ? "accepted" : "invited", invited_at: "2026-12-11T08:00:00Z", contact_user_id: null,
  }));
  if (id.startsWith("test-audit-setup-") || id.startsWith("test-audit-add-")) data.people = [];
  if (id.startsWith("test-audit-people-alerts-off-")) data.people = data.people.slice(0, 2);
  if (id.startsWith("test-audit-today-solo-")) data.people = [];
  if (id.startsWith("test-audit-today-invited-")) data.people = data.people.slice(2);
  if (id.startsWith("test-audit-setup-time-")) data.profile = null;
  if (id.startsWith("test-audit-inbox-") || id.includes("-watching-") || id.includes("-reached-")) {
    if (id.includes("-return-")) data.people = data.people.slice(0, 2);
    const entry: WatchEntry = {
      person_id: randomUUID(), name: "Omar", request: true, timezone: null,
      paused: null, checkin_id: null, status: null, asked_at: null, alert_at: null,
      checked_in_at: null, resolved_at: null, phone: null,
    };
    const at = (minutes: number) => new Date(now.getTime() + minutes * 60_000).toISOString();
    const reached = id.includes("-reached-");
    data.watch = [
      entry,
      { ...entry, person_id: randomUUID(), name: "Mariam" },
      { ...entry, person_id: randomUUID(), name: "Zara", request: false, timezone: "Asia/Karachi",
        checkin_id: randomUUID(), status: "missed", alert_at: at(-5),
        resolved_at: reached ? at(-1) : null, phone: reached ? null : "+442079460000" },
      { ...entry, person_id: randomUUID(), name: "Bilal", reciprocal: "added", request: false, timezone: "America/Toronto",
        checkin_id: randomUUID(), status: "pending", asked_at: at(-10), alert_at: at(110) },
      { ...entry, person_id: randomUUID(), name: "Sara", reciprocal: "added", request: false, timezone: "Asia/Dubai",
        checkin_id: randomUUID(), status: "checked_in", checked_in_at: at(-30) },
      { ...entry, person_id: randomUUID(), name: "Dina", reciprocal: "sent", request: false, timezone: "Europe/London", paused: true },
      { ...entry, person_id: randomUUID(), name: "Alexandria Marguerite Fitzgerald Anderson",
        request: false, timezone: "Europe/London" },
    ];
  }
  if (id.startsWith("test-audit-inbox-") && !id.includes("-watching-")) {
    data.watch = id.includes("-empty-") ? [] : [data.watch[0], { ...data.watch[2], name: "Sara",
      alert_at: new Date(now.getTime() - 16 * 60000).toISOString() }];
    if (data.profile && id.includes("-empty-")) data.profile.paused_until = localDay(now, data.profile.timezone);
  }
  if (id.startsWith("test-audit-streaks-") && data.profile) {
    data.profile.current_streak = id.includes("-eternal-") ? 1000 : id.includes("-empty-") ? 0 : 12;
    data.profile.best_streak = data.profile.current_streak === 12 ? 21 : data.profile.current_streak;
  }
  if (data.profile && id.startsWith("test-audit-today-")) {
    const day = localDay(now, data.profile.timezone);
    if (id.startsWith("test-audit-today-tier-")) Object.assign(data.profile, { current_streak: 6, best_streak: 6 });
    if (id.startsWith("test-audit-today-paused-")) data.profile.paused_until = day;
    if (id.startsWith("test-audit-today-first-")) {
      data.profile.timezone = "Asia/Karachi";
      data.createdAt = now.toISOString();
      data.hasPush = true;
    }
    if (id.startsWith("test-audit-today-after-deadline-")) {
      data.profile.timezone = "Asia/Tokyo";
      data.hasPush = true;
      const schedule = scheduleForDay(localDay(now, data.profile.timezone), data.profile);
      data.checkins.push({
        ...schedule, id: randomUUID(), asked_at: schedule.ask_at, reminded_at: null,
        status: "checked_in", checked_in_at: new Date(Date.parse(schedule.ask_at) + 12 * 60_000).toISOString(),
      });
    }
    if (id.startsWith("test-audit-today-done-")) {
      data.hasPush = true;
      data.profile.current_streak = 12;
      data.profile.best_streak = 21;
      data.checkins.push({
        ...scheduleForDay(day, data.profile), id: randomUUID(), asked_at: null, reminded_at: null,
        status: "checked_in", checked_in_at: now.toISOString(),
      });
    }
    if (id.startsWith("test-audit-today-missed-")) {
      const schedule = scheduleForDay(day, { ...data.profile, checkin_time: "06:00" });
      data.checkins.push({
        ...schedule, id: randomUUID(), asked_at: schedule.ask_at, reminded_at: schedule.remind_at,
        status: "missed", checked_in_at: null,
      });
    }
  }
  return data;
}

function memoryStore(id: string, now: Date): Store {
  const map = (fixtureGlobal.khairyatCheckinTests ??= new Map<string, Memory>());
  if (!map.has(id)) map.set(id, fixture(id, now));
  const data = map.get(id)!;

  function ensureToday() {
    if (!data.profile) throw new Error("Profile required");
    const day = localDay(now, data.profile.timezone);
    const existing = data.checkins.find((row) => row.local_date === day);
    if (existing) return existing;
    const schedule = scheduleForDay(day, data.profile);
    if (data.createdAt) {
      const profileDay = localDay(new Date(data.createdAt), data.profile.timezone);
      if (profileDay > day || (profileDay === day && Date.parse(data.createdAt) >= Date.parse(schedule.alert_at))) return null;
    }
    const row: Checkin = {
      ...schedule, id: randomUUID(), asked_at: null, reminded_at: null,
      status: data.profile.paused_until && data.profile.paused_until >= day ? "paused" : "pending",
      checked_in_at: null,
    };
    data.checkins.push(row);
    return row;
  }

  return {
    async profile() { return data.profile; },
    async saveProfile(changes) {
      const previous = data.profile;
      data.createdAt ??= now.toISOString();
      data.profile = {
        user_id: id, display_name: "", timezone: "UTC", checkin_time: "09:00", reminder_after_minutes: 75,
        alert_after_minutes: 120, paused_until: null, ...previous, ...changes,
      };
      const day = localDay(now, data.profile.timezone);
      const previousRow = previous && data.checkins.find((row) => row.local_date === localDay(now, previous.timezone));
      if (previousRow && !data.checkins.some((row) => row.local_date === day)) previousRow.local_date = day;
      const row = ensureToday();
      if (row?.status === "pending" || row?.status === "paused") {
        const newTimes = scheduleForDay(day, data.profile);
        if (!row.asked_at) Object.assign(row, newTimes);
        row.status = data.profile.paused_until && data.profile.paused_until >= day ? "paused" : "pending";
      }
      return data.profile;
    },
    async today() { return ensureToday(); },
    async history(limit) { return data.checkins.toSorted((a, b) => b.local_date.localeCompare(a.local_date)).slice(0, limit); },
    async checkIn(checkinId) {
      const row = data.checkins.find((item) => item.id === checkinId);
      if (!row || row.status === "paused") return null;
      if (!row.checked_in_at && data.profile) {
        const days = now.getTime() < Date.parse(row.alert_at) ? (data.profile.current_streak ?? 0) + 1 : 0;
        Object.assign(data.profile, { current_streak: days, best_streak: Math.max(days, data.profile.best_streak ?? 0),
          streak_updated_on: row.local_date });
      }
      row.checked_in_at ??= now.toISOString();
      row.status = "checked_in";
      return row;
    },
    async alertedPeople(checkinId) {
      const row = data.checkins.find(({ id }) => id === checkinId);
      return row?.status === "missed" ? data.people.filter(({ status }) => status === "accepted")
        .map(({ id }) => ({ person_id: id, sent_at: row.alert_at })) : [];
    },
    async people() { return data.people.filter((person) => person.status !== "removed"); },
    async addPerson(person) {
      const active = data.people.filter(({ status }) => status === "accepted" || status === "invited");
      if (active.length >= 5 || active.some(({ email }) => email === person.email)) throw new Error("Invite limit");
      data.people.push({ ...person, id: randomUUID(), status: "invited", invited_at: now.toISOString(), contact_user_id: null });
    },
    async changeInvite(personId, operation) {
      const person = data.people.find(({ id }) => id === personId);
      if (!person || person.status === "removed") return false;
      if (operation === "remove") person.status = "removed";
      else {
        if (person.status === "accepted" || now.getTime() - Date.parse(person.invited_at ?? "") < inviteCooldown) return false;
        person.status = "invited";
        person.invited_at = now.toISOString();
      }
      return true;
    },
    async addBack(personId) {
      const card = data.watch.find(item => !item.request && item.person_id === personId);
      if (!card) return "unavailable";
      if (card.reciprocal) return card.reciprocal;
      if (data.people.filter(item => ["invited", "accepted"].includes(item.status)).length >= 5) return "full";
      data.people.push({ id: randomUUID(), name: card.name, status: "invited", email: null, relationship: null,
        invited_at: now.toISOString(), contact_user_id: personId });
      card.reciprocal = "sent";
      return "sent";
    },
    async watchList() { return data.watch; },
    async answerWatchRequest(personId, answer) {
      const entry = data.watch.find(({ person_id, request }) => person_id === personId && request);
      if (!entry) return false;
      if (answer === "accepted") Object.assign(entry, { request: false, alertsOff: true, timezone: "Europe/London" });
      else data.watch = data.watch.filter((item) => item !== entry);
      return true;
    },
    async resolveWatchAlert(personId, checkinId) {
      const entry = data.watch.find((item) => item.person_id === personId && item.checkin_id === checkinId);
      if (entry?.status !== "missed" || entry.resolved_at) return false;
      entry.resolved_at = now.toISOString();
      entry.phone = null;
      return true;
    },
    async hasPush() { return data.hasPush; },
    async subscribe(subscription) { data.hasPush = true; data.push = subscription; },
    async pushSubscription(endpoint) { return data.push?.endpoint === endpoint ? data.push : null; },
    async sharePhone(phone) { if (data.profile) data.profile.shared_phone = phone; },
    async deleteAccount() { map.delete(id); },
  };
}

export const getAppContext = cache(async () => {
  await connection();
  const session = await getSession();
  if (!session) return null;
  const host = (await headers()).get("host");
  const now = testNow(process.env, host) ?? new Date();
  if (testAuthEnabled(process.env, host)) return { session, now, store: memoryStore(session.user.id, now), test: true };
  const db = createSupabaseAdminClient();
  if (!db) throw new Error("Data store unavailable");
  return { session, now, store: createAppStore(db, session.user.id, now), test: false };
});

export const getWatchList = cache(async () => {
  const app = await getAppContext();
  return app?.session.user.emailVerified ? app.store.watchList() : [];
});

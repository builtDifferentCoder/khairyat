import { visibleEmail } from "@/lib/auth/account";
import type { AdminContext, AdminRole } from "@/lib/auth/admin";
import { TEST_ADMIN_EMAIL, TEST_STAFF_EMAIL, adminEmails } from "@/lib/auth/admin";
import type { Checkin, Person, Profile } from "@/lib/checkin/types";

export const pageSize = 12;
export const userSorts = ["joined", "name", "email", "timezone", "streak", "checkin", "people", "push", "status"] as const;
export type UserSort = (typeof userSorts)[number];
export const RESEND_FREE_DAILY_LIMIT = 100;

export type AdminOverview = {
  total: number; new_today: number; new_week: number; new_month: number; active: number;
  done: number; pending: number; missed: number; checkin_rate: number; alerts_today: number; alerts_week: number;
  invited: number; accepted: number; push_working: number; push_failed: number; paused: number; emails_today: number;
  heartbeat: string | null; chart: { day: string; count: number }[];
};

export type AdminUserRow = {
  id: string; email: string | null; name: string | null; timezone: string | null; joined_at: string;
  streak: number; last_checkin: string | null; people_count: number; push_enabled: boolean;
  status: "active" | "paused" | "setup";
};

export type AdminRecord = { email: string; role: AdminRole; from_environment: boolean };
type Alert = { id: string; channel: "push" | "email"; delivery_status: string; sent_at: string | null; person: { name: string } | null };
type Device = { id: string; user_agent: string | null; failed_count: number; last_success_at: string | null; created_at: string };

export type AdminUserDetail = {
  user: { id: string; email: string | null; joined_at: string };
  profile: Profile | null;
  people: Person[];
  checkins: Checkin[];
  alerts: Alert[];
  subscriptions: Device[];
};

function checked<T>({ data, error }: { data: T; error: unknown }): T {
  if (error) throw error;
  return data;
}

type Fixture = { users: AdminUserRow[]; admins: AdminRecord[]; pauseUntil: Map<string, string> };
const fixtures = globalThis as typeof globalThis & { khairyatAdminFixtures?: Map<string, Fixture> };
const sampleName = "Alexandria Marguerite Fitzgerald Anderson";
const joined = "2026-12-05T00:00:00Z";
const last = "2026-12-12T08:15:00Z";

export function adminFixture(context: Extract<AdminContext, { test: true }>): Fixture {
  const map = (fixtures.khairyatAdminFixtures ??= new Map<string, Fixture>());
  if (!map.has(context.testKey)) {
    map.set(context.testKey, {
      users: Array.from({ length: 18 }, (_, index): AdminUserRow => ({
        id: `6c4617b9-4906-4cbb-b301-${String(index + 1).padStart(12, "0")}`,
        email: index === 0 ? "alexandria.marguerite.fitzgerald.anderson@example.test" : `person-${index + 1}@example.test`,
        name: index === 0 ? sampleName : `Person ${index + 1}`,
        timezone: index % 2 === 0 ? "Europe/London" : "Asia/Dubai",
        joined_at: joined, streak: index % 7 + 1, last_checkin: last, people_count: Math.min(index + 1, 5),
        push_enabled: index % 3 !== 1, status: index % 5 === 3 ? "paused" : "active",
      })),
      admins: [
        { email: TEST_ADMIN_EMAIL, role: "owner", from_environment: true },
        { email: TEST_STAFF_EMAIL, role: "admin", from_environment: false },
      ],
      pauseUntil: new Map(),
    });
  }
  return map.get(context.testKey)!;
}

export async function getOverview(context: AdminContext): Promise<AdminOverview> {
  if (!context.test) {
    return checked(await context.db.rpc("khairyat_admin_overview", { p_now: context.now.toISOString() })) as AdminOverview;
  }
  const users = adminFixture(context).users;
  return {
    total: users.length, new_today: 4, new_week: 14, new_month: users.length, active: 11,
    done: 9, pending: 4, missed: 2, checkin_rate: 92, alerts_today: 3, alerts_week: 9, invited: 15,
    accepted: 38, push_working: 13, push_failed: 2, paused: users.filter(({ status }) => status === "paused").length,
    emails_today: 20, heartbeat: context.now.toISOString(),
    chart: [2, 3, 0, 1, 3, 1, 4].map((count, index) => ({
      day: new Date(context.now.getTime() - (6 - index) * 86_400_000).toISOString().slice(0, 10), count,
    })),
  };
}

export async function getUsers(context: AdminContext, search: string, sort: UserSort, page: number) {
  const offset = (page - 1) * pageSize;
  if (!context.test) {
    const rows = checked(await context.db.rpc("khairyat_admin_users", {
      p_search: search, p_sort: sort, p_offset: offset, p_limit: pageSize, p_now: context.now.toISOString(),
    })) as (AdminUserRow & { total: number })[];
    return { rows: rows.map(row => ({ ...row, email: visibleEmail(row.email) })), total: rows[0]?.total ?? 0 };
  }
  const needle = search.toLowerCase();
  const filtered = adminFixture(context).users.filter(({ email, name }) => !needle ||
    email?.toLowerCase().includes(needle) || name?.toLowerCase().includes(needle));
  const keys: Record<UserSort, keyof AdminUserRow> = {
    joined: "joined_at", name: "name", email: "email", timezone: "timezone", streak: "streak", checkin: "last_checkin",
    people: "people_count", push: "push_enabled", status: "status",
  };
  const descending = ["joined", "streak", "checkin", "people", "push"].includes(sort);
  const sorted = filtered.toSorted((a, b) => {
    const x = a[keys[sort]] ?? "";
    const y = b[keys[sort]] ?? "";
    return (descending ? -1 : 1) * (x < y ? -1 : x > y ? 1 : 0);
  });
  return { rows: sorted.slice(offset, offset + pageSize), total: sorted.length };
}

export function moveMonth(month: string, offset: number) {
  const date = new Date(month + "-01T00:00:00Z");
  date.setUTCMonth(date.getUTCMonth() + offset);
  return date.toISOString().slice(0, 7);
}

export async function getUserDetail(context: AdminContext, id: string, month?: string): Promise<AdminUserDetail | null> {
  if (context.test) {
    const fixture = adminFixture(context);
    const row = fixture.users.find((candidate) => candidate.id === id);
    if (!row) return null;
    return {
      user: { id, email: row.email, joined_at: row.joined_at },
      profile: { user_id: id, display_name: row.name ?? "", timezone: row.timezone ?? "UTC", paused_until: fixture.pauseUntil.get(id) ?? null,
        checkin_time: "09:00", reminder_after_minutes: 75, alert_after_minutes: 120 },
      people: ["Sara", "Bilal", "Zara"].map((name, index) => ({
        id: String(index), name, email: `${name.toLowerCase()}@example.test`, relationship: "Friend",
        status: index < 2 ? "accepted" : "invited", invited_at: joined, contact_user_id: null,
      })),
      checkins: Array.from({ length: month && month !== "2026-12" ? 0 : 8 }, (_, index) => {
        const date = `2026-12-${String(12 - index).padStart(2, "0")}`;
        return { id: date, local_date: date, ask_at: last, remind_at: last, alert_at: last,
          checked_in_at: index % 4 === 3 ? null : date + "T08:15:00Z", asked_at: null, reminded_at: null,
          status: index % 4 === 3 ? "missed" : "checked_in" };
      }),
      alerts: [{ id: "sample-alert", channel: "email", delivery_status: "sent", sent_at: last, person: { name: "Sara" } }],
      subscriptions: row.push_enabled ? [{ id: "sample", user_agent: "Chrome", failed_count: 0, last_success_at: last, created_at: joined }] : [],
    };
  }
  const db = context.db;
  const { data, error } = await db.auth.admin.getUserById(id);
  if (error?.status === 404) return null;
  if (error) throw error;
  if (!data.user) return null;
  let history = db.from("checkins").select("*").eq("user_id", id);
  if (month) history = history.gte("local_date", month + "-01").lt("local_date", moveMonth(month, 1) + "-01");
  const [profile, people, checkins, alerts, subscriptions] = await Promise.all([
    db.from("profiles").select("user_id,display_name,timezone,checkin_time,reminder_after_minutes,alert_after_minutes,paused_until,shared_phone").eq("user_id", id).is("deleted_at", null).maybeSingle(),
    db.from("people").select("id,name,email,status,relationship,invited_at,contact_user_id").eq("owner_id", id).order("invited_at"),
    history.order("local_date", { ascending: false }).limit(31),
    db.from("alerts").select("id,channel,delivery_status,sent_at,person:people!alerts_person_id_fkey(name),checkins!inner(user_id)")
      .eq("checkins.user_id", id).order("sent_at", { ascending: false }).limit(20),
    db.from("push_subscriptions").select("id,user_agent,failed_count,last_success_at,created_at").eq("user_id", id)
      .order("created_at", { ascending: false }).limit(20),
  ]);
  return {
    user: { id, email: visibleEmail(data.user.email), joined_at: data.user.created_at },
    profile: checked(profile),
    people: checked(people) ?? [],
    checkins: checked(checkins) ?? [],
    alerts: (checked(alerts) ?? []) as unknown as Alert[],
    subscriptions: checked(subscriptions) ?? [],
  };
}

export async function getAdmins(context: AdminContext) {
  if (context.test) return adminFixture(context).admins;
  const env = adminEmails();
  const stored = checked(await context.db.from("admins").select("email,role,from_environment").order("email")) as AdminRecord[];
  return [...stored.filter(({ email, from_environment }) => !from_environment && !env.has(email)),
    ...[...env].map((email): AdminRecord => ({ email, role: "owner", from_environment: true }))];
}

export async function canDeleteAdminUser(context: AdminContext, user: AdminUserDetail["user"]) {
  if (!user.email || context.user.id === user.id) return false;
  const email = user.email.toLowerCase();
  if (context.test) return !adminFixture(context).admins.some((admin) => admin.email === email);
  if (adminEmails().has(email)) return false;
  const { data, error } = await context.db.from("admins").select("email").eq("email", email)
    .eq("from_environment", false).maybeSingle();
  return !error && !data;
}

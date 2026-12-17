import { cache } from "react";
import { randomUUID } from "node:crypto";
import { createSupabaseAdminClient } from "@/lib/supabase/server";
import { getAppContext, getWatchList } from "./store";
import { inbox } from "./inbox";
import { badgeCount, needsReach, type Cursor, type FeedRow } from "./feed-model";

type Context = NonNullable<Awaited<ReturnType<typeof getAppContext>>>;
const memory = globalThis as typeof globalThis & { testFeed?: Map<string, FeedRow[]> };

function fixture(app: Context) {
  const map = memory.testFeed ??= new Map<string, FeedRow[]>();
  const user = app.session.user.id;
  if (!map.has(user)) {
    const row = (kind: string, body: string, url: string, minutes: number, read = false): FeedRow => ({
      id: randomUUID(), kind, body, url, created_at: new Date(app.now.getTime() - minutes * 60000).toISOString(),
      read_at: read ? app.now.toISOString() : null,
    });
    map.set(user, user.startsWith("test-audit-inbox-") && !user.includes("-empty-") ? [
      row("checked_in", "Bilal just checked in", "/looking-out-for", 1),
      row("streak_tier", "You're still breathing: 12 days in a row", "/streaks", 59, true),
      row("invite_accepted", "Ayesha accepted your invite", "/people", 864),
      ...Array.from({length: user.includes("-long-") ? 32 : 0}, (_, i) =>
        row("club", "Club update " + (i + 1), "/club", 3000 + i)),
    ] : []);
  }
  return map.get(user)!;
}

// Active requests, reminders and missed alerts appear once in Needs you, even
// when several devices or both ask and reminder have been sent.
const feedFilter = "resolved_at.not.is.null,kind.not.in.(ask,remind,missed_alert,invite_received,ghost_room_request)";
const missing = (code?: string) => code === "PGRST205" || code === "42P01";

async function unreadCount(app: Context) {
  if (app.test) return fixture(app).filter(row => !row.read_at).length;
  const { count, error } = await createSupabaseAdminClient()!.from("notifications")
    .select("id", { count: "exact", head: true }).eq("user_id", app.session.user.id).is("read_at", null).or(feedFilter);
  if (error && !missing(error.code)) throw error;
  return count ?? 0;
}

export const inboxSummary = cache(async () => {
  const app = await getAppContext();
  if (!app) return null;
  const [data, watch, profile, unread] = await Promise.all([inbox(), getWatchList(), app.store.profile(), unreadCount(app)]);
  if (!data) return null;
  const today = profile && !profile.setup_pending ? await app.store.today() : null;
  const pending = today?.status === "pending" && Date.parse(today.alert_at) > app.now.getTime() ? today : null;
  const alerts = watch.filter(needsReach);
  return { ...data, alerts, pending, now: app.now, zone: profile?.timezone ?? "UTC", unread,
    count: badgeCount(unread, data.requests.length + data.links.length, alerts.length, !!pending) };
});

export async function feedPage(cursor?: Cursor) {
  const app = await getAppContext();
  if (!app) throw new Error("Session required");
  let rows: FeedRow[];
  if (app.test) {
    const all = fixture(app);
    const start = cursor ? all.findIndex(row => row.id === cursor.id) + 1 : 0;
    rows = all.slice(start, start + 31);
  } else {
    let query = createSupabaseAdminClient()!.from("notifications")
      .select("id,kind,body,url,created_at,read_at").eq("user_id", app.session.user.id).or(feedFilter)
      .order("created_at", {ascending: false}).order("id", {ascending: false}).limit(31);
    if (cursor) query = query.or("created_at.lt." + cursor.created_at + ",and(created_at.eq." + cursor.created_at + ",id.lt." + cursor.id + ")");
    const { data, error } = await query;
    if (error && !missing(error.code)) throw error;
    rows = data ?? [];
  }
  return { rows: rows.slice(0, 30), more: rows.length > 30 };
}

export async function markRead(id: string | null) {
  const app = await getAppContext();
  if (!app) return false;
  const read_at = app.now.toISOString();
  if (app.test) {
    for (const row of fixture(app)) if (!id || row.id === id) row.read_at ??= read_at;
    return true;
  }
  let query = createSupabaseAdminClient()!.from("notifications").update({read_at})
    .eq("user_id", app.session.user.id).is("read_at", null);
  if (id) query = query.eq("id", id);
  const { error } = await query;
  return !error;
}

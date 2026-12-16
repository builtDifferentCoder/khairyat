import type { SupabaseClient } from "@supabase/supabase-js";

// Explicit projections keep recovery hashes, signed URLs, routing keys,
// private alert preferences of other people and device secrets out.
export const sections = [
  ["profiles", "user_id", "user_id", "display_name,username,timezone,checkin_time,reminder_after_minutes,alert_after_minutes,paused_until,created_at,shared_phone,current_streak,best_streak"],
  ["people", "owner_id", "id", "name,email,relationship,status,invited_at,accepted_at,alerts!person_id(channel,sent_at,delivery_status,resolved_at)"],
  ["checkins", "user_id", "id", "local_date,ask_at,remind_at,alert_at,asked_at,reminded_at,checked_in_at,status,resolved_at"],
  ["notifications", "user_id", "id", "kind,title,body,created_at,read_at,resolved_at"],
  ["push_subscriptions", "user_id", "id", "user_agent,created_at,last_success_at,failed_count"],
  ["push_deliveries", "user_id", "id", "kind,sent_at,result,display_result,display_at"],
  ["club_members", "user_id", "user_id", "letter,country_code,birth_year,joined_at,status,suspended_until,ring_until,rules_accepted_at"],
  ["club_requests", "member_id", "sent_at", "sent_at"],
  ["buddy_messages", "sender_member_id", "id", "body,created_at"],
  ["club_reports", "reporter_member_id", "id", "source,reason,details,status,created_at,resolved_at"],
  ["leaderboard_entries", "member_id", "week_start", "week_start,kept_count,rank,badge_awarded"],
] as const;

export async function accountData(db: SupabaseClient, user: string) {
  const result: Record<string, unknown[]> = {};
  for (const [table, owner, key, fields] of sections) {
    const rows: unknown[] = [];
    for (;;) {
      let query = db.from(table).select(fields).eq(owner, user);
      if (table === "buddy_messages") query = query.is("deleted_at", null);
      query = query.order(key);
      if (table === "club_requests") query = query.order("pair_id");
      const { data, error } = await query.range(rows.length, rows.length + 499);
      if (error || !data) throw new Error("Export unavailable");
      rows.push(...data);
      if (data.length < 500) break;
    }
    result[table] = rows;
  }
  const preferences = await db.from("people").select("person_alerts(email)").eq("contact_user_id", user);
  if (preferences.error || !preferences.data) throw new Error("Export unavailable");
  result.alertPreferences = preferences.data;
  return result;
}

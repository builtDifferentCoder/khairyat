// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const migration = (name: string) => readFileSync(new URL(`../../supabase/migrations/${name}.sql`, import.meta.url), "utf8");
const db = new PGlite();
const a = "475ba7d6-a309-4400-ae2d-451fcb726a62";
const b = "575ba7d6-a309-4400-ae2d-451fcb726a62";
const stranger = "675ba7d6-a309-4400-ae2d-451fcb726a62";
const publicA = "12300000-0000-4000-a000-000000000001";
const publicB = "12300000-0000-4000-a000-000000000002";
const publicStranger = "12300000-0000-4000-a000-000000000003";

async function result<T>(query: string, values: unknown[] = []) {
  return (await db.query<{ result: T }>(`select ${query} as result`, values)).rows[0]?.result;
}

describe("Club moderation migration", () => {
  beforeAll(async () => {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role bypassrls;
      create schema auth;
      create schema realtime;
      create table realtime.messages (extension text);
      alter table realtime.messages enable row level security;
      create function realtime.topic() returns text language sql stable as $$ select current_setting('test.topic', true) $$;
      create table auth.users (id uuid primary key, email text, created_at timestamptz, last_sign_in_at timestamptz,
        email_confirmed_at timestamptz default now());
      create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('test.member', true), '')::uuid $$;
    `);
    const foundation = migration("20261212000100_still_alive");
    await db.exec(foundation.slice(foundation.indexOf("create table public.profiles"), foundation.indexOf("-- Remove the old WhatsApp-era job")));
    for (const name of ["20261212000200_app_checkin_operations", "20261212000300_people_delivery", "20261213000100_admin",
      "20261214000100_club_foundation", "20261214000200_ghost_room", "20261214000300_club_leaderboard", "20261214000400_club_admin",
      "20261216000400_club_settings_save"]) await db.exec(migration(name));
    await db.query(`insert into auth.users (id, email)
      values ($1, 'alex@example.test'), ($2, 'bilal@example.test'), ($3, 'tess@example.test')`, [a, b, stranger]);
    await db.query(`insert into public.profiles(user_id, display_name, timezone)
      values ($1, 'Alex Private', 'Asia/Karachi'), ($2, 'Bilal Private', 'America/Toronto'), ($3, 'Tess Private', 'America/Toronto')`, [a, b, stranger]);
    await db.query(`insert into people (owner_id, name, email, status)
      select owner, 'Person listed as an accepted connection', 'person' || i || '@example.test', 'accepted'
      from (values ($1::uuid), ($2::uuid), ($3::uuid)) ids(owner), generate_series(1, 3) as i`, [a, b, stranger]);
    await db.exec("update app_settings set club_enabled = true, ghost_room_enabled = true");
    await db.query(`insert into club_members(user_id, public_id, letter, country_code, is_adult, birth_year, rules_accepted_at)
      values ($1, $4, 'A', 'PK', true, 1990, now()), ($2, $5, 'B', 'CA', true, 1990, now()), ($3, $6, 'T', null, true, 1990, now())`,
    [a, b, stranger, publicA, publicB, publicStranger]);
  }, 30_000);

  afterAll(async () => { await db.close(); });

  it("saves both switches with the environment admin and only audits a real update", async () => {
    const signature = "khairyat_club_settings(uuid,text,boolean,boolean,smallint,smallint,smallint,text[],smallint)";
    expect(await result("has_function_privilege('authenticated', $1::text, 'execute')", [signature])).toBe(false);
    // PGlite lacks safeupdate, so also check the deployed function has a row filter.
    expect(await result("pg_get_functiondef($1::regprocedure)", [signature])).toMatch(/where singleton is true/i);
    const save = "khairyat_club_settings(null,'admin@example.test',true,true,10::smallint,5::smallint,30::smallint,array['term'],3::smallint)";
    await db.exec("begin; set local role service_role");
    try {
      await db.exec("update app_settings set club_enabled = false, ghost_room_enabled = false where singleton");
      await result(save);
      expect(await result("(select club_enabled and ghost_room_enabled from app_settings)")).toBe(true);
      expect(await result("exists(select 1 from admin_audit_log where action='club-settings' and actor_id is null and result='succeeded')")).toBe(true);
      await db.exec("delete from app_settings where singleton");
      await expect(result(save)).rejects.toThrow("Club settings row is missing");
    } finally {
      await db.exec("rollback");
    }
  });

  it("limits moderation functions to the service role and preserves review evidence for 30 days", async () => {
    expect(await result("has_function_privilege('authenticated', 'khairyat_club_admin_reports(uuid)', 'execute')")).toBe(false);
    expect(await result("has_function_privilege('service_role', 'khairyat_club_admin_reports(uuid)', 'execute')")).toBe(true);
    const report = await result<string>(`(select gen_random_uuid())`);
    await db.query(`insert into club_reports (id, reporter_member_id, reported_member_id, source, reason, transcript)
      values ($1,$2,$3,'ghost_room','harassment','[{"own": false, "text": "Evidence from device"}]')`, [report, a, b]);
    const moderator = (operation: string, note: string, days: number | null) =>
      result("khairyat_club_admin_moderate($1,'admin@example.test',$2,$3,$4,$5,$6,null,now())",
        [stranger, b, report, operation, days, note]);
    expect(await moderator("suspend", " ", 7)).toBe("invalid");
    expect(await moderator("suspend", "Reviewed the supplied evidence", 7)).toBe("saved");
    expect(await moderator("dismiss", "Duplicate", null)).toBe("invalid");
    expect(await result("(select status from club_members where user_id = $1)", [b])).toBe("suspended");
    expect(await result("(select note from admin_audit_log where action = 'club-moderation')")).toBe("Reviewed the supplied evidence");
    const reportData = () => result<{ detail: { transcript: unknown; status: string } }>("khairyat_club_admin_reports($1)", [report]);
    expect((await reportData())?.detail).toMatchObject({ status: "actioned", transcript: [{ own: false, text: "Evidence from device" }] });
    await db.query("update club_reports set resolved_at = now() - interval '30 days' where id = $1", [report]);
    expect((await reportData())?.detail.transcript).toBeNull();
    await db.exec("select khairyat_club_housekeeping(now())");
    expect(await result("(select transcript from club_reports where id = $1)", [report])).toBeNull();
  });

  it("returns metadata and explicit review flags without any private chat payload", async () => {
    await db.query("insert into club_country_checks(member_id,country_code,timezone_mismatch,checked_at) values ($1,'CA',true,now())", [a]);
    expect(await result("khairyat_club_admin_flags(now())")).toMatchObject([{ user_id: a, reasons: [{ kind: "timezone", count: 1 }] }]);
    expect(await result("khairyat_club_admin_overview(now())")).toMatchObject({ members: 3 });
    expect(await result("khairyat_club_admin_board(now())")).toMatchObject({ live: true, entries: [] });
    expect(JSON.stringify(await result("khairyat_club_admin_member($1)", [b]))).not.toMatch(/Evidence from device|email|body|transcript/);
  });

  it("accepts capped filter counters only from the authenticated sender without storing text", async () => {
    expect(await result("khairyat_club_respond($1,$2,'request')", [a, publicStranger])).toBe("requested");
    expect(await result("khairyat_club_respond($1,$2,'accept')", [stranger, publicA])).toBe("ready");
    await result("khairyat_ghost_enter($1,$2,now())", [a, publicStranger]);
    await result("khairyat_ghost_enter($1,$2,now())", [stranger, publicA]);
    const room = await result<string>("(select id from ghost_rooms limit 1)");
    expect(await result("khairyat_club_admin_filter_count($1,$2,$3,now())", [stranger, room, publicA])).toBe(false);
    await db.query("select khairyat_club_admin_filter_count($1,$2,$3,now()) from generate_series(1,25)", [a, room, publicA]);
    expect(await result("(select count from club_filter_counts where member_id=$1)", [a])).toBe(20);
    expect(await result("khairyat_club_admin_flags(now())")).toEqual(expect.arrayContaining([
      expect.objectContaining({ user_id: a, reasons: expect.arrayContaining([{ kind: "filters", count: 20 }]) }),
    ]));
    await db.exec("select khairyat_club_housekeeping(now() + interval '31 days')");
    expect(await result("(select count(*) from club_filter_counts)")).toBe(0);
  });

  it("keeps a removed entry out of its weekly archive and supports historical badge moderation", async () => {
    await db.query(`insert into ghost_room_stats(pair_id, started_at, ended_at, both_entered, outcome)
      select id, '2026-12-17T08:00:00Z', '2026-12-17T08:05:00Z', true, 'kept' from club_pairs where member_a = $1 and member_b = $2`, [a, stranger]);
    const moderate = (target: string, operation: string, week: string | null, at: string) =>
      result("khairyat_club_admin_moderate($1,'admin@example.test',$2,null,$3,null,'Moderated leaderboard',$4,$5)",
        [b, target, operation, week, at]);
    expect(await moderate(a, "remove-entry", null, "2026-12-20T23:59:00Z")).toBe("saved");
    await db.exec("select khairyat_board_snapshot('2026-12-21T00:01:00Z')");
    expect(await result("(select count(*) from leaderboard_entries where week_start = '2026-12-14' and member_id=$1)", [a])).toBe(0);
    expect(await result("(select badge_awarded from leaderboard_entries where week_start = '2026-12-14' and member_id=$1)", [stranger])).toBe(true);
    expect(await moderate(stranger, "remove-badge", "2026-12-14", "2026-12-21T00:01:00Z")).toBe("saved");
    expect(await result("(select badge_awarded from leaderboard_entries where week_start = '2026-12-14' and member_id=$1)", [stranger])).toBe(false);
  });
});

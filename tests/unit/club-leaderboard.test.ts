// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const db = new PGlite();
const migration = (file: string) => readFileSync(new URL(`../../supabase/migrations/${file}.sql`, import.meta.url), "utf8");
const ids = Array.from({ length: 4 }, (_, i) => `10000000-0000-4000-a000-${String(i + 1).padStart(12, "0")}`);
const publicIds = [3, 1, 2, 4].map((i) => `20000000-0000-4000-a000-${String(i).padStart(12, "0")}`);
const open = "2026-12-14T00:00:00Z";

async function value<T>(sql: string, parameters: unknown[] = []) {
  return (await db.query<{ value: T }>(`select ${sql} as value`, parameters)).rows[0]?.value;
}

async function outcome(first: number, second: number, time: string, result = "kept") {
  await db.query(`with pair as (
    insert into club_pairs(member_a, member_b, requested_by, state) values ($1, $2, $1, $4)
    on conflict (member_a, member_b) do update set state = excluded.state returning id
  ) insert into ghost_room_stats(pair_id, ended_at, both_entered, outcome) select id, $3, true, $4 from pair`,
  [ids[first], ids[second], time, result]);
}

type Entry = { public_id: string; rank: number; kept_count: number; self: boolean; glowing: boolean };
const board = (viewer: string, now = open) => value<{ week: string; badges: number; members: Entry[] }>("khairyat_board_live($1,$2)", [viewer, now]);

describe("Most Kept in isolated Postgres", () => {
  beforeAll(async () => {
    await db.exec(`create role anon; create role authenticated; create role service_role; create schema auth;
      create table auth.users (id uuid primary key, email text, created_at timestamptz, last_sign_in_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;`);
    const base = migration("20261212000100_still_alive");
    await db.exec(base.slice(base.indexOf("create table public.profiles"), base.indexOf("-- Remove the old WhatsApp-era job")));
    for (const file of ["20261212000200_app_checkin_operations", "20261212000300_people_delivery", "20261213000100_admin",
      "20261214000100_club_foundation", "20261214000300_club_leaderboard"]) await db.exec(migration(file));
    await db.exec("update app_settings set club_enabled = true, ghost_room_enabled = true; set timezone = 'America/Los_Angeles'");
    for (const [i, id] of ids.entries()) {
      await db.query("insert into auth.users(id,email) values ($1,$2)", [id, `person-${i}@example.test`]);
      await db.query("insert into profiles(user_id,display_name,timezone) values ($1,$2,'Asia/Karachi')", [id, `Private ${i}`]);
      await db.query(`insert into people(owner_id,name,email,status) select $1, 'Accepted person', idx || '@example.test', 'accepted'
        from generate_series(1,3) idx`, [id]);
      await db.query(`insert into club_members(user_id,public_id,letter,country_code,is_adult,birth_year,rules_accepted_at)
        values ($1,$2,$3,'PK',true,1990,now())`, [id, publicIds[i], String.fromCharCode(65 + i)]);
    }
    await outcome(0, 1, "2026-12-13T23:59:59.999Z");
    await outcome(0, 2, "2026-12-10T14:00:00Z");
    await outcome(1, 3, "2026-12-11T14:00:00Z");
    await outcome(0, 3, "2026-12-11T14:00:00Z", "ghosted");
    await outcome(2, 3, open);
  }, 30_000);

  afterAll(async () => { await db.close(); });

  it("ranks only mutual Keep and resets at Monday midnight UTC despite the database timezone", async () => {
    const sunday = await board(ids[0], "2026-12-13T23:59:59.999Z");
    expect(sunday?.week).toBe("2026-12-07");
    expect(sunday?.members.map(({ public_id, kept_count, rank }) => [public_id, kept_count, rank])).toEqual([
      [publicIds[1], 2, 1], [publicIds[0], 2, 2], [publicIds[2], 1, 3], [publicIds[3], 1, 4],
    ]);
    expect(sunday?.members.find(({ self }) => self)?.public_id).toBe(publicIds[0]);
    expect(JSON.stringify(sunday)).not.toMatch(/user_id|email|timezone|Private|10000000/);
    expect((await board(ids[0]))?.members.map(({ public_id }) => public_id)).toEqual([publicIds[2], publicIds[3]]);
  });

  it("archives a completed week once and awards its top three rings for exactly the following UTC week", async () => {
    expect(await value("khairyat_board_snapshot($1)", [open])).toBe(1);
    expect(await value("khairyat_board_snapshot($1)", [open])).toBe(0);
    const { rows } = await db.query<{ rank: number; badge_awarded: boolean; ring_until: string | null }>(`
      select e.rank, e.badge_awarded, m.ring_until from leaderboard_entries e join club_members m on m.user_id = e.member_id
      where e.week_start = '2026-12-07' order by e.rank`);
    expect(rows.map(({ rank, badge_awarded }) => [rank, badge_awarded])).toEqual([[1, true], [2, true], [3, true], [4, false]]);
    expect(rows[0].ring_until).not.toBeNull();
    expect(+new Date(rows[0].ring_until!)).toBe(Date.parse("2026-12-21T00:00:00Z"));
    expect(rows[3].ring_until).toBeNull();
  });

  it("hides sanctions, blocks and unqualified members while keeping the board service-only", async () => {
    await db.query("insert into blocks(blocker_member_id,blocked_member_id) values ($1,$2)", [ids[2], ids[0]]);
    await db.query("insert into club_sanctions(member_id,type,reason,starts_at) values ($1,'leaderboard_removal','test','2026-12-13T00:00Z')", [ids[3]]);
    expect((await board(ids[0]))?.members).toEqual([]);
    expect((await board(ids[1]))?.members.map(({ public_id }) => public_id)).toEqual([publicIds[2]]);
    await db.query("update club_members set status = 'banned' where user_id = $1", [ids[2]]);
    expect((await board(ids[1]))?.members).toEqual([]);
    expect(await board(ids[2])).toBeNull();
    expect(await value("has_function_privilege('authenticated', 'public.khairyat_board_live(uuid,timestamptz)', 'execute')")).toBe(false);
  });
});

// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const migration = (name: string) => readFileSync(new URL(`../../supabase/migrations/${name}.sql`, import.meta.url), "utf8");
const alex = "575ba7d6-a309-4400-ae2d-451fcb726a62";
const bilal = "475ba7d6-a309-4400-ae2d-451fcb726a62";
const db = new PGlite();

async function join(user: string, birth: string, code: string | null) {
  const { rows } = await db.query<{ result: string }>(
    "select public.khairyat_club_join($1, $2, 'A', $3, true) as result", [user, birth, code],
  );
  return rows[0]?.result;
}

async function change(user: string, other: string, action: string, reason: string | null = null) {
  const { rows } = await db.query<{ result: string }>(
    "select public.khairyat_club_respond($1, $2, $3, $4) as result", [user, other, action, reason],
  );
  return rows[0]?.result;
}

async function publicId(user: string) {
  const { rows } = await db.query<{ public_id: string }>("select public_id from public.club_members where user_id = $1", [user]);
  return rows[0]?.public_id;
}

describe("Club migration in isolated Postgres", () => {
  beforeAll(async () => {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema auth;
      create table auth.users (id uuid primary key, email text, created_at timestamptz, last_sign_in_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
    `);
    const foundation = migration("20261212000100_still_alive");
    await db.exec(foundation.slice(foundation.indexOf("create table public.profiles"), foundation.indexOf("-- Remove the old WhatsApp-era job")));
    for (const name of ["20261212000200_app_checkin_operations", "20261212000300_people_delivery", "20261213000100_admin",
      "20261214000100_club_foundation", "20261215000100_username_accounts"]) await db.exec(migration(name));
    await db.query("insert into auth.users (id, email) values ($1, 'alex@example.test'), ($2, 'bilal@example.test')", [alex, bilal]);
    await db.query(`insert into public.profiles(user_id, username, display_name, timezone)
      values ($1, 'hidden_alex', 'Alex Private', 'Asia/Karachi'), ($2, 'hidden_bilal', 'Bilal Private', 'America/Toronto')`, [alex, bilal]);
    await db.query(`insert into people (owner_id, name, email, status)
      select owner, 'Person 40 characters in the fixture name', 'person' || idx || '@example.test',
        case when idx <= case when owner = $1 then 2 else 3 end then 'accepted' else 'invited' end
      from (values ($1::uuid), ($2::uuid)) ids(owner), generate_series(1, 5) as idx`, [alex, bilal]);
  }, 30_000);

  afterAll(async () => { await db.close(); });

  it("keeps usernames and key hashes out of other users' database access", async () => {
    await db.exec("set role authenticated");
    try {
      expect((await db.query("select username from public.profiles")).rows).toEqual([]);
      await expect(db.query("select * from public.account_keys")).rejects.toThrow(/permission denied/);
    } finally { await db.exec("reset role"); }
    expect((await db.query("select account_attempt('fixture') as count")).rows).toEqual([{ count: 1 }]);
    expect((await db.query("select account_attempt('fixture') as count")).rows).toEqual([{ count: 2 }]);
    await db.exec("select account_success(array['fixture'])");
    expect((await db.query("select attempts from account_limits where bucket = 'fixture'")).rows).toEqual([{ attempts: 1 }]);
  });

  it("activates the first schedule only when saved and enforces unique usernames", async () => {
    await db.query("update profiles set paused_until = 'infinity' where user_id = $1", [alex]);
    const { rows } = await db.query("select (khairyat_save_profile($1, $2, now())).setup_pending as pending", [alex, { checkin_time: "09:15" }]);
    expect(rows).toEqual([{ pending: false }]);
    await expect(db.query("update profiles set username = 'hidden_alex' where user_id = $1", [bilal])).rejects.toThrow(/unique/);
  });

  it("locks by accepted count and age, then stores only the birth year", async () => {
    expect(await join(alex, "1990-12-14", "PK")).toBe("paused");
    await db.exec("update app_settings set club_enabled = true, ghost_room_enabled = true");
    expect(await join(alex, "1990-12-14", "PK")).toBe("locked");
    await db.query("update people set status = 'accepted' where owner_id = $1 and email = 'person3@example.test'", [alex]);
    expect(await join(alex, "2020-12-14", "PK")).toBe("underage");
    expect(await join(alex, "1990-12-14", "PK")).toBe("saved");
    expect(await join(bilal, "1991-12-14", "CA")).toBe("saved");
    const { rows } = await db.query("select is_adult, birth_year, country_code from club_members where user_id = $1", [alex]);
    expect(rows).toEqual([{ is_adult: true, birth_year: 1990, country_code: "PK" }]);
  });

  it("requires repeated sign-ins across a week and prunes older detection rows", async () => {
    const record = (time: string, code: string | null) =>
      db.query("select public.khairyat_club_check_country($1, $2, $3, 'PK')", [alex, code, time]);
    const country = async () => (await db.query("select country_code from club_members where user_id = $1", [alex])).rows[0];
    await record("2026-12-01T00:00Z", "US");
    await record("2026-12-03T00:00Z", "CA");
    await record("2026-12-06T00:00Z", "CA");
    await record("2026-12-06T00:00Z", "CA");
    expect(await country()).toEqual({ country_code: "PK" });
    await record("2026-12-10T00:00Z", "CA");
    expect(await country()).toEqual({ country_code: "CA" });
    const checked = await db.query("select changed, timezone_mismatch from club_country_checks where member_id = $1 order by checked_at desc", [alex]);
    expect(checked.rows[0]).toEqual({ changed: true, timezone_mismatch: true });
    await db.exec("select public.khairyat_club_housekeeping('2027-01-07T00:00Z')");
    expect((await db.query("select count(*)::int as count from club_country_checks")).rows).toEqual([{ count: 1 }]);
  });

  it("keeps a single pair, enforces retries and hides a blocked stranger on both sides", async () => {
    const a = await publicId(alex);
    const b = await publicId(bilal);
    expect(typeof a).toBe("string");
    expect(typeof b).toBe("string");
    expect(a).not.toBe(alex);
    const directory = (await db.query("select * from khairyat_club_directory($1)", [bilal])).rows;
    expect(JSON.stringify(directory)).not.toMatch(/username|hidden_alex|hidden_bilal|key_hash/);
    expect(directory).toEqual([{
      public_id: a, letter: "A", country_code: "CA", pair_state: null, incoming: false, can_request: true, glowing: false,
    }]);
    expect(await change(alex, b!, "request")).toBe("requested");
    const lease = "475ba7d6-a309-4400-ae2d-451fcb726a77";
    const jobs = await db.query<{ id: number }>("select id from khairyat_claim_notifications($1, 100) where kind = 'club-request'", [lease]);
    const notice = async () => (await db.query("select khairyat_club_notice($1,$2) as letter", [jobs.rows[0]?.id, lease])).rows;
    expect(await notice()).toEqual([{ letter: "A" }]);
    expect(await change(alex, b!, "accept")).toBe("unavailable");
    expect(await change(bilal, a!, "decline")).toBe("declined");
    expect(await notice()).toEqual([{ letter: null }]);
    expect(await change(alex, b!, "request")).toBe("unavailable");
    await db.exec("update club_pairs set responded_at = now() - interval '31 days'");
    expect(await change(alex, b!, "request")).toBe("requested");
    expect(await change(bilal, a!, "accept")).toBe("ready");
    expect((await db.query("select count(*)::int as count from club_pairs")).rows).toEqual([{ count: 1 }]);
    expect(await change(bilal, a!, "report", "money")).toBe("reported");
    expect(await change(alex, b!, "block")).toBe("blocked");
    expect((await db.query("select * from khairyat_club_directory($1)", [alex])).rows).toEqual([]);
    expect((await db.query("select * from khairyat_club_directory($1)", [bilal])).rows).toEqual([]);
    expect(await change(alex, b!, "request")).toBe("unavailable");
  });

  it("keeps all Club tables and directory RPCs service-only", async () => {
    const { rows } = await db.query<{ relrowsecurity: boolean; browser_read: boolean; browser_write: boolean }>(`
      select relrowsecurity, has_table_privilege('authenticated', c.oid, 'select') as browser_read,
        has_table_privilege('authenticated', c.oid, 'update') as browser_write
      from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r' and c.relname ~ '^(club_|ghost_|leaderboard_|buddy_|blocks$|app_settings$)'
    `);
    expect(rows.length).toBe(14);
    expect(rows.every((row) => row.relrowsecurity && !row.browser_read && !row.browser_write)).toBe(true);
    expect((await db.query(`select has_function_privilege('authenticated', 'public.khairyat_club_directory(uuid,uuid,text)', 'execute') as allowed`)).rows)
      .toEqual([{ allowed: false }]);
  });
});

// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const migration = (name: string) => readFileSync(new URL(`../../supabase/migrations/${name}.sql`, import.meta.url), "utf8");
const alex = "575ba7d6-a309-4400-ae2d-451fcb726a62";
const bilal = "475ba7d6-a309-4400-ae2d-451fcb726a62";
const now = "2026-12-12T22:00:00Z";

describe("admin migration in isolated Postgres", () => {
  const db = new PGlite();

  beforeAll(async () => {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema auth;
      create table auth.users (id uuid primary key, email text, created_at timestamptz, last_sign_in_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
    `);
    // Exercise the real table DDL without the Supabase-specific cron and Vault infrastructure.
    const foundation = migration("20261212000100_still_alive");
    await db.exec(foundation.slice(foundation.indexOf("create table public.profiles"), foundation.indexOf("-- Remove the old WhatsApp-era job")));
    for (const name of ["20261212000200_app_checkin_operations", "20261212000300_people_delivery", "20261213000100_admin"]) {
      await db.exec(migration(name));
    }
    await db.query(`insert into auth.users values ($1, 'alex@example.test', '2026-12-12T02:00Z', '2026-12-12T04:00Z'),
      ($2, 'bilal@example.test', '2026-12-08T02:00Z', null)`, [alex, bilal]);
    await db.query(`insert into public.profiles(user_id, display_name, timezone, paused_until) values
      ($1, 'Alex Ahmed', 'Asia/Karachi', '2026-12-13')`, [alex]);
    await db.query(`insert into public.checkins(user_id, local_date, ask_at, remind_at, alert_at, checked_in_at, status)
      select $1, day, day + interval '8 hours', day + interval '9 hours', day + interval '10 hours',
        case when status = 'checked_in' then day + interval '8 hours' end, status
      from (values ('2026-12-13'::date, 'pending'), ('2026-12-12'::date, 'checked_in'),
                   ('2026-12-11'::date, 'checked_in'), ('2026-12-10'::date, 'missed'),
                   ('2026-12-09'::date, 'checked_in')) as days(day, status)`, [alex]);
    await db.query("insert into public.heartbeats(tick_at) values ($1)", [now]);
  }, 30_000);

  afterAll(async () => { await db.close(); });

  it("counts UTC signups and local check-ins and returns the latest heartbeat", async () => {
    const result = await db.query<{ overview: unknown }>("select public.khairyat_admin_overview($1) as overview", [now]);
    expect(result.rows[0]?.overview).toMatchObject({
      total: 2, new_today: 1, new_week: 2, new_month: 2, active: 1, done: 0, pending: 1, missed: 0,
      checkin_rate: 75, paused: 1, heartbeat: now.replace("Z", "+00:00"),
      chart: [
        { day: "2026-12-06", count: 0 }, { day: "2026-12-07", count: 0 }, { day: "2026-12-08", count: 1 },
        { day: "2026-12-09", count: 0 }, { day: "2026-12-10", count: 0 }, { day: "2026-12-11", count: 0 },
        { day: "2026-12-12", count: 1 },
      ],
    });
  });

  it("searches case-insensitively, returns the current streak, and paginates in the requested order", async () => {
    const users = async (search: string, sort: string, offset: number) =>
      (await db.query("select id, streak::integer, status, total::integer from public.khairyat_admin_users($1, $2, $3, 1, $4)",
        [search, sort, offset, now])).rows;
    expect(await users("AHMED", "streak", 0)).toEqual([{ id: alex, streak: 2, status: "paused", total: 1 }]);
    expect(await users("", "email", 1)).toEqual([{ id: bilal, streak: 0, status: "setup", total: 2 }]);
    expect(await users("%", "name", 0)).toEqual([]);
  });

  it("reserves admin RPCs and audit rows for the service role", async () => {
    const overview = "public.khairyat_admin_overview(timestamptz)";
    const users = "public.khairyat_admin_users(text,text,integer,integer,timestamptz)";
    const result = await db.query(`select role, has_function_privilege(role, $1, 'execute') as overview,
      has_function_privilege(role, $2, 'execute') as users,
      has_table_privilege(role, 'public.admin_audit_log', 'select') as audit
      from (values ('anon'), ('authenticated'), ('service_role')) as roles(role)`, [overview, users]);
    expect(result.rows).toEqual([
      { role: "anon", overview: false, users: false, audit: false },
      { role: "authenticated", overview: false, users: false, audit: false },
      { role: "service_role", overview: true, users: true, audit: true },
    ]);
  });
});

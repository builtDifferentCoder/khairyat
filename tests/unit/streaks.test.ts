// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, beforeEach, expect, it } from "vitest";
import { streakTier } from "@/lib/checkin/streaks";

const db = new PGlite();
const user = "475ba7d6-a309-4400-ae2d-451fcb726a62";
const sql = (file: string) => readFileSync(new URL("../../supabase/migrations/" + file + ".sql", import.meta.url), "utf8");

beforeAll(async () => {
  await db.exec(`create role anon; create role authenticated; create role service_role;
    create schema auth; create table auth.users(id uuid primary key, email text);
    create function auth.uid() returns uuid language sql as $$select null::uuid$$;`);
  const base = sql("20261212000100_still_alive");
  await db.exec(base.slice(base.indexOf("create table public.profiles"), base.indexOf("-- Remove the old WhatsApp-era job")));
  for (const file of ["20261212000200_app_checkin_operations","20261212000300_people_delivery",
    "20261213000300_first_checkin_day","20261215000300_streaks"]) await db.exec(sql(file));
  await db.query("insert into auth.users(id) values($1)", [user]);
}, 30000);
afterAll(() => db.close());
beforeEach(async () => {
  await db.exec("delete from profiles");
  await db.query(`insert into profiles(user_id,display_name,timezone,created_at)
    values($1,'Maya','America/New_York','2026-01-01T05:00Z')`, [user]);
});

async function day(time: string, outcome = "checked_in") {
  const { id } = (await db.query<{ id: string }>("select (khairyat_ensure_checkin($1,$2)).id", [user, time])).rows[0];
  if (outcome === "checked_in") await db.query("select khairyat_check_in($1,$2,$3)", [user,id,time]);
  else await db.query("update checkins set status=$2 where id=$1", [id,outcome]);
  return id;
}

async function totals() {
  return (await db.query("select current_streak,best_streak,streak_updated_on::text as day from profiles")).rows[0];
}

it("counts the first local day, skips a pause through spring DST, resets on a miss and preserves the best", async () => {
  await day("2026-03-07T13:00Z");
  expect(await totals()).toMatchObject({ current_streak: 1, day: "2026-03-07" });
  await day("2026-03-08T12:00Z","paused");
  expect(await totals()).toMatchObject({ current_streak: 1 });
  await day("2026-03-09T12:00Z");
  expect(await totals()).toMatchObject({ current_streak: 2, best_streak: 2 });
  await day("2026-03-10T17:00Z","missed");
  expect(await totals()).toMatchObject({ current_streak: 0, best_streak: 2 });
  await day("2026-03-11T12:00Z");
  expect(await totals()).toMatchObject({ current_streak: 1, best_streak: 2 });
});

it("keeps one outcome on a timezone change across midnight", async () => {
  await day("2026-10-31T12:00Z");
  await day("2026-11-01T13:00Z");
  await db.query("select khairyat_save_profile($1,$2,$3)",[user,{ timezone:"Pacific/Auckland" },"2026-11-01T13:00Z"]);
  expect(await totals()).toMatchObject({ current_streak: 2, day: "2026-11-02" });
  await day("2026-11-02T19:00Z");
  expect(await totals()).toMatchObject({ current_streak: 3, day: "2026-11-03" });
});

it("excludes check-ins at the deadline or later and breaks across an unrecorded day", async () => {
  await day("2026-04-01T12:00Z");
  await day("2026-04-03T12:00Z");
  expect(await totals()).toMatchObject({ current_streak: 1 });
  await day("2026-04-04T15:00Z");
  expect(await totals()).toMatchObject({ current_streak: 0 });
  await day("2026-04-05T16:00Z");
  expect(await totals()).toMatchObject({ current_streak: 0 });
});

it("queues only one tier push even on a repeated check-in", async () => {
  for (let i=1; i<=7; i++) await day("2026-06-0" + i + "T12:00Z");
  await day("2026-06-07T12:01Z");
  expect(await totals()).toMatchObject({ current_streak: 7 });
  expect((await db.query("select delivery_key from notification_jobs where kind='tier'")).rows).toHaveLength(1);
});

it.each([[1,"fresh",7],[6,"fresh",7],[7,"breathing",30],[30,"sunriser",100],[100,"unkillable",365],
  [365,"immortal",1000],[1000,"eternal",undefined],[1200,"eternal",undefined]] as const)("selects the goal for day %i",(days,key,goal) => {
  const { current, next } = streakTier(days);
  expect(current.key).toBe(key);
  expect(next?.start).toBe(goal);
});

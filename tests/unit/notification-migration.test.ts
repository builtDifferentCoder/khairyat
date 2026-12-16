// @vitest-environment node
import { readFileSync } from "node:fs";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";

const owner = "575ba7d6-a309-4400-ae2d-451fcb726a62";
const sara = "475ba7d6-a309-4400-ae2d-451fcb726a62";
const bilal = "375ba7d6-a309-4400-ae2d-451fcb726a62";
const pending = "275ba7d6-a309-4400-ae2d-451fcb726a62";
const lease = "b9257d23-d77c-4861-82d5-0601aa372d8a";

const migration = (name: string) => readFileSync(new URL(`../../supabase/migrations/${name}.sql`, import.meta.url), "utf8");

describe("delivery migration in an isolated Postgres database", () => {
  const db = new PGlite();

  beforeAll(async () => {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
      create schema auth;
      create table auth.users (id uuid primary key, email text, email_confirmed_at timestamptz);
      create function auth.uid() returns uuid language sql stable as $$ select null::uuid $$;
    `);
    // Supabase extensions and Vault are deployment-specific. Exercise the unchanged table DDL and the complete app/alerts migrations.
    const foundation = migration("20261212000100_still_alive");
    const schema = foundation.slice(foundation.indexOf("create table public.profiles"), foundation.indexOf("-- Remove the old WhatsApp-era job"));
    await db.exec(schema);
    await db.exec(migration("20261212000200_app_checkin_operations"));
    await db.exec(migration("20261212000300_people_delivery"));
    await db.exec(migration("20261213000200_looking_out_for"));
    await db.exec(migration("20261213000300_first_checkin_day"));
    await db.exec(migration("20261216000500_push_deliveries"));
  }, 30_000);
  afterAll(async () => { await db.close(); });

  beforeEach(async () => {
    await db.exec("begin");
    await db.query("insert into auth.users values ($1)", [owner]);
    await db.query("insert into public.profiles(user_id, display_name, timezone, created_at) values ($1, 'Ali', 'Europe/London', '2026-03-28T08:00:00Z')", [owner]);
    await db.query(
      `insert into public.people(id, owner_id, name, email, status, invited_at) values
         ($1, $4, 'Sara', 'sara@example.test', 'accepted', '2026-03-28T00:00:00Z'),
         ($2, $4, 'Bilal', 'bilal@example.test', 'accepted', '2026-03-28T00:00:00Z'),
         ($3, $4, 'Pending', 'pending@example.test', 'invited', '2026-03-28T00:00:00Z')`,
      [sara, bilal, pending, owner],
    );
  });
  afterEach(async () => { await db.exec("rollback"); });

  const tick = (time: string) => db.query("select public.khairyat_tick($1)", [time]);
  const jobs = async () => (await db.query<{ kind: string; person_id: string | null }>(
    "select kind, person_id from public.notification_jobs where owner_id = $1 order by id", [owner],
  )).rows;

  it("queues one invite per version and leases each available job to one worker", async () => {
    await db.query("update public.people set status = 'invited' where id = $1", [pending]);
    expect(await jobs()).toEqual([{ kind: "invite", person_id: pending }]);
    await db.query("update public.people set invited_at = '2026-03-28T01:00:00Z' where id = $1", [pending]);
    expect(await jobs()).toHaveLength(2);
    expect((await db.query("select id from public.khairyat_claim_notifications($1, 12)", [lease])).rows).toHaveLength(2);
    expect((await db.query("select id from public.khairyat_claim_notifications($1, 12)", [owner])).rows).toHaveLength(0);
  });

  it.each([
    ["Asia/Karachi", "2026-03-29", "04"], ["America/New_York", "2026-03-29", "13"],
    ["Europe/London", "2026-03-28", "09"], ["Europe/London", "2026-03-29", "08"],
    ["Europe/London", "2026-10-25", "09"],
  ])("asks at nine with zero people in %s on %s", async (zone, date, hour) => {
    await db.exec("delete from people");
    await db.query("update profiles set timezone = $1 where user_id = $2", [zone, owner]);
    const time = date + "T" + hour + ":00:00Z";
    await tick(time);
    await tick(time);
    expect((await db.query("select id from checkins where ask_at = $1 and status = 'pending'", [time])).rows).toHaveLength(1);
    expect((await jobs()).map(row => row.kind)).toEqual(["ask"]);
  });

  it("keeps the original ask through a timezone change and alerts only people who accepted", async () => {
    await tick("2026-03-29T07:59:00Z");
    expect((await jobs()).map(({ kind }) => kind)).toEqual(["invite"]);
    await tick("2026-03-29T08:00:00Z");
    await tick("2026-03-29T08:00:00Z");
    await db.query("select public.khairyat_save_profile($1, $2, $3)", [
      owner, { timezone: "America/New_York" }, "2026-03-29T08:30:00Z",
    ]);
    await tick("2026-03-29T09:15:00Z");
    await tick("2026-03-29T10:00:00Z");
    await tick("2026-03-29T10:01:00Z");
    const queued = await jobs();
    expect(queued.map(({ kind }) => kind)).toEqual(["invite", "ask", "reminder", "missed", "missed"]);
    expect(queued.filter(({ kind }) => kind === "missed").map(({ person_id }) => person_id).sort()).toEqual([sara, bilal].sort());
  });

  it("skips a paused person and sends one resolution to the other accepted contact", async () => {
    await db.query("select public.khairyat_save_profile($1, $2, $3)", [
      owner, { paused_until: "2026-03-29" }, "2026-03-29T08:00:00Z",
    ]);
    await tick("2026-03-29T11:00:00Z");
    expect((await jobs()).map(({ kind }) => kind)).toEqual(["invite"]);
    await db.query("select public.khairyat_save_profile($1, $2, $3)", [
      owner, { paused_until: null }, "2026-03-29T11:00:00Z",
    ]);
    await tick("2026-03-29T11:01:00Z");
    const { rows: [row] } = await db.query<{ id: string }>("select id from public.checkins where user_id = $1", [owner]);
    const resolve = (id: string) => db.query<{ result: boolean }>(
      "select public.khairyat_resolve_alert($1, $2, $3) as result", [row.id, id, "2026-03-29T11:02:00Z"],
    );
    expect((await resolve(pending)).rows[0]?.result).toBe(false);
    expect((await resolve(sara)).rows[0]?.result).toBe(true);
    expect((await resolve(bilal)).rows[0]?.result).toBe(false);
    expect((await jobs()).filter(({ kind }) => kind === "reached")).toEqual([{ kind: "reached", person_id: bilal }]);
  });

  it("sends a late check-in follow-up to the person who received the missed alert", async () => {
    await tick("2026-03-29T11:00:00Z");
    const { rows: [job] } = await db.query<{ id: number; checkin_id: string }>(
      "select id, checkin_id from public.khairyat_claim_notifications($1, 12) where kind = 'missed' and person_id = $2", [lease, sara],
    );
    await db.query("select public.khairyat_finish_notification($1, $2, 'sent', 'email', false)", [job.id, lease]);
    await db.query("select public.khairyat_check_in($1, $2, $3)", [owner, job.checkin_id, "2026-03-29T11:15:00Z"]);
    expect((await jobs()).filter(({ kind }) => kind === "checked-in")).toEqual([{ kind: "checked-in", person_id: sara }]);
    const { rows } = await db.query("select delivery_status, channel from public.alerts where checkin_id = $1", [job.checkin_id]);
    expect(rows).toEqual([{ delivery_status: "sent", channel: "email" }]);
  });

  it("only returns check-in details and the shared phone to a verified, accepted, linked recipient", async () => {
    const other = "36baa07a-55d9-4d2c-90ad-b3e166aecfff";
    await db.query("insert into auth.users values ($1, 'SARA@EXAMPLE.TEST', now()), ($2, 'pending@example.test', now()), ($3, 'bilal@example.test', null)", [sara, pending, other]);
    await db.query("update public.profiles set shared_phone = '+442079460000' where user_id = $1", [owner]);
    await db.query("update public.people set invited_at = '2026-03-28T00:00:00Z' where id = $1", [pending]);
    const time = "2026-03-29T11:01:00Z";
    await tick(time);
    const list = async (viewer: string) =>
      (await db.query("select * from public.khairyat_looking_out_for($1, $2)", [viewer, time])).rows;
    const link = (viewer: string) => db.query("select public.khairyat_link_verified_contact($1)", [viewer]);
    expect((await db.query("select has_function_privilege('authenticated', 'public.khairyat_looking_out_for(uuid,timestamptz)', 'execute') as allowed")).rows)
      .toEqual([{ allowed: false }]);
    expect(await list(sara)).toEqual([]);
    await link(pending);
    expect(await list(pending)).toEqual([{
      person_id: pending, name: "Ali", request: true, timezone: null, paused: null, checkin_id: null,
      status: null, asked_at: null, alert_at: null, checked_in_at: null, resolved_at: null, phone: null,
    }]);
    await link(other);
    expect(await list(other)).toEqual([]);
    await link(sara);
    expect(await list(sara)).toEqual([expect.objectContaining({ person_id: sara, status: "missed", phone: "+442079460000" })]);
    await db.query("update public.people set status = 'removed' where id = $1", [sara]);
    expect(await list(sara)).toEqual([]);
  });

  it("answers only the viewer's own request and resolves only their accepted check-in", async () => {
    await db.query("insert into auth.users values ($1, 'pending@example.test', now()), ($2, 'bilal@example.test', now())", [pending, bilal]);
    const time = "2026-03-29T11:01:00Z";
    const answer = async (viewer: string, operation: string) =>
      (await db.query("select public.khairyat_answer_watch_request($1, $2, $3, $4) as result", [viewer, pending, operation, time])).rows;
    expect(await answer(bilal, "accepted")).toEqual([{ result: false }]);
    expect(await answer(pending, "accepted")).toEqual([{ result: true }]);
    expect(await answer(pending, "declined")).toEqual([{ result: false }]);
    await tick(time);
    const { rows: [row] } = await db.query<{ id: string }>("select id from public.checkins where user_id = $1", [owner]);
    const reach = async (viewer: string) =>
      (await db.query("select public.khairyat_resolve_watch_alert($1, $2, $3, $4) as result", [viewer, pending, row.id, time])).rows;
    expect(await reach(bilal)).toEqual([{ result: false }]);
    expect(await reach(pending)).toEqual([{ result: true }]);
    expect(await reach(pending)).toEqual([{ result: false }]);
  });

  it("does not create or alert on the first day once the local deadline has passed", async () => {
    await db.query("update public.profiles set timezone = 'Asia/Karachi', created_at = '2026-03-29T06:01:00Z' where user_id = $1", [owner]);
    const now = "2026-03-29T06:05:00Z";
    expect((await db.query("select (public.khairyat_ensure_checkin($1, $2)).id as id", [owner, now])).rows).toEqual([{ id: null }]);
    await tick(now);
    expect((await db.query("select id from public.checkins where user_id = $1", [owner])).rows).toEqual([]);
    expect((await jobs()).filter(({ kind }) => kind !== "invite")).toEqual([]);
    await tick("2026-03-30T04:00:00Z");
    expect((await db.query("select status from public.checkins where user_id = $1", [owner])).rows).toEqual([{ status: "pending" }]);
    expect((await jobs()).filter(({ kind }) => kind !== "invite")).toEqual([{ kind: "ask", person_id: null }]);
  });

  it("keeps the first check-in when someone signs up after the ask with time left before the deadline", async () => {
    await db.query("update public.profiles set timezone = 'Asia/Karachi', created_at = '2026-03-29T05:00:00Z' where user_id = $1", [owner]);
    await tick("2026-03-29T05:01:00Z");
    expect((await db.query("select status from public.checkins where user_id = $1", [owner])).rows).toEqual([{ status: "pending" }]);
    expect((await jobs()).filter(({ kind }) => kind !== "invite")).toEqual([{ kind: "ask", person_id: null }]);
  });

  it("does not create yesterday's row if a scheduler tick overlaps signup at local midnight", async () => {
    await db.query("update public.profiles set timezone = 'Asia/Karachi', created_at = '2026-03-29T19:00:00.010Z' where user_id = $1", [owner]);
    await tick("2026-03-29T18:59:59Z");
    expect((await db.query("select id from public.checkins where user_id = $1", [owner])).rows).toEqual([]);
    await tick("2026-03-29T19:01:00Z");
    expect((await db.query("select local_date::text from public.checkins where user_id = $1", [owner])).rows)
      .toEqual([{ local_date: "2026-03-30" }]);
  });
});

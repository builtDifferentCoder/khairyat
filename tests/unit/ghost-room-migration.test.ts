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

async function accept(peer = b) {
  const publicPeer = peer === b ? publicB : publicStranger;
  const request = (user: string, peer: string, operation: string) => result<string>("khairyat_club_respond($1,$2,$3)", [user, peer, operation]);
  expect(await request(a, publicPeer, "request")).toBe("requested");
  expect(await request(peer, publicA, "accept")).toBe("ready");
  const { rows } = await db.query<{ id: string; opened_at: string; opens_until: string }>(
    "select r.id, r.opened_at, r.opens_until from ghost_rooms r join club_pairs p on p.id = r.pair_id where p.member_b = $1", [peer]);
  return rows[0];
}

const enter = (user: string, peer: string, at: Date) => result<string>("khairyat_ghost_enter($1,$2,$3)", [user, peer, at.toISOString()]);
const choose = (user: string, peer: string, option: string, at: Date) =>
  result<{ phase: string }>("khairyat_ghost_choose($1,$2,$3,$4)", [user, peer, option, at.toISOString()]);
const state = (user: string, peer: string, at: Date) =>
  result<{ phase: string; firstName?: string; chosen: boolean }>("khairyat_ghost_state($1,$2,$3)", [user, peer, at.toISOString()]);

describe("Ghost Room migration in isolated Postgres", () => {
  beforeAll(async () => {
    await db.exec(`
      create role anon;
      create role authenticated;
      create role service_role;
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
      "20261214000100_club_foundation", "20261214000200_ghost_room"]) await db.exec(migration(name));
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

  it("starts on the second entry and exposes no private profile fields before mutual Keep", async () => {
    const room = await accept();
    const opened = new Date(room.opened_at);
    expect(await enter(a, publicB, opened)).toBe("ready");
    expect(await state(stranger, publicB, opened)).toBeNull();
    expect(await enter(b, publicA, opened)).toBe("in_room");
    const live = await state(a, publicB, opened);
    expect(live).toMatchObject({ phase: "live", room: room.id, chosen: false, peer: { publicId: publicB, letter: "B", country: "CA" } });
    expect(JSON.stringify(live)).not.toMatch(/Bilal|Private|timezone|email|user_id|checkin|575ba7d6/);
    for (const user of [a, b, stranger]) {
      await result("set_config('test.member',$1,false)", [user]);
      expect(await result("khairyat_ghost_can_subscribe($1)", [`ghost:${room.id}`])).toBe(user !== stranger);
    }
    expect(await result("has_function_privilege('authenticated', 'public.khairyat_ghost_relay(uuid,uuid,boolean,timestamptz)', 'execute')")).toBe(false);
    expect(await result("has_table_privilege('authenticated', 'public.ghost_room_choices', 'select')")).toBe(false);
    expect(await choose(a, publicB, "keep", new Date(+opened + 299_999))).toBeNull();

    const relay = (user: string, now: Date) => result("khairyat_ghost_relay($1,$2,false,$3)", [user, room.id, now.toISOString()]);
    expect(await relay(stranger, opened)).toBeNull();
    for (let i = 0; i < 20; i++) expect(await relay(a, opened)).toMatchObject({ sender: publicA });
    expect(await relay(a, opened)).toEqual({ limited: true });
    expect(await relay(a, new Date(+opened + 60_000))).toMatchObject({ sender: publicA });

    const closes = new Date(+opened + 300_000);
    expect(await relay(a, closes)).toBeNull();
    expect(await choose(a, publicB, "keep", closes)).toMatchObject({ phase: "decide" });
    expect(await choose(a, publicB, "ghost", closes)).toMatchObject({ phase: "decide" });
    expect(await state(b, publicA, closes)).toMatchObject({ phase: "decide", chosen: false });
    expect(await choose(b, publicA, "keep", closes)).toMatchObject({ phase: "kept" });
    expect(await state(a, publicB, closes)).toMatchObject({ phase: "kept", firstName: "Bilal" });
    expect(await result("(select count(*)::int from ghost_room_choices)")).toBe(0);
    expect(await result("(select count(*)::int from ghost_rooms)")).toBe(0);
    expect(await result("(select outcome from ghost_room_stats)")).toBe("kept");
  });

  it("gives one no-show retry, defaults an absent choice to Ghost, and expires report transcripts", async () => {
    const room = await accept(stranger);
    const notified = new Date(+new Date(room.opened_at) + 60_000);
    await db.query("update notification_jobs set sent_at = $1 where kind = 'club-accepted' and owner_id = $2 and sent_at is null and club_pair_id = (select pair_id from ghost_rooms where id = $3)",
      [notified.toISOString(), a, room.id]);
    const retry = new Date(+notified + 600_000);
    expect(await result<boolean>("(select opens_until = $1 from ghost_rooms where id = $2)", [retry.toISOString(), room.id])).toBe(true);
    expect(await state(a, publicStranger, retry)).toMatchObject({ phase: "ready", entered: false });
    expect(await enter(a, publicStranger, retry)).toBe("ready");
    expect(await enter(stranger, publicA, retry)).toBe("in_room");
    expect(await choose(a, publicStranger, "keep", new Date(+retry + 300_000))).toMatchObject({ phase: "decide" });
    const outcome = new Date(+retry + 310_000);
    expect(await state(stranger, publicA, outcome)).toMatchObject({ phase: "ghosted" });
    expect(await result("khairyat_club_respond($1,$2,'request')", [a, publicStranger])).toBe("unavailable");
    const transcript = JSON.stringify([{ own: false, text: "example" }]);
    expect(await result("khairyat_ghost_report($1,$2,'ghost_room','other',$3,$4)", [a, publicStranger, transcript, outcome.toISOString()])).toBe(true);
    expect(await result("khairyat_ghost_report($1,$2,'ghost_room','other',$3,$4)",
      [stranger, publicA, transcript, new Date(+outcome + 600_000).toISOString()])).toBe(true);
    expect(await result("(select count(*)::int from club_reports where transcript is not null)")).toBe(1);
  });

  it("limits buddy chat to members of kept pairs and only lets the sender delete", async () => {
    expect(await result("khairyat_ghost_buddy($1,$2,'read')", [stranger, publicA])).toBeNull();
    const notes = await result<{ id: string }[]>("khairyat_ghost_buddy($1,$2,'send','Hi!')", [a, publicB]);
    expect(notes).toMatchObject([{ body: "Hi!", own: true }]);
    expect(await result("khairyat_ghost_buddy($1,$2,'delete',null,$3)", [b, publicA, notes![0].id])).toMatchObject([{ body: "Hi!", own: false }]);
    expect(await result("khairyat_ghost_buddy($1,$2,'delete',null,$3)", [a, publicB, notes![0].id])).toEqual([]);
    expect(await result("khairyat_ghost_invite_buddy($1,$2)", [stranger, publicA])).toBe("unavailable");
    expect(await result("khairyat_ghost_invite_buddy($1,$2)", [a, publicB])).toBe("saved");
    expect(await result("khairyat_ghost_invite_buddy($1,$2)", [a, publicB])).toBe("saved");
    expect(await result("(select count(*)::int from people where owner_id = $1 and email = 'bilal@example.test' and status = 'invited')", [a])).toBe(1);
  });
});

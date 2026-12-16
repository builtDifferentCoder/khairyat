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

describe("Private invite inbox", () => {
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
      "20261214000100_club_foundation", "20261214000200_ghost_room", "20261214000300_club_leaderboard", "20261214000400_club_admin","20261213000200_looking_out_for","20261215000100_username_accounts","20261215000200_invites","20261216000100_add_back", "20261216000300_club_account_invites", "20261216000500_push_deliveries", "20261216000600_invite_alerts", "20261216000700_inbox"]) await db.exec(migration(name));
    await db.query(`insert into auth.users (id, email)
      values ($1, 'alex@example.test'), ($2, 'bilal@example.test'), ($3, 'tess@example.test')`, [a, b, stranger]);
    await db.query(`insert into public.profiles(user_id, display_name, timezone, username, setup_pending)
      values ($1, 'Alex Private', 'Asia/Karachi','alex_secret',false), ($2, 'Bilal Private', 'America/Toronto','bilal_secret',false), ($3, 'Tess Private', 'America/Toronto','tess_secret',false)`, [a, b, stranger]);
    await db.query(`insert into people (owner_id, name, email, status)
      select owner, 'Person listed as an accepted connection', 'person' || i || '@example.test', 'accepted'
      from (values ($1::uuid), ($2::uuid), ($3::uuid)) ids(owner), generate_series(1, 3) as i`, [a, b, stranger]);
    await db.exec("update app_settings set club_enabled = true, ghost_room_enabled = true");
    await db.query(`insert into club_members(user_id, public_id, letter, country_code, is_adult, birth_year, rules_accepted_at)
      values ($1, $4, 'A', 'PK', true, 1990, now()), ($2, $5, 'B', 'CA', true, 1990, now()), ($3, $6, 'T', null, true, 1990, now())`,
    [a, b, stranger, publicA, publicB, publicStranger]);
  }, 30_000);
  afterAll(() => db.close());

  it("returns newest first, hides private identities and excludes unrelated users", async () => {
    await db.query("insert into people(owner_id,email,name,invited_at) values ($1,'bilal@example.test','B',now()-interval '1 hour')",[a]);
    await db.query("insert into club_pairs(member_a,member_b,requested_by,state) values ($1,$2,$1,'requested')",[a,b]);
    const data = await result<{requests: unknown[]}>("khairyat_inbox($1)", [b]);
    expect(data.requests).toEqual([{kind:"club", direct:false, id: publicA, name:"A", country:"PK"},
      {kind:"person", direct:false, id:expect.any(String), name:"Alex", country:null}]);
    expect(JSON.stringify(data)).not.toMatch(/secret|Private|@/);
    expect(await result("khairyat_inbox($1)->'requests'",[stranger])).toEqual([]);
    expect(await result("has_function_privilege('authenticated','khairyat_inbox(uuid)','execute')")).toBe(false);
  });
  it("allows only the accepted viewer to invite back, once, with no private account data", async () => {
    const original = await result<string>("(select id from people where owner_id=$1 and email='bilal@example.test')", [a]);
    const invite = (viewer: string) => result("khairyat_add_back($1,$2)", [viewer, original]);
    expect(await invite(stranger)).toBe("unavailable");
    expect(await invite(b)).toBe("unavailable");
    expect(await result("khairyat_answer_watch_request($1,$2,'accepted',now())",[b,original])).toBe(true);
    expect(await result("(select body from notifications where user_id=$1 and kind='invite_accepted' order by created_at desc limit 1)",[a])).toBe("Bilal accepted your invite");
    expect(await invite(b)).toBe("sent");
    expect(await invite(b)).toBe("sent");
    const inbox = await result<{requests: {id:string}[]}>("khairyat_inbox($1)",[a]);
    expect(inbox.requests).toEqual([{ kind:"person", direct:true, country:null, name:"Bilal", id:expect.any(String) }]);
    const answer = () => result("khairyat_answer_watch_request($1,$2,'accepted',now())",[a,inbox.requests[0].id]);
    expect(await answer()).toBe(true);
    expect(await answer()).toBe(false);
    expect(await result("(select channel from khairyat_alert_channels($1) where person_id=$2)",[b,inbox.requests[0].id])).toBe("off");
    expect(await invite(b)).toBe("added");
    const cards = await result("(select jsonb_agg(c) from khairyat_watch_cards($1,now()) c)", [b]);
    expect(JSON.stringify(cards)).not.toMatch(/secret|Private|@/);
    expect(await result("has_function_privilege('authenticated','khairyat_add_back(uuid,uuid)','execute')")).toBe(false);
    await db.query("delete from push_subscriptions where user_id=$1",[a]);
    await db.query("update people set status='removed' where owner_id=$1 and contact_user_id=$2",[b,a]);
  });

  it("accepts before choosing alerts and preserves the connection after losing a device", async () => {
    const token = await result<string>("khairyat_inbox($1)->>'token'",[b]);
    expect(token).toMatch(/^[2-9A-HJ-NP-Za-km-z]{8}$/);
    const accept = (user: string) => result("khairyat_accept_link($1,$2)",[user,token]);
    expect(await accept(b)).toBeNull();
    const person = await accept(stranger);
    expect(person).toBeTruthy();
    expect(await accept(stranger)).toBe(person);
    expect(await result("(select count(*)::int from notifications where user_id=$1 and body='Tess accepted your invite')",[b])).toBe(1);
    const channel = () => result("(select channel from khairyat_alert_channels($1) where person_id=$2)",[b,person]);
    expect(await channel()).toBe("off");
    await db.query("insert into push_subscriptions(user_id,endpoint,p256dh,auth) values ($1,'https://example.test','k','a')",[stranger]);
    expect(await channel()).toBe("push");
    await db.query("update invite_links set token=gen_random_uuid(), short_code=khairyat_short_code() where user_id=$1",[b]);
    expect(await accept(stranger)).toBeNull();
    await db.query("delete from push_subscriptions where user_id=$1", [stranger]);
    expect(await channel()).toBe("off");
    expect(await result("(select count(*)::int from khairyat_looking_out_for($1,now()))", [stranger])).toBe(1);
    await db.query("update person_alerts set email='private@example.test' where person_id=$1", [person]);
    expect(await channel()).toBe("email");
    expect(await result("(select email from people where id=$1)",[person])).toBeNull();
    expect(await result("has_table_privilege('authenticated','person_alerts','select')")).toBe(false);
  });

  it("invites kept buddies by account, with no username or email sent to either side", async () => {
    const invite = (who: string, peer: string) => result("khairyat_ghost_invite_buddy($1,$2)", [who, peer]);
    await db.query("update auth.users set email='private@users.khairyat.invalid' where id=$1", [stranger]);
    await db.query("insert into club_pairs(member_a,member_b,requested_by,state) values ($1,$2,$1,'ready')", [a,stranger]);
    expect(await invite(a,publicStranger)).toBe("unavailable");
    await db.query("update club_pairs set state='kept' where member_a=$1 and member_b=$2",[a,stranger]);
    expect(await invite(a,publicStranger)).toBe("saved");
    expect(await invite(a,publicStranger)).toBe("saved");
    const inbox = await result<{requests: {id: string}[]}>("khairyat_inbox($1)",[stranger]);
    expect(inbox.requests).toEqual([{kind:"person", direct:true, id:expect.any(String), name:"Alex", country:null}]);
    const card = await db.query("select name,email from people where id=$1",[inbox.requests[0].id]);
    expect(card.rows).toEqual([{name:"Tess",email:null}]);
    expect(await result("khairyat_answer_watch_request($1,$2,'declined',now())",[stranger,inbox.requests[0].id])).toBe(true);
    expect(await invite(a,publicStranger)).toBe("unavailable");
    expect(await invite(stranger,publicA)).toBe("saved");
    expect(await result("(select email from people where owner_id=$1 and contact_user_id=$2 and status='invited')",[stranger,a])).toBeNull();
    expect(await result("has_function_privilege('authenticated','khairyat_ghost_invite_buddy(uuid,uuid)','execute')")).toBe(false);
  });
  it("resolves a missed check-in for every watcher and broadcasts only invalidations", async () => {
    await db.exec("begin");
    try {
      await db.exec(`
        create table realtime.events(payload jsonb, topic text);
        create function realtime.send(jsonb,text,text,boolean) returns void language sql as $body$
          insert into realtime.events values ($1,$3);
        $body$;
      `);
      for (const viewer of [b,stranger]) await result("khairyat_inbox($1)",[viewer]);
      const checkin = (await db.query<{id:string}>(`insert into checkins(user_id,local_date,ask_at,remind_at,alert_at,status)
        values($1,'2026-09-01',now()-interval '2 hours',now()-interval '1 hour',now(),'missed') returning id`, [a])).rows[0].id;
      for (const watcher of [b,stranger]) {
        await db.query(`insert into notifications(user_id,kind,title,body,url,data)
          values($1,'missed_alert','K','Missed','/looking-out-for',jsonb_build_object('source',$2::text))`,[watcher,checkin]);
      }
      await db.query("update checkins set resolved_at=now() where id=$1",[checkin]);
      expect(await result("(select count(*)::int from notifications where kind='missed_alert' and read_at is not null and resolved_at is not null)")).toBe(2);
      const events = (await db.query<{payload:object;topic:string}>("select * from realtime.events")).rows;
      expect(events.map(e => e.payload)).toEqual([{}, {}, {}, {}]);
      expect(new Set(events.map(e => e.topic)).size).toBe(2);
    } finally { await db.exec("rollback"); }
  });

  it("isolates inbox reads and updates, rejects browser inserts and expires only old rows", async () => {
    await db.exec("begin");
    try {
      await db.exec("truncate notifications");
      await db.query("insert into notifications(user_id,kind,title,body,url,created_at) values ($1,'checked_in','K','a','/today',now()),($2,'club','K','b','/club',now()-interval '91 days')",[a,b]);
      await db.exec("set local test.member='"+a+"'; set local role authenticated");
      expect((await db.query("select body from notifications")).rows).toEqual([{body:"a"}]);
      expect((await db.query("update notifications set read_at=now() returning body")).rows).toEqual([{body:"a"}]);
      await db.exec("reset role; select khairyat_clean_inbox()");
      expect((await db.query("select body from notifications")).rows).toEqual([{body:"a"}]);
      await db.exec("set local role authenticated");
      await expect(db.exec("insert into notifications default values")).rejects.toThrow(/permission denied/);
    } finally { await db.exec("rollback"); }
  });
});

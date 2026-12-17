// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
import { issueShare, validShare } from "@/lib/checkin/share-code";
import { sections } from "@/lib/checkin/export";
import { PGlite } from "@electric-sql/pglite";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

const migration = (name: string) => readFileSync(new URL(`../../supabase/migrations/${name}.sql`, import.meta.url), "utf8");
const db = new PGlite();
const a = "475ba7d6-a309-4400-ae2d-451fcb726a62";
const b = "575ba7d6-a309-4400-ae2d-451fcb726a62";
describe("Launch schema access", () => {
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

    await db.exec(migration("20261201000000_waitlist"));
    for (const file of readdirSync(new URL("../../supabase/migrations/",import.meta.url)).sort()) {
      if(file >= "20261212000200" && file.endsWith(".sql")) await db.exec(migration(file.slice(0,-4)));
    }
    await db.exec("grant usage on schema auth to authenticated,anon");
    for(const [i,user] of [a,b].entries()){
      await db.query("insert into auth.users(id,email) values ($1,$2)",[user,"owner"+i+"@example.test"]);
      await db.query("insert into profiles(user_id,display_name,username,setup_pending,timezone) values ($1,'Example',$2,false,'UTC')",[user,"owner"+i]);
      await db.query("insert into people(owner_id,name,email,status) values ($1,'Example','other@example.test','accepted')",[user]);
      await db.query("insert into checkins(user_id,local_date,ask_at,remind_at,alert_at) values ($1,current_date,now(),now()+interval '1 hour',now()+interval '2 hours')",[user]);
      await db.query("insert into alerts(checkin_id,person_id,channel) select c.id,p.id,'push' from checkins c join people p on p.owner_id=c.user_id where c.user_id=$1",[user]);
      await db.query("insert into push_subscriptions(user_id,endpoint,auth,p256dh) values ($1,$2,'auth','key')",[user,"https://example.test/"+i]);
      await db.query("insert into notifications(user_id,kind,title,body,url) values ($1,'test','K','Test','/settings')",[user]);
    }
  },30000);
  it("does not act on another account's check-in or unrelated invitation", async () => {
    await db.exec("begin");
    try {
      await db.query("update people set status='invited', invited_at=now() where owner_id=$1",[b]);
      const check = await db.query("select (khairyat_check_in($1,id,now())).id from checkins where user_id=$2",[a,b]);
      expect(check.rows).toEqual([{id:null}]);
      const answer = await db.query("select khairyat_answer_watch_request($1,id,'accepted',now()) as ok from people where owner_id=$2",[a,b]);
      expect(answer.rows).toEqual([{ok:false}]);
    } finally { await db.exec("rollback"); }
  });
  it("queues a single Club prompt only on first qualification and rechecks membership", async () => {
    await db.exec("begin");
    try {
      const jobs = async () => (await db.query("select id from notification_jobs where owner_id=$1 and kind='club-unlock'",[a])).rows;
      const eligible = async () => (await db.query("select khairyat_club_can_join($1) as ok",[a])).rows;
      const accept = async () => {
        await db.query("update people set status='invited',invited_at=now() where owner_id=$1",[a]);
        await db.query("update people set status='accepted',accepted_at=now() where owner_id=$1",[a]);
      };
      expect(await jobs()).toHaveLength(0);
      await db.exec("update app_settings set club_enabled=true");
      expect(await eligible()).toEqual([{ok:true}]);
      expect(await jobs()).toHaveLength(0);
      await accept();
      await accept();
      expect(await jobs()).toHaveLength(1);
      await db.exec("update app_settings set club_enabled=false");
      expect(await eligible()).toEqual([{ok:false}]);
      await db.exec("update app_settings set club_enabled=true");
      await db.query("select khairyat_club_join($1,'1990-01-01','A','PK',true)",[a]);
      expect(await eligible()).toEqual([{ok:false}]);
      await db.exec("set local role service_role");
      expect(await eligible()).toEqual([{ok:false}]);
    } finally { await db.exec("rollback"); }
  });
  it("unlocks the Club after exactly one acceptance, never on send", async () => {
    await db.exec("begin");
    try {
      await db.exec("update app_settings set club_enabled=true");
      const join = async () => (await db.query("select khairyat_club_join($1,'1990-01-01','A','PK',true) as status",[a])).rows;
      await db.query("update people set status='invited', invited_at=now() where owner_id=$1",[a]);
      expect(await join()).toEqual([{status:"locked"}]);
      await db.query("update people set status='accepted', accepted_at=now() where owner_id=$1",[a]);
      expect(await join()).toEqual([{status:"saved"}]);
      expect((await db.query("select khairyat_club_active($1) as active",[a])).rows).toEqual([{active:true}]);
    } finally { await db.exec("rollback"); }
  });
  it("saves one private reminder until link rotation or expiry", async () => {
    await db.exec("begin");
    try {
      const code = (await db.query<{code:string}>("select khairyat_inbox($1)->>'token' as code",[a])).rows[0].code;
      const save = () => db.query("select khairyat_save_link($1,$2,null,'example',now()+interval '1 day')",[b,code]);
      const count = async (id: string) => (await db.query("select jsonb_array_length(khairyat_inbox($1)->'links') as n",[id])).rows;
      await save();
      await save();
      expect(await count(a)).toEqual([{n:0}]);
      expect(await count(b)).toEqual([{n:1}]);
      await db.exec("update pending_links set expires_at=now(); select khairyat_clean_inbox()");
      expect(await count(b)).toEqual([{n:0}]);
      await save();
      await db.query("update invite_links set short_code=khairyat_short_code() where user_id=$1",[a]);
      expect(await count(b)).toEqual([{n:0}]);
    } finally { await db.exec("rollback"); }
  });
  it("checks export projections against the migrated schema", async () => {
    for(const [table, owner, key, fields] of sections) {
      const columns = fields.split(",alerts!")[0];
      await db.query("select "+columns+" from "+table+" where "+owner+"=$1 order by "+key,[a]);
    }
    await db.query("select channel,sent_at,delivery_status,resolved_at from alerts");
  });
  it("erases the auth account and indirect personal records while preserving unrelated data",async()=>{
    await db.exec("begin");
    try {
      await db.exec(`
        insert into push_deliveries(user_id,kind,result) values ('${a}','ask','accepted');
        insert into account_keys(user_id,key_hash) values ('${a}','fixture');
        insert into people(owner_id,name,email,status,contact_user_id)
          values ('${b}','Linked','owner0@example.test','accepted','${a}');
        insert into club_members(user_id,letter,is_adult,birth_year,rules_accepted_at)
          values ('${a}','A',true,1990,now()), ('${b}','B',true,1990,now());
        insert into club_pairs(member_a,member_b,requested_by,state) values ('${a}','${b}','${a}','kept');
        insert into buddy_messages(pair_id,sender_member_id,body) select id,'${a}','private fixture' from club_pairs;
        insert into ghost_room_stats(pair_id,ended_at,both_entered,outcome) select id,now(),true,'kept' from club_pairs;
        insert into club_reports(reporter_member_id,reported_member_id,source,reason,details)
          values ('${b}','${a}','profile','other','private fixture');
        insert into admin_audit_log(actor_email,action,target,note)
          values ('admin@example.test','pause','${a}','private fixture');
        delete from auth.users where id='${a}';
      `);
      // Only B's pre-existing acceptance may remain.
      expect((await db.query("select data->>'person' as id from notifications where data ? 'person'")).rows)
        .toEqual((await db.query("select id from people where owner_id=$1 and contact_user_id is null",[b])).rows);
      const tables=(await db.query<{tablename:string}>("select tablename from pg_tables where schemaname='public'")).rows;
      for(const name of ["auth.users",...tables.map(r=>r.tablename)]){
        const rows = JSON.stringify((await db.query("select * from "+name)).rows);
        expect(rows,name).not.toContain(a);
        expect(rows,name).not.toMatch(/owner0@example|private fixture/);
      }
      for(const name of ["club_reports","buddy_messages","ghost_room_stats","push_deliveries","account_keys"])
        expect((await db.query("select * from "+name)).rows,name).toHaveLength(0);
      for(const name of ["auth.users","profiles","people","checkins","push_subscriptions","club_members","person_alerts"])
        expect((await db.query("select * from "+name)).rows,name).toHaveLength(1);
    } finally { await db.exec("rollback"); }
  });
  it.each([false, true])("accepts a signed share as service_role without auth table access (pending email %s)", async pending => {
    await db.exec("begin");
    try {
      await db.query("delete from push_subscriptions where user_id=$1",[b]);
      if (pending) await db.query("insert into people(owner_id,name,email,status,invited_at) values ($1,'Guest','owner1@example.test','invited',now())",[a]);
      const code = (await db.query<{code:string}>("select khairyat_inbox($1)->>'token' as code",[a])).rows[0].code;
      const now = Date.now();
      const token = issueShare(code,a,now,"fixture");
      expect(validShare(token,a,now,"fixture")).toBe(true);
      expect((await db.query("select has_table_privilege('service_role','auth.users','select') as readable")).rows).toEqual([{readable:false}]);
      await db.exec("set local role service_role");
      const accept = async () => (await db.query<{person:string}>("select khairyat_accept_link($1,$2) as person",[b,token.split("~")[0]])).rows[0].person;
      await db.query("select khairyat_save_link($1,$2,null,'fixture',now()+interval '1 day')",[b,code]);
      const person = await accept();
      expect(person).toBeTruthy();
      expect(await accept()).toBe(person);
      expect((await db.query("select * from pending_links where viewer_id=$1",[b])).rows).toHaveLength(0);
      await db.exec("reset role");
      expect((await db.query("select * from notification_jobs where person_id=$1 and kind='invite-accepted'",[person])).rows).toHaveLength(1);
      const rows = await db.query("select id,status from people where owner_id=$1 and contact_user_id=$2",[a,b]);
      expect(rows.rows).toEqual([{id:person,status:"accepted"}]);
      expect((await db.query("select channel from khairyat_alert_channels($1) where person_id=$2",[a,person])).rows).toEqual([{channel:"off"}]);
      expect((await db.query("select count(*)::int as n from khairyat_looking_out_for($1,now())",[b])).rows).toEqual([{n:1}]);
    } finally { await db.exec("rollback"); }
  });
  afterAll(()=>db.close());

  it("requires RLS and fixed definer paths with no unexpected browser execute grants",async()=>{
    expect((await db.query("select tablename from pg_tables where schemaname='public' and not rowsecurity")).rows).toEqual([]);
    const unsafe=await db.query(`select proname from pg_proc where pronamespace='public'::regnamespace and prosecdef and
      (not coalesce('search_path=""'=any(proconfig),false) or
       (proname <> 'khairyat_ghost_can_subscribe' and
        (has_function_privilege('anon',oid,'execute') or has_function_privilege('authenticated',oid,'execute'))))`);
    expect(unsafe.rows).toEqual([]);
  });
  it.each([null,a,b])("checks every table as %s",async user=>{
    const tables=(await db.query<{tablename:string}>("select tablename from pg_tables where schemaname='public'")).rows;
    expect(tables.length).toBeGreaterThan(25);
    const allowed=["profiles","people","checkins","alerts","push_subscriptions","notifications"];
    await db.exec("begin");
    try {
      if(user) await db.query("select set_config('test.member',$1,true)",[user]);
      await db.exec(user?"set local role authenticated":"set local role anon");
      for(const {tablename:name} of tables){
        const rights=await db.query<{read:boolean;write:boolean;modify:boolean}>(`select has_any_column_privilege($1,'SELECT') as read,
          has_any_column_privilege($1,'INSERT') or has_table_privilege($1,'DELETE,TRUNCATE') as write,
          has_any_column_privilege($1,'UPDATE') as modify`,[name]);
        expect(rights.rows[0],name).toEqual({read:!!user&&allowed.includes(name),write:false,modify:!!user&&name==="notifications"});
        if(!user || !allowed.includes(name)) {
          await db.exec("savepoint denied");
          await expect(db.query("select * from public."+name)).rejects.toThrow(/permission denied/);
          await db.exec("rollback to savepoint denied");
        }else{
          const query=name==="alerts"?"select user_id as owner from alerts join checkins on checkin_id=checkins.id":
            "select "+(name==="people"?"owner_id":"user_id")+" as owner from public."+name;
          expect((await db.query("select distinct owner from ("+query+") own")).rows,name).toEqual([{owner:user}]);
        }
      }
      if(user)expect((await db.query("update notifications set read_at=now() returning user_id")).rows).toEqual([{user_id:user},{user_id:user}]);
    } finally {await db.exec("rollback");}
  },20000);
});

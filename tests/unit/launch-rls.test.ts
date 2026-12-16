// @vitest-environment node
import { readdirSync, readFileSync } from "node:fs";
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

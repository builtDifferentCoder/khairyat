alter table public.checkins add column wa_planned text[] not null default '{}';
alter table public.checkins add column wa_local_day date;
create unique index checkins_parent_local_day_idx on public.checkins(parent_id, wa_local_day) where wa_local_day is not null;
alter table public.message_log add column event_key text unique;

create table public.whatsapp_jobs (
  id uuid primary key default gen_random_uuid(),
  job_key text not null unique,
  checkin_id uuid not null references public.checkins on delete cascade,
  contact_id uuid references public.contacts on delete cascade,
  kind text not null check (kind in ('checkin','reminder','missed','help','backup','thanks')),
  channel text not null default 'whatsapp' check (channel in ('whatsapp','email')),
  created_at timestamptz not null,
  inbound_at timestamptz,
  run_at timestamptz not null,
  failures integer not null default 0,
  claim_token uuid,
  lease_until timestamptz,
  finished_at timestamptz,
  provider_id text
);
create index whatsapp_jobs_due_idx on public.whatsapp_jobs(run_at) where finished_at is null;
create index whatsapp_jobs_checkin_idx on public.whatsapp_jobs(checkin_id);
create index whatsapp_jobs_provider_idx on public.whatsapp_jobs(provider_id) where provider_id is not null;

create table public.whatsapp_heartbeats (
  id bigint generated always as identity primary key,
  tick_at timestamptz not null,
  state text not null check (state in ('ok','disabled','error'))
);
create index whatsapp_heartbeats_tick_idx on public.whatsapp_heartbeats(tick_at desc);

alter table public.whatsapp_jobs enable row level security;
alter table public.whatsapp_heartbeats enable row level security;
revoke all on public.whatsapp_jobs, public.whatsapp_heartbeats from anon, authenticated;
grant all on public.whatsapp_jobs, public.whatsapp_heartbeats to service_role;
grant all on public.message_log to service_role;
grant select on public.parents, public.contacts to service_role;
grant select, insert, update on public.checkins, public.alerts to service_role;

create function public.wa_create_checkin(p_parent uuid, p_scheduled timestamptz, p_local_day date)
returns void language sql set search_path = '' as $$
  insert into public.checkins(parent_id, scheduled_at, wa_local_day)
    select p.id, p_scheduled, p_local_day from public.parents p where p.id = p_parent and p.active
      and not exists (select 1 from public.checkins c where c.parent_id = p.id and c.wa_local_day is null
        and c.scheduled_at between p_scheduled - interval '1 day' and p_scheduled + interval '1 day'
        and (c.scheduled_at at time zone p.timezone)::date = p_local_day)
    on conflict do nothing;
$$;

create function public.wa_plan(p_id uuid, p_status text, p_stage text, p_contacts uuid[], p_now timestamptz)
returns void language plpgsql set search_path = '' as $$
declare c public.checkins; recipient uuid; job_id uuid;
begin
  select * into c from public.checkins where id = p_id for update;
  if not found or c.status <> p_status or p_stage = any(c.wa_planned) or
     exists (select 1 from public.alerts where checkin_id = p_id and acknowledged_at is not null) then return; end if;

  update public.checkins set wa_planned = array_append(wa_planned, p_stage),
    status = case when p_stage = 'missed' then 'missed' else status end where id = p_id;

  if p_stage in ('checkin', 'reminder') then
    insert into public.whatsapp_jobs(job_key, checkin_id, kind, created_at, run_at)
      values (p_id || ':' || p_stage, p_id, p_stage, p_now, p_now);
    return;
  end if;

  for recipient in select id from public.contacts where parent_id = c.parent_id and id = any(p_contacts) loop
    insert into public.whatsapp_jobs(job_key, checkin_id, kind, contact_id, created_at, run_at)
      values (p_id || ':' || p_stage || ':' || recipient, p_id, p_stage, recipient, p_now, p_now)
      returning id into job_id;
    insert into public.alerts(id, checkin_id, contact_id, channel) values (job_id, p_id, recipient, 'whatsapp');
  end loop;
end;
$$;

create function public.wa_claim(p_now timestamptz, p_checkin uuid default null)
returns setof public.whatsapp_jobs language sql set search_path = '' as $$
  update public.whatsapp_jobs set claim_token = gen_random_uuid(), lease_until = p_now + interval '2 minutes'
  where id = (
    select id from public.whatsapp_jobs
    where finished_at is null and run_at <= p_now and (lease_until is null or lease_until <= p_now)
      and (p_checkin is null or checkin_id = p_checkin)
    order by case kind when 'help' then 0 when 'thanks' then 1 else 2 end, run_at, id
    for update skip locked limit 1
  ) returning *;
$$;

create function public.wa_running(p_id uuid, p_claim uuid, p_now timestamptz)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.whatsapp_jobs j join public.checkins c on c.id = j.checkin_id
    join public.parents p on p.id = c.parent_id
    where j.id = p_id and j.claim_token = p_claim and j.lease_until > p_now and j.finished_at is null and p.active
      and (j.kind = 'thanks' or (
        not exists (select 1 from public.alerts a where a.checkin_id = c.id and a.acknowledged_at is not null)
        and case j.kind
          when 'help' then c.status = 'needs_help'
          when 'missed' then c.status = 'missed'
          when 'backup' then c.status = 'missed'
          else c.status in ('scheduled', 'sent', 'reminded') and (
            p_now < c.scheduled_at + make_interval(mins => p.alert_after_min))
        end
      ))
  );
$$;

create function public.wa_finish(p_id uuid, p_claim uuid, p_now timestamptz, p_result jsonb)
returns void language plpgsql set search_path = '' as $$
declare j public.whatsapp_jobs; delivery jsonb := p_result->'delivery';
begin
  select * into j from public.whatsapp_jobs where id = p_id and claim_token = p_claim for update;
  if not found or j.finished_at is not null then return; end if;

  if p_result ? 'error' then
    insert into public.message_log(event_key, direction, template, raw_payload)
      values ('failure:' || p_claim, 'out', j.kind, jsonb_build_object('channel', j.channel, 'error', p_result->>'error', 'job_id', j.id));
  end if;
  if p_result ? 'retryAt' then
    update public.whatsapp_jobs set failures = failures + 1, run_at = (p_result->>'retryAt')::timestamptz,
      claim_token = null, lease_until = null where id = p_id;
    return;
  end if;
  if p_result @> '{"fallBack": true}' then
    update public.whatsapp_jobs set channel = 'email', failures = 0, run_at = p_now,
      claim_token = null, lease_until = null where id = p_id;
    update public.alerts set channel = 'email' where id = p_id;
    return;
  end if;

  update public.whatsapp_jobs set finished_at = p_now, provider_id = delivery->>'id' where id = p_id;
  if delivery is null then return; end if;
  insert into public.message_log(event_key, direction, wa_message_id, template, cost_usd, raw_payload)
    values ('send:' || p_claim, 'out', case when j.channel = 'whatsapp' then delivery->>'id' end,
      j.kind, (delivery->>'cost')::numeric, delivery->'payload');
  if j.contact_id is not null then
    update public.alerts set sent_at = p_now where id = p_id;
  elsif j.kind = 'checkin' then
    update public.checkins set sent_at = coalesce(sent_at, p_now), wa_message_id = delivery->>'id',
      status = case when status = 'scheduled' then 'sent' else status end where id = j.checkin_id;
  elsif j.kind = 'reminder' then
    update public.checkins set sent_at = coalesce(sent_at, p_now),
      status = case when status in ('scheduled', 'sent') then 'reminded' else status end where id = j.checkin_id;
  end if;
end;
$$;

create function public.wa_reply(p_message text, p_checkin uuid, p_phone text, p_answer text,
  p_at timestamptz, p_now timestamptz, p_payload jsonb)
returns boolean language plpgsql set search_path = '' as $$
declare c public.checkins; event_id uuid;
begin
  insert into public.message_log(event_key, direction, wa_message_id, raw_payload, cost_usd)
    values ('in:' || p_message, 'in', p_message, p_payload, 0)
    on conflict (event_key) do nothing returning id into event_id;
  if event_id is null then return false; end if;

  select c0.* into c from public.checkins c0 join public.parents p on p.id = c0.parent_id
    where c0.id = p_checkin and p.active and p.whatsapp_number = p_phone for update of c0;
  if not found or p_at < c.scheduled_at or p_at > p_now or p_at < p_now - interval '24 hours'
    or c.scheduled_at < p_now - interval '24 hours' or p_at < c.replied_at
    or not exists (select 1 from public.whatsapp_jobs where checkin_id = p_checkin
      and kind in ('checkin', 'reminder') and claim_token is not null) then return false; end if;

  update public.checkins set status = case when p_answer = 'help' then 'needs_help' else 'replied_ok' end,
    replied_at = p_at where id = p_checkin;
  insert into public.whatsapp_jobs(job_key, checkin_id, kind, created_at, run_at, inbound_at)
    values ('reply:' || p_message, p_checkin, 'thanks', p_now, p_now, p_at);
  return true;
end;
$$;

create function public.wa_ack(p_id uuid, p_now timestamptz)
returns boolean language plpgsql set search_path = '' as $$
declare checkin uuid; changed uuid;
begin
  select checkin_id into checkin from public.alerts where id = p_id;
  if not found then return false; end if;
  perform 1 from public.checkins where id = checkin for update;
  update public.alerts set acknowledged_at = p_now where id = p_id and acknowledged_at is null returning id into changed;
  return changed is not null;
end;
$$;

create function public.wa_delivery_status(p_key text, p_message text, p_payload jsonb, p_cost numeric, p_failed boolean, p_now timestamptz)
returns void language plpgsql set search_path = '' as $$
declare j public.whatsapp_jobs; event_id uuid;
begin
  insert into public.message_log(event_key, direction, wa_message_id, raw_payload, cost_usd)
    values (p_key, 'out', p_message, p_payload, p_cost)
    on conflict (event_key) do nothing returning id into event_id;
  if event_id is null or not p_failed then return; end if;

  select * into j from public.whatsapp_jobs where provider_id = p_message and channel = 'whatsapp' for update;
  if not found then return; end if;
  update public.alerts set sent_at = null where id = j.id;
  if j.failures < 3 then
    update public.whatsapp_jobs set failures = failures + 1, run_at = p_now + make_interval(mins => (1 << j.failures)),
      claim_token = null, lease_until = null, finished_at = null, provider_id = null where id = j.id;
  elsif exists (select 1 from public.contacts where id = j.contact_id and email is not null) then
    update public.whatsapp_jobs set channel = 'email', failures = 0, run_at = p_now,
      claim_token = null, lease_until = null, finished_at = null, provider_id = null where id = j.id;
    update public.alerts set channel = 'email' where id = j.id;
  end if;
end;
$$;

revoke all on function public.wa_plan(uuid,text,text,uuid[],timestamptz), public.wa_claim(timestamptz,uuid),
  public.wa_running(uuid,uuid,timestamptz), public.wa_finish(uuid,uuid,timestamptz,jsonb),
  public.wa_reply(text,uuid,text,text,timestamptz,timestamptz,jsonb), public.wa_ack(uuid,timestamptz) from public, anon, authenticated;
grant execute on function public.wa_plan(uuid,text,text,uuid[],timestamptz), public.wa_claim(timestamptz,uuid),
  public.wa_running(uuid,uuid,timestamptz), public.wa_finish(uuid,uuid,timestamptz,jsonb),
  public.wa_reply(text,uuid,text,text,timestamptz,timestamptz,jsonb), public.wa_ack(uuid,timestamptz) to service_role;
revoke all on function public.wa_create_checkin(uuid,timestamptz,date) from public, anon, authenticated;
grant execute on function public.wa_create_checkin(uuid,timestamptz,date) to service_role;
revoke all on function public.wa_delivery_status(text,text,jsonb,numeric,boolean,timestamptz) from public, anon, authenticated;
grant execute on function public.wa_delivery_status(text,text,jsonb,numeric,boolean,timestamptz) to service_role;

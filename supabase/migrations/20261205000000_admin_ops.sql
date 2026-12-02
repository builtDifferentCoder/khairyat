create table public.whatsapp_manual_queue (
  job_id uuid primary key references public.whatsapp_jobs on delete cascade,
  name text not null,
  phone text not null check (phone ~ '^\+[1-9][0-9]{6,14}$'),
  body text not null,
  language text not null check (language in ('en','ur')),
  queued_at timestamptz not null,
  sent_at timestamptz
);
alter table public.whatsapp_manual_queue enable row level security;
revoke all on public.whatsapp_manual_queue from anon, authenticated;
grant select, insert, update on public.whatsapp_manual_queue to service_role;
grant select on public.accounts, public.waitlist to service_role;
alter table public.checkins add column manual_no_reply_at timestamptz;

create function public.wa_plan_manual(p_id uuid, p_status text, p_stage text, p_contacts uuid[], p_now timestamptz)
returns void language plpgsql set search_path = '' as $$
declare email_job uuid; recipient uuid;
begin
  perform public.wa_plan(p_id,p_status,p_stage,p_contacts,p_now);
  if p_stage not in ('missed','help','backup') then return; end if;
  for email_job, recipient in
    insert into public.whatsapp_jobs(job_key,checkin_id,contact_id,kind,channel,created_at,run_at)
    select j.job_key || ':email',j.checkin_id,j.contact_id,j.kind,'email',p_now,p_now
    from public.whatsapp_jobs j join public.contacts ct on ct.id = j.contact_id
    where j.checkin_id = p_id and j.kind = p_stage and j.channel = 'whatsapp' and ct.email is not null
      and not exists (select 1 from public.alerts a where a.checkin_id = p_id and a.acknowledged_at is not null)
    on conflict (job_key) do nothing returning id,contact_id
  loop
    insert into public.alerts(id,checkin_id,contact_id,channel) values(email_job,p_id,recipient,'email');
  end loop;
end;
$$;

create function public.wa_manual_valid(p_id uuid,p_now timestamptz)
returns boolean language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.whatsapp_manual_queue q join public.whatsapp_jobs j on j.id=q.job_id
    join public.checkins c on c.id=j.checkin_id join public.parents p on p.id=c.parent_id
    left join public.contacts ct on ct.id=j.contact_id
    where q.job_id=p_id and q.sent_at is null and p.active
      and q.phone=case when j.contact_id is null then p.whatsapp_number else ct.whatsapp_number end
      and case when j.kind='thanks' then p_now < j.inbound_at + interval '24 hours' else
        not exists(select 1 from public.alerts a where a.checkin_id=c.id and a.acknowledged_at is not null)
        and case j.kind
          when 'help' then c.status='needs_help' and p_now < j.created_at + interval '24 hours'
          when 'missed' then c.status='missed' and p_now < c.scheduled_at + interval '24 hours'
          when 'backup' then c.status='missed' and p_now < c.scheduled_at + interval '24 hours'
          when 'checkin' then c.status='scheduled' and p_now < c.scheduled_at + make_interval(mins => p.alert_after_min)
          else c.status in ('scheduled','sent') and p_now < c.scheduled_at + make_interval(mins => p.alert_after_min)
        end
      end
  );
$$;

create function public.wa_manual_enqueue(p_id uuid,p_claim uuid,p_now timestamptz,p_name text,p_phone text,p_body text,p_language text)
returns void language plpgsql set search_path = '' as $$
begin
  update public.whatsapp_jobs set finished_at=p_now, claim_token=null, lease_until=null
    where id=p_id and claim_token=p_claim and finished_at is null and channel='whatsapp';
  if found then
    insert into public.whatsapp_manual_queue values(p_id,p_name,p_phone,p_body,p_language,p_now,null);
  end if;
end;
$$;

create function public.wa_manual_list(p_now timestamptz)
returns table(id uuid, "checkinId" uuid, kind text, name text, phone text, text text, language text, "createdAt" timestamptz)
language sql stable set search_path = '' as $$
  select q.job_id,j.checkin_id,j.kind,q.name,q.phone,q.body,q.language,q.queued_at
    from public.whatsapp_manual_queue q join public.whatsapp_jobs j on j.id=q.job_id
    where q.sent_at is null and public.wa_manual_valid(q.job_id,p_now) order by q.queued_at,q.job_id;
$$;

create function public.wa_manual_mark(p_id uuid,p_now timestamptz)
returns boolean language plpgsql set search_path = '' as $$
declare claim uuid := gen_random_uuid();
begin
  -- Serialize with reply/ack transactions before marking the outgoing job.
  perform 1 from public.checkins c join public.whatsapp_jobs j on j.checkin_id=c.id where j.id=p_id for update of c;
  perform 1 from public.whatsapp_manual_queue where job_id=p_id and sent_at is null for update;
  if not found or not public.wa_manual_valid(p_id,p_now) then return false; end if;
  update public.whatsapp_jobs set finished_at=null,claim_token=claim where id=p_id;
  perform public.wa_finish(p_id,claim,p_now,jsonb_build_object('delivery',jsonb_build_object(
    'id','manual:' || p_id,'cost',0,'payload',jsonb_build_object('source','manual'))));
  update public.whatsapp_manual_queue set sent_at=p_now where job_id=p_id;
  return true;
end;
$$;

create function public.wa_manual_no_reply(p_id uuid,p_now timestamptz)
returns boolean language plpgsql set search_path = '' as $$
begin
  update public.checkins set manual_no_reply_at=p_now where id=p_id and status in ('sent','reminded','missed')
    and sent_at is not null and scheduled_at <= p_now and scheduled_at > p_now - interval '24 hours';
  return found;
end;
$$;

alter function public.wa_reply(text,uuid,text,text,timestamptz,timestamptz,jsonb) rename to wa_reply_core;
create function public.wa_reply(p_message text,p_checkin uuid,p_phone text,p_answer text,p_at timestamptz,p_now timestamptz,p_payload jsonb)
returns boolean language plpgsql set search_path = '' as $$
begin
  if p_message like 'manual:%' then
    perform 1 from public.checkins where id=p_checkin and sent_at is not null
      and status <> case when p_answer='help' then 'needs_help' else 'replied_ok' end for update;
    if not found then return false; end if;
  end if;
  return public.wa_reply_core(p_message,p_checkin,p_phone,p_answer,p_at,p_now,p_payload);
end;
$$;

create function public.admin_overview(p_now timestamptz)
returns jsonb language sql stable set search_path = '' as $$
  select jsonb_build_object(
    'accounts',(select count(*) from public.accounts),
    'activeParents',(select count(*) from public.parents where active),
    'statuses',coalesce((select jsonb_object_agg(status,total) from (
      select c.status,count(*) total from public.checkins c join public.parents p on p.id=c.parent_id
      where c.scheduled_at between p_now-interval '26 hours' and p_now+interval '26 hours'
        and (c.scheduled_at at time zone p.timezone)::date=(p_now at time zone p.timezone)::date
      group by c.status
    ) counts),'{}'::jsonb),
    'openAlerts',(select count(*) from public.alerts a join public.checkins c on c.id=a.checkin_id
      where a.sent_at is not null and c.status <> 'replied_ok'
        and not exists (select 1 from public.alerts acknowledged where acknowledged.checkin_id=c.id and acknowledged.acknowledged_at is not null)),
    'failedSends',(select count(*) from public.message_log where created_at >= date_trunc('day',p_now at time zone 'Asia/Karachi') at time zone 'Asia/Karachi'
      and (event_key like 'failure:%' or event_key like 'status:%:failed:%')),
    'monthlyCost',(select coalesce(sum(cost),0) from (
      select max(cost_usd) cost from public.message_log where direction='out' and cost_usd is not null
        and created_at >= date_trunc('month',p_now at time zone 'Asia/Karachi') at time zone 'Asia/Karachi'
      group by coalesce(wa_message_id,id::text)
    ) costs)
  );
$$;

revoke all on function public.wa_plan_manual(uuid,text,text,uuid[],timestamptz),public.wa_manual_valid(uuid,timestamptz),
  public.wa_manual_enqueue(uuid,uuid,timestamptz,text,text,text,text),public.wa_manual_list(timestamptz),
  public.wa_manual_mark(uuid,timestamptz),public.wa_manual_no_reply(uuid,timestamptz),
  public.wa_reply(text,uuid,text,text,timestamptz,timestamptz,jsonb),public.admin_overview(timestamptz) from public,anon,authenticated;
grant execute on function public.wa_plan_manual(uuid,text,text,uuid[],timestamptz),public.wa_manual_valid(uuid,timestamptz),
  public.wa_manual_enqueue(uuid,uuid,timestamptz,text,text,text,text),public.wa_manual_list(timestamptz),
  public.wa_manual_mark(uuid,timestamptz),public.wa_manual_no_reply(uuid,timestamptz),
  public.wa_reply(text,uuid,text,text,timestamptz,timestamptz,jsonb),public.admin_overview(timestamptz) to service_role;

begin;

alter table public.profiles add column shared_phone text
  check (shared_phone is null or shared_phone ~ '^\+[1-9][0-9]{7,14}$');
alter table public.checkins
  add column resolved_at timestamptz,
  add column resolved_by_person_id uuid references public.people (id) on delete set null;

create table public.notification_jobs (
  id bigint generated always as identity primary key,
  delivery_key text not null unique,
  kind text not null check (kind in ('invite', 'ask', 'reminder', 'missed', 'reached', 'checked-in')),
  owner_id uuid not null references public.profiles (user_id) on delete cascade,
  checkin_id uuid references public.checkins (id) on delete cascade,
  person_id uuid references public.people (id) on delete cascade,
  invite_version timestamptz,
  created_at timestamptz not null default now(),
  available_at timestamptz not null default now(),
  lease_id uuid,
  attempts integer not null default 0,
  finished_at timestamptz,
  sent_at timestamptz,
  mail_payload jsonb,
  channel text check (channel in ('push', 'email')),
  result text
);
create index notification_jobs_available_idx on public.notification_jobs (available_at, id) where finished_at is null;
create index notification_jobs_checkin_idx on public.notification_jobs (checkin_id, kind);
alter table public.notification_jobs enable row level security;
revoke all on public.notification_jobs from public, anon, authenticated;
grant all on public.notification_jobs to service_role;

create function public.khairyat_queue_invite() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status = 'invited' and new.invited_at is not null then
    if tg_op = 'INSERT' or old.invited_at is distinct from new.invited_at or old.status <> 'invited' then
      insert into public.notification_jobs (delivery_key, kind, owner_id, person_id, invite_version)
      values ('invite:' || new.id || ':' || extract(epoch from new.invited_at), 'invite', new.owner_id, new.id, new.invited_at)
      on conflict (delivery_key) do nothing;
    end if;
  end if;
  return new;
end;
$$;
create trigger queue_person_invite after insert or update of status, invited_at on public.people
  for each row execute function public.khairyat_queue_invite();

-- Invite requests created before mail delivery was deployed are still eligible.
insert into public.notification_jobs (delivery_key, kind, owner_id, person_id, invite_version)
select 'invite:' || id || ':' || extract(epoch from invited_at), 'invite', owner_id, id, invited_at
from public.people where status = 'invited' and invited_at >= now() - interval '14 days'
on conflict (delivery_key) do nothing;

create function public.khairyat_tick(p_now timestamptz)
returns void language plpgsql set search_path = '' as $$
declare
  owner uuid;
  settings public.profiles;
  item public.checkins;
  day date;
  event text;
begin
  for owner in
    select p.user_id
    from public.profiles p
    cross join lateral (select (p_now at time zone p.timezone)::date as local_day) current_day
    where p.deleted_at is null and (
      not exists (
        select 1 from public.checkins c where c.user_id = p.user_id and c.local_date = current_day.local_day
      )
      or (
        (p.paused_until is null or p.paused_until < current_day.local_day)
        and exists (
          select 1 from public.checkins c where c.user_id = p.user_id and c.status = 'pending'
            and c.local_date between current_day.local_day - 1 and current_day.local_day
            and c.ask_at <= p_now
            and (c.alert_at <= p_now or (c.local_date = current_day.local_day and
              (c.asked_at is null or (c.reminded_at is null and c.remind_at <= p_now))))
        )
      )
    )
    order by p.user_id
  loop
    if not pg_try_advisory_xact_lock(hashtextextended(owner::text, 0)) then continue; end if;
    select * into settings from public.profiles where user_id = owner and deleted_at is null;
    if not found then continue; end if;

    perform public.khairyat_ensure_checkin(owner, p_now);
    day := (p_now at time zone settings.timezone)::date;
    if settings.paused_until >= day then continue; end if;

    for item in select * from public.checkins
      where user_id = owner and local_date between day - 1 and day
        and status = 'pending' and ask_at <= p_now
      order by local_date
    loop
      if item.alert_at <= p_now then
        update public.checkins set status = 'missed' where id = item.id;
        insert into public.notification_jobs (delivery_key, kind, owner_id, checkin_id, person_id)
        select 'missed:' || item.id || ':' || p.id, 'missed', owner, item.id, p.id
        from public.people p where p.owner_id = owner and p.status = 'accepted'
        on conflict (delivery_key) do nothing;
      elsif item.local_date = day then
        event := null;
        if item.asked_at is null then
          update public.checkins set asked_at = p_now where id = item.id;
          event := 'ask';
        elsif item.reminded_at is null and item.remind_at <= p_now then
          update public.checkins set reminded_at = p_now where id = item.id;
          event := 'reminder';
        end if;
        if event is not null then
          insert into public.notification_jobs (delivery_key, kind, owner_id, checkin_id)
          values (event || ':' || item.id, event, owner, item.id)
          on conflict (delivery_key) do nothing;
        end if;
      end if;
    end loop;
  end loop;
end;
$$;

create function public.khairyat_claim_notifications(p_lease uuid, p_limit integer)
returns setof public.notification_jobs language sql set search_path = '' as $$
  with exhausted as (
    update public.notification_jobs
    set finished_at = now(), lease_id = null, result = 'failed', mail_payload = null
    where finished_at is null and attempts >= 8 and available_at <= now()
  ), ready as (
    select id from public.notification_jobs
    where finished_at is null and attempts < 8 and available_at <= now()
    order by available_at, id
    limit least(greatest(p_limit, 0), 50)
    for update skip locked
  )
  update public.notification_jobs j
  set lease_id = p_lease, available_at = now() + interval '2 minutes', attempts = attempts + 1
  from ready where j.id = ready.id
  returning j.*;
$$;

-- Reached and checked-in are different events. A contact never creates a user's check-in.
create function public.khairyat_queue_followup(p_id uuid, p_person uuid, p_kind text)
returns void language sql set search_path = '' as $$
  insert into public.notification_jobs (delivery_key, kind, owner_id, checkin_id, person_id)
  select p_kind || ':' || c.id || ':' || p.id, p_kind, c.user_id, c.id, p.id
  from public.checkins c join public.people p on p.owner_id = c.user_id
  where c.id = p_id and p.status = 'accepted' and p.id is distinct from p_person
    and (
      p_kind = 'reached' or exists (
        select 1 from public.alerts a where a.checkin_id = c.id and a.person_id = p.id and a.delivery_status = 'sent'
      )
    )
  on conflict (delivery_key) do nothing;
$$;

create function public.khairyat_on_late_checkin() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.status = 'missed' and new.status = 'checked_in' then
    update public.alerts set resolved_at = coalesce(resolved_at, new.checked_in_at) where checkin_id = new.id;
    perform public.khairyat_queue_followup(new.id, null, 'checked-in');
  end if;
  return new;
end;
$$;
create trigger late_checkin after update of status on public.checkins
  for each row execute function public.khairyat_on_late_checkin();

create function public.khairyat_resolve_alert(p_id uuid, p_person uuid, p_now timestamptz)
returns boolean language plpgsql set search_path = '' as $$
declare
  owner uuid;
begin
  select c.user_id into owner from public.checkins c join public.people p on p.owner_id = c.user_id
    where c.id = p_id and p.id = p_person and p.status = 'accepted';
  if not found then return false; end if;
  perform pg_advisory_xact_lock(hashtextextended(owner::text, 0));
  update public.checkins c
    set resolved_at = p_now, resolved_by_person_id = p_person
    where c.id = p_id and c.status = 'missed' and c.resolved_at is null
      and exists (select 1 from public.people p where p.id = p_person and p.status = 'accepted');
  if not found then return false; end if;

  update public.alerts set resolved_at = p_now, resolved_by_person_id = p_person where checkin_id = p_id;
  perform public.khairyat_queue_followup(p_id, p_person, 'reached');
  return true;
end;
$$;

create function public.khairyat_finish_notification(
  p_id bigint, p_lease uuid, p_result text, p_channel text, p_retry boolean
)
returns void language plpgsql set search_path = '' as $$
declare
  job public.notification_jobs;
  item public.checkins;
begin
  select * into job from public.notification_jobs where id = p_id and lease_id = p_lease and finished_at is null;
  if not found then return; end if;
  perform pg_advisory_xact_lock(hashtextextended(job.owner_id::text, 0));

  update public.notification_jobs set
    result = p_result, channel = p_channel, lease_id = null,
    sent_at = case when p_result = 'sent' then now() else null end,
    finished_at = case when p_retry and attempts < 8 then null else now() end,
    mail_payload = case when p_retry and attempts < 8 then mail_payload else null end,
    available_at = now() + make_interval(mins => least(attempts * attempts, 30))
  where id = p_id and lease_id = p_lease and finished_at is null
  returning * into job;
  if not found then return; end if;

  if job.kind = 'missed' and p_channel is not null and (job.sent_at is not null or job.finished_at is not null) then
    select * into item from public.checkins where id = job.checkin_id;
    insert into public.alerts (checkin_id, person_id, channel, sent_at, delivery_status, resolved_at, resolved_by_person_id)
    values (job.checkin_id, job.person_id, p_channel, job.sent_at, job.result,
      coalesce(item.resolved_at, item.checked_in_at), item.resolved_by_person_id)
    on conflict (checkin_id, person_id, channel) do nothing;

    if item.checked_in_at is not null and job.sent_at is not null then
      perform public.khairyat_queue_followup(item.id, null, 'checked-in');
    end if;
  end if;
end;
$$;

revoke all on function public.khairyat_queue_invite(), public.khairyat_tick(timestamptz),
  public.khairyat_claim_notifications(uuid, integer), public.khairyat_queue_followup(uuid, uuid, text),
  public.khairyat_on_late_checkin(), public.khairyat_resolve_alert(uuid, uuid, timestamptz),
  public.khairyat_finish_notification(bigint, uuid, text, text, boolean)
  from public, anon, authenticated;
grant execute on function public.khairyat_tick(timestamptz), public.khairyat_claim_notifications(uuid, integer),
  public.khairyat_resolve_alert(uuid, uuid, timestamptz), public.khairyat_finish_notification(bigint, uuid, text, text, boolean)
  to service_role;

commit;

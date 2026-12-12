begin;
create extension if not exists pg_cron with schema pg_catalog;
create extension if not exists pg_net with schema extensions;

create table public.profiles (
  user_id uuid primary key references auth.users (id) on delete cascade,
  display_name text not null check (char_length(trim(display_name)) between 1 and 80),
  timezone text not null,
  checkin_time time not null default '09:00',
  reminder_after_minutes smallint not null default 75 check (reminder_after_minutes > 0),
  alert_after_minutes smallint not null default 120 check (alert_after_minutes > reminder_after_minutes and alert_after_minutes <= 1440),
  paused_until date,
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);

create table public.people (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null references public.profiles (user_id) on delete cascade,
  name text not null check (char_length(trim(name)) between 1 and 80),
  email text not null,
  relationship text,
  status text not null default 'invited' check (status in ('invited', 'accepted', 'declined', 'removed')),
  invite_token_hash text unique,
  invited_at timestamptz,
  accepted_at timestamptz,
  contact_user_id uuid references auth.users (id) on delete set null,
  timezone text,
  check (contact_user_id is null or contact_user_id <> owner_id)
);
create index people_owner_idx on public.people (owner_id);
create index people_contact_user_idx on public.people (contact_user_id) where contact_user_id is not null;
create unique index people_active_email_idx on public.people (owner_id, lower(email)) where status in ('invited', 'accepted');

-- Serialize concurrent inserts/acceptances for an owner, including server-role calls.
create function public.enforce_people_limit() returns trigger
language plpgsql set search_path = '' as $$
begin
  if tg_op = 'UPDATE' and new.owner_id <> old.owner_id then
    raise exception 'Person owner cannot change';
  end if;
  if new.status in ('invited', 'accepted') then
    perform 1 from public.profiles where user_id = new.owner_id for update;
    if (select count(*) from public.people where owner_id = new.owner_id and id <> new.id
        and status in ('invited', 'accepted')) >= 5 then
      raise exception 'An account can have at most five active people' using errcode = '23514';
    end if;
  end if;
  return new;
end;
$$;
revoke all on function public.enforce_people_limit() from public, anon, authenticated;
create trigger people_limit before insert or update of owner_id, status on public.people
  for each row execute function public.enforce_people_limit();

create table public.checkins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles (user_id) on delete cascade,
  local_date date not null,
  ask_at timestamptz not null,
  remind_at timestamptz not null,
  alert_at timestamptz not null,
  checked_in_at timestamptz,
  status text not null default 'pending' check (status in ('pending', 'checked_in', 'missed', 'paused')),
  unique (user_id, local_date),
  check (ask_at < remind_at and remind_at < alert_at)
);
create index checkins_pending_idx on public.checkins (ask_at, remind_at, alert_at) where status = 'pending';

create table public.alerts (
  id uuid primary key default gen_random_uuid(),
  checkin_id uuid not null references public.checkins (id) on delete cascade,
  person_id uuid not null references public.people (id) on delete cascade,
  channel text not null check (channel in ('push', 'email')),
  sent_at timestamptz,
  delivery_status text not null default 'pending',
  resolved_at timestamptz,
  resolved_by_person_id uuid references public.people (id) on delete set null,
  unique (checkin_id, person_id, channel)
);

create table public.push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users (id) on delete cascade,
  endpoint text not null unique,
  p256dh text not null,
  auth text not null,
  user_agent text,
  created_at timestamptz not null default now(),
  last_success_at timestamptz,
  failed_count integer not null default 0 check (failed_count >= 0)
);
create index push_subscriptions_user_idx on public.push_subscriptions (user_id);

create table public.admins (
  id uuid primary key default gen_random_uuid(),
  user_id uuid references auth.users (id) on delete set null,
  email text not null unique check (email = lower(trim(email))),
  role text not null check (role in ('owner', 'admin')),
  created_at timestamptz not null default now(),
  added_by uuid references auth.users (id) on delete set null
);

create table public.heartbeats (
  id bigint generated always as identity primary key,
  tick_at timestamptz not null default now()
);
create index heartbeats_tick_idx on public.heartbeats (tick_at desc);

alter table public.profiles enable row level security;
alter table public.people enable row level security;
alter table public.checkins enable row level security;
alter table public.alerts enable row level security;
alter table public.push_subscriptions enable row level security;
alter table public.admins enable row level security;
alter table public.heartbeats enable row level security;

revoke all on public.profiles, public.people, public.checkins, public.alerts,
  public.push_subscriptions, public.admins, public.heartbeats from public, anon, authenticated;
grant all on public.profiles, public.people, public.checkins, public.alerts,
  public.push_subscriptions, public.admins, public.heartbeats to service_role;
grant select on public.profiles, public.people, public.checkins, public.alerts, public.push_subscriptions to authenticated;
-- Changes go through server actions so times, tokens and delivery state can be validated together.
create policy own_profile on public.profiles for select to authenticated using ((select auth.uid()) = user_id);
create policy own_people on public.people for select to authenticated using ((select auth.uid()) = owner_id);
create policy own_checkins on public.checkins for select to authenticated using ((select auth.uid()) = user_id);
create policy own_alerts on public.alerts for select to authenticated using (
  exists (select 1 from public.checkins where id = checkin_id and user_id = (select auth.uid()))
);
create policy own_subscriptions on public.push_subscriptions for select to authenticated using ((select auth.uid()) = user_id);

-- Remove the old WhatsApp-era job if it was ever created, then schedule the new one.
select cron.unschedule(jobname) from cron.job where jobname in ('khairyat-whatsapp-tick');
select cron.schedule('khairyat-tick', '* * * * *', $$
  select net.http_post(
    url := configuration.url,
    headers := jsonb_build_object('Content-Type', 'application/json', 'x-cron-secret', configuration.secret),
    body := '{}'::jsonb,
    timeout_milliseconds := 55000
  )
  from (
    select (select decrypted_secret from vault.decrypted_secrets where name = 'khairyat_tick_url' limit 1) as url,
           (select decrypted_secret from vault.decrypted_secrets where name = 'khairyat_cron_secret' limit 1) as secret
  ) configuration
  where nullif(configuration.url, '') is not null and nullif(configuration.secret, '') is not null;
$$);

commit;

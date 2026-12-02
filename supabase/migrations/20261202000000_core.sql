-- Core tables for the dashboard (docs/SPEC.md, Data model), feature 06.
-- Run once in the Supabase SQL editor: paste this whole file and press Run.
-- Safe to re-run: tables use "if not exists" and policies are dropped first.
--
-- Security model
-- * Row-level security is on for every table.
-- * A signed-in user (role "authenticated") only sees rows that belong to their
--   own account (accounts.user_id = auth.uid()).
-- * Billing fields on accounts (plan, subscription_status, trial_ends_at,
--   paid_until, provider ids) are written only by the server with the service
--   role key, never by the browser.
-- * checkins and alerts are read-only for users; the WhatsApp engine (feature 07)
--   writes them with the service role key.
-- * message_log has no client access at all (service role only).
-- * Plan limits (Basic: 1 parent, 2 contacts each; Family: 2 parents, 5 contacts
--   each) are enforced by triggers as well as by the app.

-- ---------------------------------------------------------------- accounts
create table if not exists public.accounts (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users (id) on delete cascade,
  email text not null check (char_length(email) <= 254),
  name text check (char_length(name) <= 100),
  market text not null check (market in ('pk', 'intl')),
  currency text not null check (currency in ('PKR', 'USD')),
  plan text check (plan in ('basic', 'family')),
  payment_provider text check (payment_provider in ('lemonsqueezy', 'safepay')),
  provider_customer_id text,
  subscription_status text not null default 'trialing'
    check (subscription_status in ('trialing', 'active', 'past_due', 'canceled', 'expired')),
  paid_until timestamptz,
  trial_ends_at timestamptz not null default (now() + interval '7 days'),
  created_at timestamptz not null default now(),
  constraint accounts_market_currency check (
    (market = 'pk' and currency = 'PKR') or (market = 'intl' and currency = 'USD')
  )
);

comment on table public.accounts is 'One row per paying user (the adult child). Created by the server on first sign-in.';

-- ----------------------------------------------------------------- parents
create table if not exists public.parents (
  id uuid primary key default gen_random_uuid(),
  account_id uuid not null references public.accounts (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  whatsapp_number text not null check (whatsapp_number ~ '^\+[1-9][0-9]{6,14}$'),
  language text not null default 'ur' check (language in ('en', 'ur')),
  timezone text not null default 'Asia/Karachi' check (char_length(timezone) between 1 and 64),
  checkin_time time not null default '09:00',
  reminder_after_min integer not null default 120,
  alert_after_min integer not null default 240,
  backup_after_min integer not null default 300,
  active boolean not null default true,
  created_at timestamptz not null default now(),
  constraint parents_timing_order check (
    reminder_after_min >= 15
    and reminder_after_min < alert_after_min
    and alert_after_min < backup_after_min
    and backup_after_min <= 720
  )
);

create index if not exists parents_account_id_idx on public.parents (account_id);

-- ---------------------------------------------------------------- contacts
create table if not exists public.contacts (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.parents (id) on delete cascade,
  name text not null check (char_length(name) between 1 and 100),
  whatsapp_number text not null check (whatsapp_number ~ '^\+[1-9][0-9]{6,14}$'),
  email text check (email is null or (email = lower(email) and char_length(email) <= 254)),
  escalation_order integer not null check (escalation_order >= 1),
  created_at timestamptz not null default now()
);

create index if not exists contacts_parent_id_idx on public.contacts (parent_id, escalation_order);

-- ---------------------------------------------------------------- checkins
create table if not exists public.checkins (
  id uuid primary key default gen_random_uuid(),
  parent_id uuid not null references public.parents (id) on delete cascade,
  scheduled_at timestamptz not null,
  sent_at timestamptz,
  wa_message_id text,
  status text not null default 'scheduled'
    check (status in ('scheduled', 'sent', 'reminded', 'replied_ok', 'needs_help', 'missed')),
  replied_at timestamptz,
  created_at timestamptz not null default now(),
  -- Jobs are idempotent: one check-in per parent per scheduled time, so nothing is sent twice.
  constraint checkins_parent_scheduled_key unique (parent_id, scheduled_at)
);

-- ------------------------------------------------------------------ alerts
create table if not exists public.alerts (
  id uuid primary key default gen_random_uuid(),
  checkin_id uuid not null references public.checkins (id) on delete cascade,
  contact_id uuid references public.contacts (id) on delete set null,
  channel text not null check (channel in ('whatsapp', 'email')),
  sent_at timestamptz,
  acknowledged_at timestamptz,
  created_at timestamptz not null default now()
);

create index if not exists alerts_checkin_id_idx on public.alerts (checkin_id);

-- ------------------------------------------------------------- message_log
create table if not exists public.message_log (
  id uuid primary key default gen_random_uuid(),
  direction text not null check (direction in ('in', 'out')),
  wa_message_id text,
  template text,
  cost_usd numeric(10, 5),
  raw_payload jsonb,
  created_at timestamptz not null default now()
);

comment on table public.message_log is 'Every WhatsApp message in and out. Service role only: no client access.';

-- ------------------------------------------------------- ownership helpers
-- security definer so the policies below can look up ownership without
-- recursing into RLS. They only ever answer for the current user (auth.uid()).
create or replace function public.my_account_id()
returns uuid
language sql
stable
security definer
set search_path = ''
as $$
  select id from public.accounts where user_id = auth.uid()
$$;

create or replace function public.owns_parent(p_parent_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.parents p
    join public.accounts a on a.id = p.account_id
    where p.id = p_parent_id and a.user_id = auth.uid()
  )
$$;

create or replace function public.owns_checkin(p_checkin_id uuid)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1 from public.checkins c
    join public.parents p on p.id = c.parent_id
    join public.accounts a on a.id = p.account_id
    where c.id = p_checkin_id and a.user_id = auth.uid()
  )
$$;

revoke all on function public.my_account_id() from public, anon;
revoke all on function public.owns_parent(uuid) from public, anon;
revoke all on function public.owns_checkin(uuid) from public, anon;
grant execute on function public.my_account_id() to authenticated;
grant execute on function public.owns_parent(uuid) to authenticated;
grant execute on function public.owns_checkin(uuid) to authenticated;

-- ------------------------------------------------------- plan limit triggers
create or replace function public.plan_limits(p_plan text, out max_parents integer, out max_contacts integer)
language sql
immutable
set search_path = ''
as $$
  select case when p_plan = 'family' then 2 else 1 end,
         case when p_plan = 'family' then 5 else 2 end
$$;

create or replace function public.enforce_parent_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_count integer;
begin
  select plan into v_plan from public.accounts where id = new.account_id for update;
  select count(*) into v_count from public.parents where account_id = new.account_id;
  if v_count >= (select max_parents from public.plan_limits(v_plan)) then
    raise exception 'plan_limit_parents' using errcode = 'P0001';
  end if;
  return new;
end
$$;

create or replace function public.enforce_contact_limit()
returns trigger
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_plan text;
  v_count integer;
begin
  select a.plan into v_plan
  from public.parents p join public.accounts a on a.id = p.account_id
  where p.id = new.parent_id
  for update of p;
  select count(*) into v_count from public.contacts where parent_id = new.parent_id;
  if v_count >= (select max_contacts from public.plan_limits(v_plan)) then
    raise exception 'plan_limit_contacts' using errcode = 'P0001';
  end if;
  return new;
end
$$;

drop trigger if exists parents_plan_limit on public.parents;
create trigger parents_plan_limit before insert on public.parents
  for each row execute function public.enforce_parent_limit();

drop trigger if exists contacts_plan_limit on public.contacts;
create trigger contacts_plan_limit before insert on public.contacts
  for each row execute function public.enforce_contact_limit();

-- A contact can't be moved to another parent (that would skip the limit check).
create or replace function public.contacts_keep_parent()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.parent_id <> old.parent_id then
    raise exception 'contact_parent_immutable' using errcode = 'P0001';
  end if;
  return new;
end
$$;

drop trigger if exists contacts_keep_parent on public.contacts;
create trigger contacts_keep_parent before update on public.contacts
  for each row execute function public.contacts_keep_parent();

-- Same for parents and accounts.
create or replace function public.parents_keep_account()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if new.account_id <> old.account_id then
    raise exception 'parent_account_immutable' using errcode = 'P0001';
  end if;
  return new;
end
$$;

drop trigger if exists parents_keep_account on public.parents;
create trigger parents_keep_account before update on public.parents
  for each row execute function public.parents_keep_account();

-- ------------------------------------------------------ row-level security
alter table public.accounts enable row level security;
alter table public.parents enable row level security;
alter table public.contacts enable row level security;
alter table public.checkins enable row level security;
alter table public.alerts enable row level security;
alter table public.message_log enable row level security;

-- Start from nothing, then grant exactly what the browser may do.
revoke all on table public.accounts, public.parents, public.contacts, public.checkins, public.alerts, public.message_log
  from anon, authenticated;

-- accounts: read and delete your own row; only the display name is editable.
grant select, delete on table public.accounts to authenticated;
grant update (name) on table public.accounts to authenticated;

drop policy if exists accounts_select_own on public.accounts;
create policy accounts_select_own on public.accounts
  for select to authenticated using (user_id = (select auth.uid()));
drop policy if exists accounts_update_own on public.accounts;
create policy accounts_update_own on public.accounts
  for update to authenticated using (user_id = (select auth.uid())) with check (user_id = (select auth.uid()));
drop policy if exists accounts_delete_own on public.accounts;
create policy accounts_delete_own on public.accounts
  for delete to authenticated using (user_id = (select auth.uid()));

-- parents: full control of your own parents.
grant select, insert, update, delete on table public.parents to authenticated;

drop policy if exists parents_select_own on public.parents;
create policy parents_select_own on public.parents
  for select to authenticated using (account_id = (select public.my_account_id()));
drop policy if exists parents_insert_own on public.parents;
create policy parents_insert_own on public.parents
  for insert to authenticated with check (account_id = (select public.my_account_id()));
drop policy if exists parents_update_own on public.parents;
create policy parents_update_own on public.parents
  for update to authenticated
  using (account_id = (select public.my_account_id()))
  with check (account_id = (select public.my_account_id()));
drop policy if exists parents_delete_own on public.parents;
create policy parents_delete_own on public.parents
  for delete to authenticated using (account_id = (select public.my_account_id()));

-- contacts: full control of contacts for your own parents.
grant select, insert, update, delete on table public.contacts to authenticated;

drop policy if exists contacts_select_own on public.contacts;
create policy contacts_select_own on public.contacts
  for select to authenticated using (public.owns_parent(parent_id));
drop policy if exists contacts_insert_own on public.contacts;
create policy contacts_insert_own on public.contacts
  for insert to authenticated with check (public.owns_parent(parent_id));
drop policy if exists contacts_update_own on public.contacts;
create policy contacts_update_own on public.contacts
  for update to authenticated using (public.owns_parent(parent_id)) with check (public.owns_parent(parent_id));
drop policy if exists contacts_delete_own on public.contacts;
create policy contacts_delete_own on public.contacts
  for delete to authenticated using (public.owns_parent(parent_id));

-- checkins and alerts: read-only for the owner (the engine writes with the service role).
grant select on table public.checkins to authenticated;
grant select on table public.alerts to authenticated;

drop policy if exists checkins_select_own on public.checkins;
create policy checkins_select_own on public.checkins
  for select to authenticated using (public.owns_parent(parent_id));
drop policy if exists alerts_select_own on public.alerts;
create policy alerts_select_own on public.alerts
  for select to authenticated using (public.owns_checkin(checkin_id));

-- message_log: no grants and no policies, so only the service role can touch it.

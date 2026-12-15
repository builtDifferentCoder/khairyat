begin;

-- Apply after the owner reset. No email-account backfill.
alter table public.profiles
  add column username text not null check (username ~ '^[a-z0-9_]{3,20}$'),
  add column setup_pending boolean not null default true;
create unique index profiles_username_lower on public.profiles (lower(username));
alter table public.people add constraint people_real_email
  check (lower(email) not like '%@users.khairyat.invalid');

-- Keep unfinished accounts out of the daily alert cycle until the first schedule save.
create function public.activate_schedule() returns trigger language plpgsql set search_path = '' as $$
begin
  if old.setup_pending then
    new.setup_pending := false;
    new.paused_until := null;
    new.created_at := now();
    delete from public.checkins where user_id = old.user_id and status = 'paused';
  end if;
  return new;
end;
$$;
create trigger activate_schedule before update of checkin_time on public.profiles
  for each row execute function public.activate_schedule();

create table public.account_keys (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  key_hash text not null,
  changing boolean not null default false
);
create table public.account_limits (
  bucket text primary key,
  expires_at timestamptz not null,
  attempts integer not null
);
create index account_limits_expiry on public.account_limits(expires_at);
alter table public.account_keys enable row level security;
alter table public.account_limits enable row level security;
revoke all on public.account_keys, public.account_limits from public, anon, authenticated;
grant all on public.account_keys, public.account_limits to service_role;

-- Reserve attempts before calling Auth, including concurrent requests.
create function public.account_attempt(p_bucket text) returns integer
language plpgsql set search_path = '' as $$
declare hits integer;
begin
  delete from public.account_limits where expires_at <= now();
  insert into public.account_limits as limits values (p_bucket, now() + interval '15 minutes', 1)
    on conflict (bucket) do update set attempts = limits.attempts + 1
    returning attempts into hits;
  return hits;
end;
$$;
revoke all on function public.account_attempt(text) from public, anon, authenticated;
grant execute on function public.account_attempt(text) to service_role;
-- A successful request is not a failed attempt. Do not clear the shared
-- address counter for other attempts on the same network.
create function public.account_success(p_buckets text[]) returns void
language sql set search_path = '' as $$
  update public.account_limits set attempts = greatest(0, attempts - 1)
    where bucket = any(p_buckets);
$$;
revoke all on function public.account_success(text[]) from public, anon, authenticated;
grant execute on function public.account_success(text[]) to service_role;
commit;

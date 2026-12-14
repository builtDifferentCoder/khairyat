begin;

create table public.app_settings (
  singleton boolean primary key default true check (singleton),
  club_enabled boolean not null default false,
  ghost_room_enabled boolean not null default false,
  requests_per_day smallint not null default 10 check (requests_per_day between 1 and 100),
  rooms_per_day smallint not null default 5 check (rooms_per_day between 1 and 50),
  rerequest_after_days smallint not null default 30 check (rerequest_after_days between 1 and 365),
  blocked_terms text[] not null default array['crypto', 'bitcoin', 'gift card', 'western union',
    'send money', 'wire transfer', 'cash app', 'onlyfans', 'telegram', 'whatsapp', 'snap', 'instagram']
    check (cardinality(blocked_terms) <= 200),
  leaderboard_top_n_badge smallint not null default 3 check (leaderboard_top_n_badge between 0 and 20)
);
insert into public.app_settings default values;

create table public.club_members (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  public_id uuid not null default gen_random_uuid() unique,
  letter text not null check (char_length(letter) = 1),
  country_code text check (country_code ~ '^[A-Z]{2}$'),
  is_adult boolean not null check (is_adult),
  birth_year smallint not null,
  rules_accepted_at timestamptz not null,
  joined_at timestamptz not null default now(),
  status text not null default 'active' check (status in ('active', 'suspended', 'banned')),
  suspended_until timestamptz,
  ring_until timestamptz
);

create table public.club_country_checks (
  member_id uuid not null references public.club_members(user_id) on delete cascade,
  country_code text check (country_code ~ '^[A-Z]{2}$'),
  checked_at timestamptz not null,
  timezone_mismatch boolean not null,
  changed boolean not null default false,
  primary key (member_id, checked_at)
);
create index club_country_checks_retention on public.club_country_checks(checked_at);

create table public.club_pairs (
  id uuid primary key default gen_random_uuid(),
  member_a uuid not null references public.club_members(user_id) on delete cascade,
  member_b uuid not null references public.club_members(user_id) on delete cascade,
  requested_by uuid not null,
  state text not null check (state in ('requested', 'declined', 'ready', 'in_room', 'kept', 'ghosted', 'expired')),
  created_at timestamptz not null default now(),
  requested_at timestamptz not null default now(),
  responded_at timestamptz,
  kept_at timestamptz,
  ghosted_at timestamptz,
  rerequested boolean not null default false,
  retried_room boolean not null default false,
  check (member_a < member_b and requested_by in (member_a, member_b)),
  unique (member_a, member_b)
);
create index club_pairs_member_b on public.club_pairs(member_b);

create table public.club_requests (
  pair_id uuid not null references public.club_pairs(id) on delete cascade,
  member_id uuid not null references public.club_members(user_id) on delete cascade,
  sent_at timestamptz not null,
  primary key (pair_id, sent_at)
);
create index club_requests_member on public.club_requests(member_id, sent_at);

create table public.blocks (
  blocker_member_id uuid not null references public.club_members(user_id) on delete cascade,
  blocked_member_id uuid not null references public.club_members(user_id) on delete cascade,
  created_at timestamptz not null default now(),
  check (blocker_member_id <> blocked_member_id),
  primary key (blocker_member_id, blocked_member_id)
);
create index blocks_received on public.blocks(blocked_member_id);

create table public.ghost_rooms (
  id uuid primary key default gen_random_uuid(),
  pair_id uuid not null unique references public.club_pairs(id) on delete cascade,
  opens_until timestamptz not null,
  a_entered_at timestamptz,
  b_entered_at timestamptz,
  started_at timestamptz,
  ends_at timestamptz,
  decide_until timestamptz,
  check ((started_at is null and ends_at is null and decide_until is null) or
    (a_entered_at is not null and b_entered_at is not null and
      ends_at = started_at + interval '5 minutes' and decide_until = ends_at + interval '10 seconds'))
);

create table public.ghost_room_choices (
  room_id uuid not null references public.ghost_rooms(id) on delete cascade,
  member_id uuid not null references public.club_members(user_id) on delete cascade,
  choice text not null check (choice in ('keep', 'ghost')),
  chosen_at timestamptz not null default now(),
  primary key (room_id, member_id)
);

-- Room stats survive account deletion and contain only a random pair reference.
create table public.ghost_room_stats (
  id uuid primary key default gen_random_uuid(),
  pair_id uuid not null,
  started_at timestamptz,
  ended_at timestamptz not null,
  both_entered boolean not null,
  outcome text not null check (outcome in ('kept', 'ghosted', 'no_show'))
);
create index ghost_room_stats_ended on public.ghost_room_stats(ended_at);
create index ghost_room_stats_pair on public.ghost_room_stats(pair_id);

create table public.buddy_messages (
  id uuid primary key default gen_random_uuid(),
  pair_id uuid not null references public.club_pairs(id) on delete cascade,
  sender_member_id uuid not null references public.club_members(user_id) on delete cascade,
  body text not null check (char_length(body) between 1 and 1000),
  created_at timestamptz not null default now(),
  deleted_at timestamptz
);
create index buddy_messages_pair on public.buddy_messages(pair_id, created_at);

create table public.club_reports (
  id uuid primary key default gen_random_uuid(),
  reporter_member_id uuid references public.club_members(user_id) on delete set null,
  reported_member_id uuid references public.club_members(user_id) on delete set null,
  pair_id uuid references public.club_pairs(id) on delete set null,
  source text not null check (source in ('ghost_room', 'buddy_chat', 'profile')),
  reason text not null check (char_length(reason) between 1 and 80),
  details text check (char_length(details) <= 1000),
  transcript jsonb,
  status text not null default 'open' check (status in ('open', 'actioned', 'dismissed')),
  created_at timestamptz not null default now(),
  resolved_at timestamptz,
  resolved_by uuid references auth.users(id) on delete set null,
  resolution_note text
);
create index club_reports_queue on public.club_reports(status, created_at desc);
create index club_reports_members on public.club_reports(reported_member_id, created_at desc);

create table public.club_sanctions (
  id uuid primary key default gen_random_uuid(),
  member_id uuid not null references public.club_members(user_id) on delete cascade,
  type text not null check (type in ('warning', 'suspension', 'ban', 'leaderboard_removal')),
  reason text not null,
  starts_at timestamptz not null default now(),
  ends_at timestamptz,
  created_by uuid references auth.users(id) on delete set null,
  report_id uuid references public.club_reports(id) on delete set null
);
create index club_sanctions_member on public.club_sanctions(member_id, starts_at desc);

create table public.leaderboard_weeks (
  week_start date primary key check (extract(isodow from week_start) = 1),
  created_at timestamptz not null default now()
);
create table public.leaderboard_entries (
  week_start date not null references public.leaderboard_weeks(week_start) on delete cascade,
  member_id uuid not null references public.club_members(user_id) on delete cascade,
  kept_count integer not null check (kept_count > 0),
  rank integer not null check (rank > 0),
  badge_awarded boolean not null default false,
  primary key (week_start, member_id)
);

do $$
declare tab text;
begin
  foreach tab in array array['app_settings', 'club_members', 'club_country_checks', 'club_pairs',
    'club_requests', 'blocks', 'ghost_rooms', 'ghost_room_choices', 'ghost_room_stats',
    'buddy_messages', 'club_reports', 'club_sanctions', 'leaderboard_weeks', 'leaderboard_entries']
  loop
    execute format('alter table public.%I enable row level security', tab);
    execute format('revoke all on public.%I from public, anon, authenticated', tab);
    execute format('grant all on public.%I to service_role', tab);
  end loop;
end;
$$;

alter table public.notification_jobs drop constraint notification_jobs_kind_check;
alter table public.notification_jobs
  add constraint notification_jobs_kind_check check (kind in ('invite', 'ask', 'reminder', 'missed', 'reached',
    'checked-in', 'club-request', 'club-accepted')),
  add column club_pair_id uuid references public.club_pairs(id) on delete cascade;
create index notification_jobs_club_pair on public.notification_jobs(club_pair_id) where club_pair_id is not null;

alter table public.admin_audit_log drop constraint admin_audit_log_action_check;
alter table public.admin_audit_log add constraint admin_audit_log_action_check
  check (action in ('test-push', 'pause', 'resume', 'delete-user', 'add-admin', 'remove-admin', 'club-settings'));

create function public.khairyat_club_person_count(p_user uuid) returns bigint
language sql stable set search_path = '' as $$
  select count(*) from public.people where owner_id = p_user and status = 'accepted';
$$;

create function public.khairyat_club_active(p_user uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.club_members m join public.profiles p on p.user_id = m.user_id
    where m.user_id = p_user and p.deleted_at is null
      and (m.status = 'active' or (m.status = 'suspended' and m.suspended_until <= now()))
      and public.khairyat_club_person_count(m.user_id) >= 3
  );
$$;

create function public.khairyat_club_blocked(p_a uuid, p_b uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (select 1 from public.blocks where (blocker_member_id, blocked_member_id) in ((p_a, p_b), (p_b, p_a)));
$$;

create function public.khairyat_club_join(p_user uuid, p_birth date, p_letter text, p_country text, p_rules boolean)
returns text language plpgsql set search_path = '' as $$
declare today date := (now() at time zone 'UTC')::date;
begin
  if not (select club_enabled from public.app_settings) then return 'paused'; end if;
  perform 1 from public.profiles where user_id = p_user and deleted_at is null for update;
  if not found or public.khairyat_club_person_count(p_user) < 3 then return 'locked'; end if;
  if p_rules is distinct from true or p_birth is null then return 'invalid'; end if;
  if p_birth > today - interval '18 years' then return 'underage'; end if;
  insert into public.club_members (user_id, letter, country_code, is_adult, birth_year, rules_accepted_at)
  values (p_user, p_letter, p_country, true, extract(year from p_birth), now())
  on conflict (user_id) do nothing;
  return 'saved';
end;
$$;

create function public.khairyat_club_check_country(p_user uuid, p_country text, p_checked timestamptz, p_zone text)
returns void language plpgsql set search_path = '' as $$
declare
  previous text;
  last_other timestamptz;
begin
  select country_code into previous from public.club_members where user_id = p_user for update;
  if not found then return; end if;
  insert into public.club_country_checks(member_id, country_code, checked_at, timezone_mismatch)
  values (p_user, p_country, p_checked, p_country is not null and p_zone is not null and p_country <> p_zone)
  on conflict do nothing;
  if p_country is null or previous = p_country or not found then return; end if;
  select max(checked_at) into last_other from public.club_country_checks
  where member_id = p_user and country_code <> p_country and checked_at <= p_checked;
  if (select count(*) >= 3 and min(checked_at) <= p_checked - interval '7 days'
    from public.club_country_checks where member_id = p_user and country_code = p_country
    and checked_at > greatest(coalesce(last_other, p_checked - interval '30 days'), p_checked - interval '30 days')
    and checked_at <= p_checked) then
    update public.club_members set country_code = p_country where user_id = p_user;
    update public.club_country_checks set changed = true where (member_id, checked_at) = (p_user, p_checked);
  end if;
end;
$$;

create function public.khairyat_club_directory(p_user uuid, p_after uuid default null, p_view text default 'everyone')
returns table(public_id uuid, letter text, country_code text, pair_state text, incoming boolean,
  can_request boolean, glowing boolean)
language sql stable set search_path = '' as $$
  select m.public_id, m.letter, m.country_code, p.state, coalesce(p.state = 'requested' and p.requested_by <> p_user, false),
    s.ghost_room_enabled and (p.id is null or (p.state in ('declined', 'expired') and not p.rerequested
      and p.responded_at <= now() - make_interval(days => s.rerequest_after_days))),
    coalesce(m.ring_until > now(), false)
  from public.club_members m cross join public.app_settings s
  left join public.club_pairs p on (p.member_a, p.member_b) = (least(p_user, m.user_id), greatest(p_user, m.user_id))
  where s.club_enabled and public.khairyat_club_active(p_user) and m.user_id <> p_user
    and public.khairyat_club_active(m.user_id) and not public.khairyat_club_blocked(p_user, m.user_id)
    and (p_after is null or m.public_id > p_after)
    and (p_view = 'everyone' or (p_view = 'buddies' and p.state = 'kept') or
      (p_view = 'requests' and p.state in ('requested', 'ready')))
  order by m.public_id limit 25;
$$;

create function public.khairyat_club_respond(p_user uuid, p_public uuid, p_action text, p_reason text default null)
returns text language plpgsql set search_path = '' as $$
declare
  other_id uuid;
  pair public.club_pairs;
  settings public.app_settings;
  moment timestamptz := statement_timestamp();
  lower_id uuid;
  upper_id uuid;
begin
  select user_id into other_id from public.club_members where public_id = p_public;
  if other_id is null or other_id = p_user then return 'unavailable'; end if;
  lower_id := least(p_user, other_id);
  upper_id := greatest(p_user, other_id);
  perform 1 from public.club_members where user_id in (lower_id, upper_id) order by user_id for update;
  select * into pair from public.club_pairs where (member_a, member_b) = (lower_id, upper_id) for update;
  if p_action = 'report' and exists (select 1 from public.club_members where user_id = p_user) then
    if p_reason is null or p_reason not in ('harassment', 'contact', 'money', 'other') then return 'invalid'; end if;
    insert into public.club_reports (reporter_member_id, reported_member_id, pair_id, source, reason)
    values (p_user, other_id, pair.id, 'profile', p_reason);
    return 'reported';
  end if;
  if p_action = 'block' and exists (select 1 from public.club_members where user_id = p_user) then
    insert into public.blocks (blocker_member_id, blocked_member_id) values (p_user, other_id) on conflict do nothing;
    update public.club_pairs set state = 'ghosted', ghosted_at = moment
      where id = pair.id and state in ('requested', 'ready', 'in_room');
    delete from public.ghost_rooms where pair_id = pair.id;
    return 'blocked';
  end if;
  select * into settings from public.app_settings for share;
  if not settings.club_enabled or not settings.ghost_room_enabled then return 'paused'; end if;
  if not public.khairyat_club_active(p_user) or not public.khairyat_club_active(other_id)
    or public.khairyat_club_blocked(p_user, other_id) then return 'unavailable'; end if;
  if p_action = 'request' then
    if pair.id is not null and (pair.state not in ('declined', 'expired') or pair.rerequested
      or pair.responded_at is null or pair.responded_at > moment - make_interval(days => settings.rerequest_after_days))
      then return 'unavailable'; end if;
    if (select count(*) from public.club_requests where member_id = p_user and sent_at > moment - interval '1 day')
      >= settings.requests_per_day then return 'limit'; end if;
    insert into public.club_pairs (member_a, member_b, requested_by, state)
    values (lower_id, upper_id, p_user, 'requested')
    on conflict (member_a, member_b) do update set requested_by = p_user, state = 'requested',
      requested_at = moment, responded_at = null, rerequested = true
    returning * into pair;
    insert into public.club_requests (pair_id, member_id, sent_at) values (pair.id, p_user, moment);
    insert into public.notification_jobs (delivery_key, kind, owner_id, club_pair_id)
    values ('club-request:' || pair.id || ':' || pair.requested_at, 'club-request', other_id, pair.id);
    return 'requested';
  end if;
  if pair.state is distinct from 'requested' or pair.requested_by = p_user then return 'unavailable'; end if;
  if p_action = 'decline' then
    update public.club_pairs set state = 'declined', responded_at = moment where id = pair.id;
    return 'declined';
  end if;
  if p_action is distinct from 'accept' then return 'invalid'; end if;
  update public.club_pairs set state = 'ready', responded_at = moment where id = pair.id;
  insert into public.notification_jobs (delivery_key, kind, owner_id, club_pair_id)
  values ('club-accepted:' || pair.id || ':' || pair.requested_at, 'club-accepted', other_id, pair.id);
  return 'ready';
end;
$$;

create function public.khairyat_club_settings(p_actor uuid, p_email text, p_club boolean, p_rooms boolean,
  p_requests smallint, p_room_limit smallint, p_days smallint, p_terms text[], p_badges smallint)
returns void language plpgsql set search_path = '' as $$
begin
  update public.app_settings set club_enabled = p_club, ghost_room_enabled = p_rooms,
    requests_per_day = p_requests, rooms_per_day = p_room_limit, rerequest_after_days = p_days,
    blocked_terms = p_terms, leaderboard_top_n_badge = p_badges;
  insert into public.admin_audit_log(actor_id, actor_email, action, target, result)
  values (p_actor, p_email, 'club-settings', 'app_settings', 'succeeded');
end;
$$;

create function public.khairyat_club_housekeeping(p_now timestamptz) returns void
language sql set search_path = '' as $$
  delete from public.club_country_checks where checked_at < p_now - interval '30 days';
  update public.club_reports set transcript = null where resolved_at <= p_now - interval '30 days' and transcript is not null;
$$;

create function public.khairyat_club_notice(p_job bigint, p_lease uuid) returns text
language sql stable set search_path = '' as $$
  select sender.letter from public.notification_jobs j cross join public.app_settings s
  join public.club_pairs p on p.id = j.club_pair_id
  join public.club_members sender on sender.user_id = case when j.kind = 'club-request' then p.requested_by
    else case when p.member_a = p.requested_by then p.member_b else p.member_a end end
  where j.id = p_job and j.lease_id = p_lease and j.owner_id in (p.member_a, p.member_b) and j.owner_id <> sender.user_id
    and s.club_enabled and s.ghost_room_enabled
    and public.khairyat_club_active(p.member_a) and public.khairyat_club_active(p.member_b)
    and not public.khairyat_club_blocked(p.member_a, p.member_b)
    and ((j.kind = 'club-request' and p.state = 'requested') or (j.kind = 'club-accepted' and p.state = 'ready'))
    and j.delivery_key = j.kind || ':' || p.id || ':' || p.requested_at;
$$;

create function public.khairyat_club_cancel_requests() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.status in ('suspended', 'banned') and new.status is distinct from old.status then
    update public.club_pairs set state = 'expired', responded_at = now()
    where state = 'requested' and new.user_id in (member_a, member_b);
  end if;
  return new;
end;
$$;
create trigger club_cancel_requests after update of status on public.club_members
for each row execute function public.khairyat_club_cancel_requests();

do $$
declare fn regprocedure;
begin
  for fn in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'khairyat\_club\_%' escape '\'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end;
$$;

commit;

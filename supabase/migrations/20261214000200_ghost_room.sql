begin;

alter table public.app_settings add column ghost_paused_at timestamptz;
alter table public.ghost_rooms add column opened_at timestamptz not null default now();
create index ghost_rooms_entry_deadline on public.ghost_rooms(opens_until) where started_at is null;
create index ghost_rooms_decision_deadline on public.ghost_rooms(decide_until) where started_at is not null;

create table public.ghost_room_limits (
  room_id uuid not null references public.ghost_rooms(id) on delete cascade,
  member_id uuid not null references public.club_members(user_id) on delete cascade,
  sent_at timestamptz[] not null default '{}',
  key_at timestamptz,
  primary key (room_id, member_id)
);
alter table public.ghost_room_limits enable row level security;
revoke all on public.ghost_room_limits from public, anon, authenticated;
grant all on public.ghost_room_limits to service_role;

alter table public.notification_jobs drop constraint notification_jobs_kind_check;
alter table public.notification_jobs add constraint notification_jobs_kind_check check (kind in ('invite', 'ask',
  'reminder', 'missed', 'reached', 'checked-in', 'club-request', 'club-accepted', 'club-entered'));

create function public.khairyat_ghost_set_pause() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (old.club_enabled and not new.club_enabled) or (old.ghost_room_enabled and not new.ghost_room_enabled) then
    new.ghost_paused_at := statement_timestamp();
  end if;
  return new;
end;
$$;
create trigger ghost_set_pause before update of club_enabled, ghost_room_enabled on public.app_settings
for each row execute function public.khairyat_ghost_set_pause();

create function public.khairyat_ghost_open_on_accept() returns trigger
language plpgsql set search_path = '' as $$
begin
  if old.state = 'requested' and new.state = 'ready' then
    insert into public.ghost_rooms (pair_id, opened_at, opens_until)
    values (new.id, new.responded_at, new.responded_at + interval '10 minutes');
  end if;
  return new;
end;
$$;
create trigger ghost_open_on_accept after update of state on public.club_pairs
for each row execute function public.khairyat_ghost_open_on_accept();

create function public.khairyat_ghost_notify_window() returns trigger
language plpgsql set search_path = '' as $$
begin
  if new.kind = 'club-accepted' and old.sent_at is null and new.sent_at is not null then
    update public.ghost_rooms r set opens_until = greatest(r.opens_until, new.sent_at + interval '10 minutes')
    from public.club_pairs p where p.id = r.pair_id and p.id = new.club_pair_id and r.started_at is null
      and not p.retried_room and new.delivery_key = 'club-accepted:' || p.id || ':' || p.requested_at;
  end if;
  return new;
end;
$$;
create trigger ghost_notify_window after update of sent_at on public.notification_jobs
for each row execute function public.khairyat_ghost_notify_window();

insert into public.ghost_rooms (pair_id, opened_at, opens_until)
select id, responded_at, responded_at + interval '10 minutes' from public.club_pairs
where state = 'ready' and responded_at is not null on conflict (pair_id) do nothing;

create function public.khairyat_ghost_pair(p_user uuid, p_public uuid) returns public.club_pairs
language sql stable set search_path = '' as $$
  select p.* from public.club_pairs p join public.club_members m on m.public_id = p_public
  where (p.member_a, p.member_b) = (least(p_user, m.user_id), greatest(p_user, m.user_id));
$$;

create function public.khairyat_ghost_paused(p_opened timestamptz) returns boolean
language sql stable set search_path = '' as $$
  select not club_enabled or not ghost_room_enabled or coalesce(p_opened <= ghost_paused_at, false)
  from public.app_settings;
$$;

-- Callers hold the pair lock. Only completed outcomes and timestamps survive the room.
create function public.khairyat_ghost_finish(p_pair public.club_pairs, p_now timestamptz) returns text
language plpgsql set search_path = '' as $$
declare
  room public.ghost_rooms;
  choices bigint;
  keeps bigint;
  outcome text;
begin
  select * into room from public.ghost_rooms where pair_id = p_pair.id for update;
  if room.id is null then return null; end if;
  if public.khairyat_ghost_paused(room.opened_at) or public.khairyat_club_blocked(p_pair.member_a, p_pair.member_b)
    or not public.khairyat_club_active(p_pair.member_a) or not public.khairyat_club_active(p_pair.member_b) then
    update public.club_pairs set state = 'expired', responded_at = p_now,
      rerequested = rerequested or room.started_at is not null where id = p_pair.id;
    delete from public.ghost_rooms where id = room.id;
    return case when public.khairyat_ghost_paused(room.opened_at) then 'paused' else 'unavailable' end;
  end if;
  if room.started_at is null then
    if p_now < room.opens_until then return null; end if;
    insert into public.ghost_room_stats (pair_id, ended_at, both_entered, outcome)
    values (p_pair.id, room.opens_until, false, 'no_show');
    delete from public.ghost_rooms where id = room.id;
    if p_pair.retried_room then
      update public.club_pairs set state = 'expired', responded_at = p_now where id = p_pair.id;
      return 'expired';
    end if;
    update public.club_pairs set retried_room = true where id = p_pair.id;
    insert into public.ghost_rooms (pair_id, opened_at, opens_until)
    values (p_pair.id, p_now, p_now + interval '10 minutes');
    return 'ready';
  end if;
  if p_now < room.ends_at then return null; end if;
  select count(*), count(*) filter (where choice = 'keep') into choices, keeps
  from public.ghost_room_choices where room_id = room.id;
  if choices < 2 and p_now < room.decide_until then return null; end if;
  outcome := case when keeps = 2 then 'kept' else 'ghosted' end;
  insert into public.ghost_room_stats (pair_id, started_at, ended_at, both_entered, outcome)
  values (p_pair.id, room.started_at, least(p_now, room.decide_until), true, outcome);
  update public.club_pairs set state = outcome,
    kept_at = case when outcome = 'kept' then least(p_now, room.decide_until) end,
    ghosted_at = case when outcome = 'ghosted' then least(p_now, room.decide_until) end where id = p_pair.id;
  delete from public.ghost_rooms where id = room.id;
  return outcome;
end;
$$;

create function public.khairyat_ghost_state(p_user uuid, p_public uuid, p_now timestamptz) returns jsonb
language plpgsql set search_path = '' as $$
declare
  pair public.club_pairs;
  room public.ghost_rooms;
  self public.club_members;
  peer public.club_members;
  phase text;
  result jsonb;
  name text;
  previous_room uuid;
  finished text;
begin
  pair := public.khairyat_ghost_pair(p_user, p_public);
  if pair.id is null then return null; end if;
  select * into pair from public.club_pairs where id = pair.id for update;
  select * into self from public.club_members where user_id = p_user;
  select * into peer from public.club_members where public_id = p_public;
  if public.khairyat_club_blocked(p_user, peer.user_id) or not public.khairyat_club_active(p_user)
    or not public.khairyat_club_active(peer.user_id) then return null; end if;
  select id into previous_room from public.ghost_rooms where pair_id = pair.id;
  finished := public.khairyat_ghost_finish(pair, p_now);
  phase := coalesce(finished, pair.state);
  if phase in ('ready', 'in_room', 'expired') and public.khairyat_ghost_paused(null) then phase := 'paused'; end if;
  select * into room from public.ghost_rooms where pair_id = pair.id;
  if phase = 'in_room' then phase := case when p_now < room.ends_at then 'live' else 'decide' end; end if;
  if phase not in ('ready', 'live', 'decide', 'kept', 'ghosted', 'expired', 'paused') then return null; end if;
  result := jsonb_build_object('phase', phase, 'room', room.id, 'opensUntil', room.opens_until,
    'endsAt', room.ends_at, 'decideUntil', room.decide_until,
    'entered', case when p_user = pair.member_a then room.a_entered_at is not null else room.b_entered_at is not null end,
    'self', jsonb_build_object('publicId', self.public_id, 'letter', self.letter),
    'peer', jsonb_build_object('publicId', peer.public_id, 'letter', peer.letter, 'country', peer.country_code),
    'finishedAt', coalesce(pair.kept_at, pair.ghosted_at,
      case when phase in ('kept', 'ghosted') then (select max(ended_at) from public.ghost_room_stats where pair_id = pair.id)
        when finished in ('paused', 'unavailable') then p_now when pair.state = 'expired' then pair.responded_at end),
    'chosen', phase = 'decide' and exists (select 1 from public.ghost_room_choices where room_id = room.id and member_id = p_user));
  if phase = 'kept' then
    select substring(trim(display_name) from '^[^[:space:]]+') into name from public.profiles where user_id = peer.user_id;
    result := result || jsonb_build_object('firstName', coalesce(name, peer.letter));
  end if;
  if finished in ('kept', 'ghosted', 'paused') then result := result || jsonb_build_object('notifyRoom', previous_room); end if;
  return result;
end;
$$;

create function public.khairyat_ghost_enter(p_user uuid, p_public uuid, p_now timestamptz) returns text
language plpgsql set search_path = '' as $$
declare
  pair public.club_pairs;
  room public.ghost_rooms;
  participant uuid;
  maximum smallint;
  active_count bigint;
  completed_count bigint;
  other_entered boolean;
  already_entered boolean;
  finished text;
begin
  pair := public.khairyat_ghost_pair(p_user, p_public);
  if pair.id is null then return 'unavailable'; end if;
  perform 1 from public.club_members where user_id in (pair.member_a, pair.member_b) order by user_id for update;
  select * into pair from public.club_pairs where id = pair.id for update;
  finished := public.khairyat_ghost_finish(pair, p_now);
  if finished is not null and finished <> 'ready' then return finished; end if;
  select * into room from public.ghost_rooms where pair_id = pair.id;
  if room.id is null then return 'unavailable'; end if;
  if room.started_at is not null then return 'in_room'; end if;
  already_entered := case when p_user = pair.member_a then room.a_entered_at is not null else room.b_entered_at is not null end;
  if already_entered then return 'ready'; end if;
  select rooms_per_day into maximum from public.app_settings;
  foreach participant in array array[pair.member_a, pair.member_b] loop
    select count(*) into active_count from public.ghost_rooms r join public.club_pairs p on p.id = r.pair_id
    where participant in (p.member_a, p.member_b) and r.started_at > p_now - interval '1 day';
    select count(*) into completed_count from public.ghost_room_stats s join public.club_pairs p on p.id = s.pair_id
    where participant in (p.member_a, p.member_b) and s.started_at > p_now - interval '1 day';
    if active_count + completed_count >= maximum then return 'limit'; end if;
  end loop;
  other_entered := case when p_user = pair.member_a then room.b_entered_at is not null else room.a_entered_at is not null end;
  update public.ghost_rooms set a_entered_at = case when p_user = pair.member_a then p_now else a_entered_at end,
    b_entered_at = case when p_user = pair.member_b then p_now else b_entered_at end,
    started_at = case when other_entered then p_now end,
    ends_at = case when other_entered then p_now + interval '5 minutes' end,
    decide_until = case when other_entered then p_now + interval '5 minutes 10 seconds' end where id = room.id;
  if other_entered then
    update public.club_pairs set state = 'in_room' where id = pair.id;
    return 'in_room';
  end if;
  insert into public.notification_jobs (delivery_key, kind, owner_id, club_pair_id)
  values ('club-entered:' || room.id, 'club-entered',
    case when p_user = pair.member_a then pair.member_b else pair.member_a end, pair.id) on conflict (delivery_key) do nothing;
  return 'ready';
end;
$$;

create function public.khairyat_ghost_choose(p_user uuid, p_public uuid, p_choice text, p_now timestamptz) returns jsonb
language plpgsql set search_path = '' as $$
declare
  pair public.club_pairs;
  room public.ghost_rooms;
  outcome text;
begin
  if p_choice is null or p_choice not in ('keep', 'ghost') then return null; end if;
  pair := public.khairyat_ghost_pair(p_user, p_public);
  if pair.id is null then return null; end if;
  select * into pair from public.club_pairs where id = pair.id for update;
  select * into room from public.ghost_rooms where pair_id = pair.id;
  outcome := public.khairyat_ghost_finish(pair, p_now);
  if outcome is not null then return jsonb_build_object('phase', outcome, 'room', room.id); end if;
  if room.ends_at is null or p_now < room.ends_at or p_now >= room.decide_until then return null; end if;
  insert into public.ghost_room_choices (room_id, member_id, choice) values (room.id, p_user, p_choice)
  on conflict (room_id, member_id) do nothing;
  outcome := public.khairyat_ghost_finish(pair, p_now);
  return jsonb_build_object('phase', coalesce(outcome, 'decide'), 'room', room.id);
end;
$$;

create function public.khairyat_ghost_can_subscribe(p_topic text) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (
    select 1 from public.ghost_rooms r join public.club_pairs p on p.id = r.pair_id
    where p_topic = 'ghost:' || r.id and (select auth.uid()) in (p.member_a, p.member_b)
      and p.state = 'in_room' and statement_timestamp() >= r.started_at and statement_timestamp() < r.decide_until
      and not public.khairyat_ghost_paused(r.opened_at) and public.khairyat_club_active(p.member_a)
      and public.khairyat_club_active(p.member_b) and not public.khairyat_club_blocked(p.member_a, p.member_b));
$$;

-- Realtime caches connection permissions. Only the application relay may broadcast.
create policy ghost_receive on realtime.messages for select to authenticated
using (extension in ('broadcast', 'presence') and public.khairyat_ghost_can_subscribe((select realtime.topic())));
create policy ghost_presence on realtime.messages for insert to authenticated
with check (extension = 'presence' and public.khairyat_ghost_can_subscribe((select realtime.topic())));
create policy ghost_only_relay on realtime.messages as restrictive for insert to authenticated, anon
with check (left((select realtime.topic()), 6) is distinct from 'ghost:' or extension = 'presence');
create policy ghost_only_members on realtime.messages as restrictive for select to authenticated, anon
using (left((select realtime.topic()), 6) is distinct from 'ghost:' or public.khairyat_ghost_can_subscribe((select realtime.topic())));

create function public.khairyat_ghost_relay(p_user uuid, p_room uuid, p_signal boolean, p_now timestamptz) returns jsonb
language plpgsql set search_path = '' as $$
declare
  pair public.club_pairs;
  room public.ghost_rooms;
  limits public.ghost_room_limits;
  sender uuid;
begin
  select p.* into pair from public.club_pairs p join public.ghost_rooms r on r.pair_id = p.id
  where r.id = p_room and p_user in (p.member_a, p.member_b) for update of p;
  if pair.id is null or pair.state <> 'in_room' then return null; end if;
  select * into room from public.ghost_rooms where id = p_room;
  if room.id is null or p_now < room.started_at or p_now >= room.ends_at or public.khairyat_ghost_paused(room.opened_at)
    or not public.khairyat_club_active(pair.member_a) or not public.khairyat_club_active(pair.member_b)
    or public.khairyat_club_blocked(pair.member_a, pair.member_b) then return null; end if;
  insert into public.ghost_room_limits(room_id, member_id) values (p_room, p_user) on conflict do nothing;
  select * into limits from public.ghost_room_limits where room_id = p_room and member_id = p_user;
  if p_signal then
    if limits.key_at > p_now - interval '1 second' then return jsonb_build_object('limited', true); end if;
    update public.ghost_room_limits set key_at = p_now where room_id = p_room and member_id = p_user;
  else
    limits.sent_at := array(select item from unnest(limits.sent_at) item where item > p_now - interval '1 minute');
    if cardinality(limits.sent_at) >= 20 then return jsonb_build_object('limited', true); end if;
    update public.ghost_room_limits set sent_at = array_append(limits.sent_at, p_now) where room_id = p_room and member_id = p_user;
  end if;
  select public_id into sender from public.club_members where user_id = p_user;
  return jsonb_build_object('sender', sender, 'endsAt', room.ends_at);
end;
$$;

create function public.khairyat_ghost_sweep(p_now timestamptz) returns table (room_id uuid, outcome text)
language plpgsql set search_path = '' as $$
declare
  pair public.club_pairs;
  entry record;
begin
  for entry in select p.id, r.id as rid from public.ghost_rooms r join public.club_pairs p on p.id = r.pair_id
    where (r.started_at is null and r.opens_until <= p_now) or r.decide_until <= p_now
      or public.khairyat_ghost_paused(r.opened_at)
      or not public.khairyat_club_active(p.member_a) or not public.khairyat_club_active(p.member_b)
    order by coalesce(r.decide_until, r.opens_until), p.id limit 100 for update of p skip locked
  loop
    select * into pair from public.club_pairs where id = entry.id;
    room_id := entry.rid;
    outcome := public.khairyat_ghost_finish(pair, p_now);
    if outcome in ('kept', 'ghosted', 'paused') then return next; end if;
  end loop;
end;
$$;

create function public.khairyat_ghost_report(p_user uuid, p_public uuid, p_source text, p_reason text,
  p_transcript jsonb, p_now timestamptz) returns boolean
language plpgsql set search_path = '' as $$
declare
  pair public.club_pairs;
  other uuid;
  latest_end timestamptz;
begin
  if p_source is null or p_source not in ('ghost_room', 'buddy_chat')
    or p_reason is null or p_reason not in ('harassment', 'contact', 'money', 'other') then return false; end if;
  pair := public.khairyat_ghost_pair(p_user, p_public);
  if pair.id is null then return false; end if;
  if p_source = 'buddy_chat' and pair.kept_at is null then return false; end if;
  if p_source = 'ghost_room' then
    select coalesce(max(ended_at), pair.ghosted_at, case when pair.state = 'expired' then pair.responded_at end)
    into latest_end from public.ghost_room_stats where pair_id = pair.id and both_entered;
    if latest_end is null and pair.state not in ('ready', 'in_room', 'ghosted', 'expired') then return false; end if;
    if latest_end is not null and p_now >= latest_end + interval '10 minutes' then p_transcript := null; end if;
  end if;
  if p_transcript is not null and (jsonb_typeof(p_transcript) <> 'array' or octet_length(p_transcript::text) > 700000) then
    return false;
  end if;
  other := case when p_user = pair.member_a then pair.member_b else pair.member_a end;
  insert into public.club_reports (reporter_member_id, reported_member_id, pair_id, source, reason, transcript)
  values (p_user, other, pair.id, p_source, p_reason, p_transcript);
  return true;
end;
$$;

create function public.khairyat_ghost_buddy(p_user uuid, p_public uuid, p_action text, p_body text default null,
  p_message uuid default null) returns jsonb
language plpgsql set search_path = '' as $$
declare
  pair public.club_pairs;
  result jsonb;
begin
  pair := public.khairyat_ghost_pair(p_user, p_public);
  if pair.id is null then return null; end if;
  select * into pair from public.club_pairs where id = pair.id for update;
  if pair.state <> 'kept' or not (select club_enabled from public.app_settings)
    or public.khairyat_club_blocked(pair.member_a, pair.member_b)
    or not public.khairyat_club_active(pair.member_a) or not public.khairyat_club_active(pair.member_b) then return null; end if;
  if p_action = 'send' then
    if p_body is null or char_length(trim(p_body)) not between 1 and 1000 then return null; end if;
    insert into public.buddy_messages (pair_id, sender_member_id, body) values (pair.id, p_user, trim(p_body));
  elsif p_action = 'delete' then
    delete from public.buddy_messages where pair_id = pair.id and id = p_message and sender_member_id = p_user;
  elsif p_action is distinct from 'read' then return null;
  end if;
  select coalesce(jsonb_agg(jsonb_build_object('id', item.id, 'body', item.body, 'own', item.sender_member_id = p_user,
    'sentAt', item.created_at) order by item.created_at, item.id), '[]'::jsonb) into result
  from (select id, body, sender_member_id, created_at from public.buddy_messages
    where pair_id = pair.id and deleted_at is null order by created_at desc, id desc limit 100) item;
  return result;
end;
$$;

create or replace function public.khairyat_club_directory(p_user uuid, p_after uuid default null, p_view text default 'everyone')
returns table (public_id uuid, letter text, country_code text, pair_state text, incoming boolean, can_request boolean, glowing boolean)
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
      (p_view = 'requests' and p.state in ('requested', 'ready', 'in_room')))
  order by m.public_id limit 25;
$$;

create function public.khairyat_ghost_entered_notice(p_job bigint, p_lease uuid) returns text
language sql stable set search_path = '' as $$
  select m.letter from public.notification_jobs j join public.club_pairs p on p.id = j.club_pair_id
  join public.ghost_rooms r on r.pair_id = p.id
  join public.club_members m on m.user_id = case when j.owner_id = p.member_a then p.member_b else p.member_a end
  where j.id = p_job and j.lease_id = p_lease and j.kind = 'club-entered' and j.owner_id in (p.member_a, p.member_b)
    and j.delivery_key = 'club-entered:' || r.id and r.started_at is null and r.opens_until > now()
    and not public.khairyat_ghost_paused(r.opened_at) and public.khairyat_club_active(p.member_a)
    and public.khairyat_club_active(p.member_b) and not public.khairyat_club_blocked(p.member_a, p.member_b)
    and (case when j.owner_id = p.member_a then r.b_entered_at else r.a_entered_at end) is not null;
$$;

create function public.khairyat_ghost_invite_buddy(p_user uuid, p_public uuid) returns text
language plpgsql set search_path = '' as $$
declare
  pair public.club_pairs;
  peer uuid;
  address text;
  name text;
begin
  pair := public.khairyat_ghost_pair(p_user, p_public);
  if pair.id is null then return 'unavailable'; end if;
  select * into pair from public.club_pairs where id = pair.id for update;
  if pair.state <> 'kept' or not (select club_enabled from public.app_settings)
    or public.khairyat_club_blocked(pair.member_a, pair.member_b)
    or not public.khairyat_club_active(pair.member_a) or not public.khairyat_club_active(pair.member_b) then return 'unavailable'; end if;
  peer := case when p_user = pair.member_a then pair.member_b else pair.member_a end;
  select lower(trim(u.email)), substring(trim(p.display_name) from '^[^[:space:]]+') into address, name
  from auth.users u join public.profiles p on p.user_id = u.id where u.id = peer and u.email_confirmed_at is not null;
  if address is null or name is null then return 'unavailable'; end if;
  if exists (select 1 from public.people where owner_id = p_user and email = address and status in ('accepted', 'invited')) then return 'saved'; end if;
  insert into public.people (owner_id, name, email) values (p_user, name, address);
  return 'saved';
exception when check_violation or unique_violation then
  return 'limit';
end;
$$;

do $$
declare fn regprocedure;
begin
  for fn in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'khairyat\_ghost\_%' escape '\'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end;
$$;
grant execute on function public.khairyat_ghost_can_subscribe(text) to authenticated, anon;

commit;

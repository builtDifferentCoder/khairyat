begin;

alter table public.admin_audit_log add column note text check (char_length(note) <= 500);
alter table public.admin_audit_log drop constraint admin_audit_log_action_check;
alter table public.admin_audit_log add constraint admin_audit_log_action_check check (action in ('test-push', 'pause',
  'resume', 'delete-user', 'add-admin', 'remove-admin', 'club-settings', 'club-moderation', 'club-account-ban'));
alter table public.leaderboard_entries add column removed_at timestamptz;

create or replace function public.khairyat_board_ranks(p_week date, p_now timestamptz)
returns table (member_id uuid, kept_count integer, rank integer)
language sql stable set search_path = '' as $$
  with counts as (
    select member.id, count(distinct s.pair_id)::integer as total
    from public.ghost_room_stats s join public.club_pairs p on p.id = s.pair_id
    cross join lateral (values (p.member_a), (p.member_b)) member(id)
    where s.outcome = 'kept' and s.ended_at >= (p_week::timestamp at time zone 'UTC')
      and s.ended_at < ((p_week + 7)::timestamp at time zone 'UTC')
    group by member.id
  )
  select m.user_id, c.total, row_number() over (order by c.total desc, m.public_id)::integer
  from counts c join public.club_members m on m.user_id = c.id
  where public.khairyat_club_active(m.user_id) and not exists (
    select 1 from public.club_sanctions s where s.member_id = m.user_id and s.type = 'leaderboard_removal'
      and s.starts_at <= p_now and public.khairyat_board_week(s.starts_at) = p_week
  );
$$;

create table public.club_filter_counts (
  member_id uuid not null references public.club_members(user_id) on delete cascade,
  minute timestamptz not null,
  count smallint not null check (count between 1 and 20),
  primary key (member_id, minute)
);
create index club_filter_counts_retention on public.club_filter_counts(minute);
alter table public.club_filter_counts enable row level security;
revoke all on public.club_filter_counts from public, anon, authenticated;
grant all on public.club_filter_counts to service_role;

create function public.khairyat_club_admin_filter_count(p_user uuid, p_room uuid, p_sender uuid, p_now timestamptz) returns boolean
language plpgsql set search_path = '' as $$
declare owner uuid;
begin
  select m.user_id into owner from public.ghost_rooms r join public.club_pairs p on p.id = r.pair_id
  join public.club_members m on m.public_id = p_sender and m.user_id in (p.member_a, p.member_b)
  where r.id = p_room and p_user = m.user_id and p.state = 'in_room'
    and p_now >= r.started_at and p_now < r.ends_at and not public.khairyat_ghost_paused(r.opened_at)
    and not public.khairyat_club_blocked(p.member_a, p.member_b)
    and public.khairyat_club_active(p.member_a) and public.khairyat_club_active(p.member_b);
  if owner is null then return false; end if;
  insert into public.club_filter_counts (member_id, minute, count) values (owner, date_trunc('minute', p_now), 1)
  on conflict (member_id, minute) do update set count = club_filter_counts.count + 1 where club_filter_counts.count < 20;
  return true;
end;
$$;

create or replace function public.khairyat_club_housekeeping(p_now timestamptz) returns void
language sql set search_path = '' as $$
  delete from public.club_country_checks where checked_at < p_now - interval '30 days';
  delete from public.club_filter_counts where minute < p_now - interval '30 days';
  update public.club_reports set transcript = null where resolved_at <= p_now - interval '30 days' and transcript is not null;
$$;

create function public.khairyat_club_admin_overview(p_now timestamptz) returns jsonb
language sql stable set search_path = '' as $$
  with accepted as (
    select accepted_at, row_number() over (partition by owner_id order by accepted_at, id) as accepted_number
    from public.people where status = 'accepted' and accepted_at is not null
  ), starts as (
    select pair_id, started_at from public.ghost_rooms where started_at is not null
    union all select pair_id, started_at from public.ghost_room_stats where started_at is not null
  ), hours as (
    select extract(hour from started_at at time zone 'UTC')::int as hour, count(*) as total from starts
    where started_at >= p_now - interval '30 days' group by 1 order by total desc, hour limit 5
  ), countries as (
    select m.country_code, count(*) as total from starts s join public.club_pairs p on p.id = s.pair_id
    join public.club_members m on m.user_id in (p.member_a, p.member_b)
    where s.started_at >= p_now - interval '30 days' and m.country_code is not null
    group by m.country_code order by total desc, m.country_code limit 5
  )
  select jsonb_build_object(
    'members', (select count(*) from public.club_members),
    'eligible', (select count(*) from accepted where accepted_number = 3
      and accepted_at >= (public.khairyat_board_week(p_now)::timestamp at time zone 'UTC') and accepted_at <= p_now),
    'requests', (select count(*) from public.club_requests),
    'accepted', (select count(*) from public.club_pairs p where
      (p.state in ('ready', 'in_room', 'kept', 'ghosted') and p.responded_at is not null)
      or exists (select 1 from public.ghost_room_stats s where s.pair_id = p.id)),
    'declined', (select count(*) from public.club_pairs where state = 'declined'),
    'ignored', (select count(*) from public.club_pairs where state = 'requested' and requested_at <= p_now - interval '1 day'),
    'opened', ((select count(*) from public.ghost_rooms) + (select count(*) from public.ghost_room_stats)),
    'finished', (select count(*) from public.ghost_room_stats where both_entered),
    'noShows', (select count(*) from public.ghost_room_stats where outcome = 'no_show'),
    'kept', (select count(*) from public.ghost_room_stats where outcome = 'kept'),
    'ghosted', (select count(*) from public.ghost_room_stats where outcome = 'ghosted'),
    'reports', (select count(*) from public.club_reports where status = 'open'),
    'sanctions', (select count(*) from public.club_sanctions where type <> 'warning' and starts_at <= p_now
      and (ends_at is null or ends_at > p_now)),
    'hours', coalesce((select jsonb_agg(to_jsonb(h) order by h.total desc, h.hour) from hours h), '[]'),
    'countries', coalesce((select jsonb_agg(to_jsonb(c) order by c.total desc, c.country_code) from countries c), '[]')
  );
$$;

create function public.khairyat_club_admin_member(p_member uuid) returns jsonb
language sql stable set search_path = '' as $$
  select jsonb_build_object('id', m.user_id, 'letter', m.letter, 'country', m.country_code, 'adult', m.is_adult,
    'status', case when m.status = 'suspended' and m.suspended_until <= now() then 'active' else m.status end,
    'buddies', (select count(*) from public.club_pairs p where m.user_id in (p.member_a, p.member_b)
      and p.state = 'kept' and not public.khairyat_club_blocked(p.member_a, p.member_b)),
    'made', (select count(*) from public.club_reports r where r.reporter_member_id = m.user_id),
    'received', (select count(*) from public.club_reports r where r.reported_member_id = m.user_id),
    'countries', coalesce((select jsonb_agg(to_jsonb(c) order by c.checked_at desc) from (
      select country_code, checked_at, timezone_mismatch, changed from public.club_country_checks c
      where c.member_id = m.user_id order by checked_at desc limit 15
    ) c), '[]'),
    'rooms', coalesce((select jsonb_agg(to_jsonb(s) order by s.ended_at desc) from (
      select s.ended_at, s.outcome from public.ghost_room_stats s join public.club_pairs p on p.id = s.pair_id
      where m.user_id in (p.member_a, p.member_b) order by s.ended_at desc limit 20
    ) s), '[]'),
    'reports', coalesce((select jsonb_agg(to_jsonb(r) order by r.created_at desc) from (
      select id, reason, status, created_at, reporter_member_id = m.user_id as made from public.club_reports r
      where m.user_id in (r.reporter_member_id, r.reported_member_id) order by created_at desc limit 20
    ) r), '[]'),
    'sanctions', coalesce((select jsonb_agg(to_jsonb(s) order by s.starts_at desc) from (
      select type, reason, starts_at, ends_at from public.club_sanctions s where s.member_id = m.user_id
      order by starts_at desc limit 20
    ) s), '[]'))
  from public.club_members m where m.user_id = p_member;
$$;

create function public.khairyat_club_admin_reports(p_report uuid default null) returns jsonb
language sql stable set search_path = '' as $$
  with report_counts as (
    select reported_member_id, count(*) as total from public.club_reports group by reported_member_id
  ), queue as (
    select r.id, r.reason, r.source, r.created_at, r.status, m.letter, m.country_code, c.total
    from public.club_reports r left join public.club_members m on m.user_id = r.reported_member_id
    left join report_counts c on c.reported_member_id = r.reported_member_id
    where r.status = 'open' order by c.total desc nulls last, r.created_at desc limit 50
  )
  select jsonb_build_object('queue', coalesce((select jsonb_agg(to_jsonb(q) order by q.total desc nulls last, q.created_at desc) from queue q), '[]'),
    'detail', (select jsonb_build_object('id', r.id, 'reason', r.reason, 'source', r.source, 'status', r.status,
      'created_at', r.created_at, 'details', r.details, 'note', r.resolution_note,
      'transcript', case when r.resolved_at is not null and r.resolved_at <= now() - interval '30 days' then null else r.transcript end,
      'reporter', public.khairyat_club_admin_member(r.reporter_member_id),
      'reported', public.khairyat_club_admin_member(r.reported_member_id))
    from public.club_reports r where r.id = p_report));
$$;

create function public.khairyat_club_admin_flags(p_now timestamptz) returns jsonb
language sql stable set search_path = '' as $$
  with recent_checks as (
    select distinct on (member_id) member_id, timezone_mismatch from public.club_country_checks
    where checked_at >= p_now - interval '30 days' order by member_id, checked_at desc
  ), active_flags as (
    select member_id, 'timezone' as kind, 1::bigint as total from recent_checks where timezone_mismatch
    union all select member_id, 'country', count(*) from public.club_country_checks
      where changed and checked_at >= p_now - interval '30 days' group by member_id having count(*) > 2
    union all select member_id, 'requests', count(*) from public.club_requests
      where sent_at >= p_now - interval '10 minutes' group by member_id having count(*) >= 5
    union all select member.id, 'ghosted', count(*) filter (where s.outcome = 'ghosted')
      from public.ghost_room_stats s join public.club_pairs p on p.id = s.pair_id
      cross join lateral (values (p.member_a), (p.member_b)) member(id)
      where s.both_entered and s.ended_at >= p_now - interval '30 days' group by member.id having count(*) >= 3
        and 2 * count(*) filter (where s.outcome = 'ghosted') > count(*)
    union all select reported_member_id, 'reports', count(*) from public.club_reports
      where created_at >= p_now - interval '30 days' group by reported_member_id having count(*) >= 2
    union all select member_id, 'filters', sum(count) from public.club_filter_counts
      where minute >= p_now - interval '30 days' group by member_id having sum(count) >= 5
    union all select blocked_member_id, 'blocks', count(*) from public.blocks
      where created_at >= p_now - interval '30 days' group by blocked_member_id having count(*) >= 5
  ), members as (
    select m.user_id, m.letter, m.country_code, jsonb_agg(jsonb_build_object('kind', f.kind, 'count', f.total) order by f.kind) as reasons
    from active_flags f join public.club_members m on m.user_id = f.member_id
    group by m.user_id, m.letter, m.country_code order by count(*) desc, m.public_id limit 50
  )
  select coalesce(jsonb_agg(to_jsonb(m)), '[]') from members m;
$$;

create function public.khairyat_club_admin_board(p_now timestamptz, p_week date default null) returns jsonb
language sql stable set search_path = '' as $$
  with week as (select coalesce(p_week, public.khairyat_board_week(p_now)) as starts),
  entries as (
    select r.member_id, r.rank, r.kept_count, coalesce(m.ring_until > p_now, false) as badge
    from public.khairyat_board_ranks(public.khairyat_board_week(p_now), p_now) r
    join public.club_members m on m.user_id = r.member_id where p_week is null
    union all select e.member_id, e.rank, e.kept_count, e.badge_awarded
    from public.leaderboard_entries e where e.week_start = p_week and e.removed_at is null
  ), visible as (
    select m.user_id, m.letter, m.country_code, e.rank, e.kept_count, e.badge from entries e
    join public.club_members m on m.user_id = e.member_id order by e.rank limit 50
  )
  select jsonb_build_object('week', starts, 'live', p_week is null,
    'weeks', coalesce((select jsonb_agg(w.week_start order by w.week_start desc) from public.leaderboard_weeks w), '[]'),
    'entries', coalesce((select jsonb_agg(to_jsonb(v) order by v.rank) from visible v), '[]')) from week;
$$;

create function public.khairyat_club_admin_moderate(p_actor uuid, p_email text, p_member uuid, p_report uuid,
  p_operation text, p_days integer, p_note text, p_week date, p_now timestamptz) returns text
language plpgsql set search_path = '' as $$
declare
  member public.club_members;
  report public.club_reports;
  sanction text;
  until_at timestamptz;
  note text := trim(p_note);
begin
  if note is null or char_length(note) not between 1 and 500 or p_member = p_actor
    or p_operation is null or p_operation not in ('dismiss', 'warn', 'suspend', 'ban', 'ban-account', 'remove-entry', 'grant-badge', 'remove-badge') then return 'invalid'; end if;
  if p_report is not null then
    select * into report from public.club_reports where id = p_report for update;
    if report.id is null or report.status <> 'open' or report.reported_member_id is distinct from p_member then return 'invalid'; end if;
  elsif p_operation = 'dismiss' then return 'invalid';
  end if;
  if p_operation <> 'dismiss' then
    select * into member from public.club_members where user_id = p_member for update;
    if member.user_id is null then return 'invalid'; end if;
  end if;
  if p_operation = 'warn' then sanction := 'warning';
  elsif p_operation = 'suspend' then
    if p_days is null or p_days not between 1 and 3650 or member.status = 'banned' then return 'invalid'; end if;
    sanction := 'suspension'; until_at := p_now + make_interval(days => p_days);
    update public.club_members set status = 'suspended', suspended_until = greatest(until_at, suspended_until)
    where user_id = p_member;
  elsif p_operation in ('ban','ban-account') then
    sanction := 'ban';
    update public.club_members set status = 'banned', suspended_until = null, ring_until = null where user_id = p_member;
  elsif p_operation = 'remove-entry' then
    if p_week is null then
      sanction := 'leaderboard_removal'; until_at := (public.khairyat_board_week(p_now) + 7)::timestamp at time zone 'UTC';
      update public.club_members set ring_until = null where user_id = p_member;
    else
      update public.leaderboard_entries set removed_at = p_now, badge_awarded = false
      where week_start = p_week and member_id = p_member and removed_at is null;
      if not found then return 'invalid'; end if;
      if p_week + 7 = public.khairyat_board_week(p_now) then update public.club_members set ring_until = null where user_id = p_member; end if;
    end if;
  elsif p_operation in ('grant-badge','remove-badge') then
    if p_week is not null then
      update public.leaderboard_entries set badge_awarded = p_operation = 'grant-badge'
      where week_start = p_week and member_id = p_member and removed_at is null;
      if not found then return 'invalid'; end if;
    end if;
    if p_week is null or p_week + 7 = public.khairyat_board_week(p_now) then
      update public.club_members set ring_until = case when p_operation = 'grant-badge'
        then (public.khairyat_board_week(p_now) + 7)::timestamp at time zone 'UTC' end where user_id = p_member;
    end if;
  end if;
  if sanction is not null then
    insert into public.club_sanctions(member_id,type,reason,starts_at,ends_at,created_by,report_id)
    values (p_member,sanction,note,p_now,until_at,p_actor,p_report);
  end if;
  if p_report is not null then
    update public.club_reports set status = case when p_operation = 'dismiss' then 'dismissed' else 'actioned' end,
      resolved_at = p_now, resolved_by = p_actor, resolution_note = note where id = p_report;
  end if;
  insert into public.admin_audit_log(actor_id,actor_email,action,target,result,note)
  values (p_actor,p_email,'club-moderation',concat(p_operation,':',coalesce(p_report,p_member)),'succeeded',note);
  return 'saved';
end;
$$;

do $$
declare fn regprocedure;
begin
  for fn in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'khairyat\_club\_admin\_%' escape '\'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end;
$$;

commit;

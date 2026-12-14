begin;

create index ghost_room_stats_kept_week on public.ghost_room_stats(ended_at, pair_id) where outcome = 'kept';

create function public.khairyat_board_week(p_time timestamptz) returns date
language sql immutable set search_path = '' as $$
  select date_trunc('week', p_time at time zone 'UTC')::date;
$$;

create function public.khairyat_board_ranks(p_week date, p_now timestamptz)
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
      and s.starts_at <= p_now and (s.ends_at is null or s.ends_at > p_now)
  );
$$;

create function public.khairyat_board_live(p_user uuid, p_now timestamptz) returns jsonb
language sql stable set search_path = '' as $$
  with week as (select public.khairyat_board_week(p_now) as starts),
  visible as (
    select r.rank, r.kept_count, m.public_id, m.letter, m.country_code, m.user_id = p_user as self,
      coalesce(m.ring_until > p_now, false) as glowing
    from week cross join lateral public.khairyat_board_ranks(week.starts, p_now) r
    join public.club_members m on m.user_id = r.member_id
    where not public.khairyat_club_blocked(p_user, m.user_id)
  ), top as (
    select * from visible order by rank limit 20
  ), rows as (
    select * from top union all select * from visible v where v.self and not exists (select 1 from top where self)
  )
  select jsonb_build_object('week', week.starts, 'badges', s.leaderboard_top_n_badge,
    'members', coalesce((select jsonb_agg(to_jsonb(r) order by r.rank) from rows r), '[]'::jsonb))
  from week cross join public.app_settings s
  where s.club_enabled and public.khairyat_club_active(p_user);
$$;

create function public.khairyat_board_snapshot(p_now timestamptz) returns integer
language plpgsql set search_path = '' as $$
declare
  current_week date := public.khairyat_board_week(p_now);
  target date;
  first_week date;
  inserted date;
  badge_count smallint;
  saved integer := 0;
begin
  -- The weekly row and its entries commit together. The lock bounds concurrent archive work.
  if not pg_try_advisory_xact_lock(hashtext('khairyat-leaderboard-weekly')) then return 0; end if;
  select leaderboard_top_n_badge into badge_count from public.app_settings;
  select max(week_start) + 7 into first_week from public.leaderboard_weeks;
  if first_week is null then
    select public.khairyat_board_week(min(ended_at)) into first_week from public.ghost_room_stats where outcome = 'kept';
    first_week := least(coalesce(first_week, current_week - 7), current_week - 7);
  end if;
  for target in select first_week + step * 7 from generate_series(0, 3) step where first_week + step * 7 < current_week
  loop
    insert into public.leaderboard_weeks (week_start) values (target) on conflict do nothing returning week_start into inserted;
    if inserted is null then continue; end if;
    insert into public.leaderboard_entries (week_start, member_id, kept_count, rank, badge_awarded)
    select target, r.member_id, r.kept_count, r.rank, r.rank <= badge_count from public.khairyat_board_ranks(target, p_now) r;
    if p_now < ((target + 14)::timestamp at time zone 'UTC') then
      update public.club_members m set ring_until = greatest(m.ring_until, (target + 14)::timestamp at time zone 'UTC')
      from public.leaderboard_entries e where e.week_start = target and e.badge_awarded and m.user_id = e.member_id;
    end if;
    saved := saved + 1;
  end loop;
  return saved;
end;
$$;

do $$
declare fn regprocedure;
begin
  for fn in select p.oid::regprocedure from pg_proc p join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname like 'khairyat\_board\_%' escape '\'
  loop
    execute format('revoke all on function %s from public, anon, authenticated', fn);
    execute format('grant execute on function %s to service_role', fn);
  end loop;
end;
$$;

commit;

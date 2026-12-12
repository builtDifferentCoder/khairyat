begin;

alter table public.admins add column from_environment boolean not null default false;

create table public.admin_audit_log (
  id bigint generated always as identity primary key,
  actor_id uuid references auth.users(id) on delete set null,
  actor_email text not null,
  action text not null check (action in ('test-push', 'pause', 'resume', 'delete-user', 'add-admin', 'remove-admin')),
  target text not null,
  result text not null default 'started' check (result in ('started', 'succeeded', 'failed')),
  created_at timestamptz not null default now()
);

create index admin_audit_log_date_idx on public.admin_audit_log (created_at desc);
alter table public.admin_audit_log enable row level security;
revoke all on public.admin_audit_log from public, anon, authenticated;
grant all on public.admin_audit_log to service_role;

create function public.khairyat_admin_overview(p_now timestamptz)
returns jsonb language sql stable security definer set search_path = '' as $$
  with bounds as (
    select (p_now at time zone 'UTC')::date as day, date_trunc('day', p_now, 'UTC') as start_at
  ),
  today_checkins as (
    select c.status from public.checkins c join public.profiles p on p.user_id = c.user_id
    where p.deleted_at is null and c.local_date = (p_now at time zone p.timezone)::date
  ),
  week_checkins as (
    select c.status from public.checkins c join public.profiles p on p.user_id = c.user_id
    where p.deleted_at is null and c.local_date between (p_now at time zone p.timezone)::date - 6
      and (p_now at time zone p.timezone)::date and c.status in ('checked_in', 'missed')
  ),
  chart as (
    select series.day::date as day,
      (select count(*) from auth.users u
       where u.created_at >= series.day at time zone 'UTC' and u.created_at < (series.day + interval '1 day') at time zone 'UTC') as count
    from bounds b cross join lateral generate_series((b.day - 6)::timestamp, b.day::timestamp, interval '1 day') as series(day)
  )
  select jsonb_build_object(
    'total', (select count(*) from auth.users),
    'new_today', (select count(*) from auth.users u where u.created_at >= b.start_at),
    'new_week', (select count(*) from auth.users u where u.created_at >= b.start_at - interval '6 days'),
    'new_month', (select count(*) from auth.users u where u.created_at >= b.start_at - interval '29 days'),
    'active', (select count(*) from (
      select id from auth.users u where u.last_sign_in_at >= b.start_at
      union select user_id from public.checkins c where c.checked_in_at >= b.start_at
    ) visitors),
    'done', (select count(*) from today_checkins where status = 'checked_in'),
    'pending', (select count(*) from today_checkins where status = 'pending'),
    'missed', (select count(*) from today_checkins where status = 'missed'),
    'checkin_rate', (select coalesce(round(100.0 * count(*) filter (where status = 'checked_in') / nullif(count(*), 0)), 0) from week_checkins),
    'alerts_today', (select count(*) from public.alerts a where a.delivery_status = 'sent' and a.sent_at >= b.start_at),
    'alerts_week', (select count(*) from public.alerts a where a.delivery_status = 'sent' and a.sent_at >= b.start_at - interval '6 days'),
    'invited', (select count(*) from public.people where status = 'invited'),
    'accepted', (select count(*) from public.people where status = 'accepted'),
    'push_working', (select count(*) from public.push_subscriptions where failed_count = 0),
    'push_failed', (select count(*) from public.push_subscriptions where failed_count > 0),
    'paused', (select count(*) from public.profiles p where p.deleted_at is null and p.paused_until >= (p_now at time zone p.timezone)::date),
    'emails_today', (select count(*) from public.notification_jobs j where j.channel = 'email' and j.sent_at >= b.start_at),
    'heartbeat', (select tick_at from public.heartbeats order by tick_at desc limit 1),
    'chart', (select jsonb_agg(to_jsonb(chart) order by day) from chart)
  ) from bounds b;
$$;

create function public.khairyat_admin_users(p_search text, p_sort text, p_offset integer, p_limit integer, p_now timestamptz)
returns table (
  id uuid, email text, name text, timezone text, joined_at timestamptz,
  streak bigint, last_checkin timestamptz, people_count bigint, push_enabled boolean, status text, total bigint
)
language sql stable security definer set search_path = '' as $$
  with matching as (
    select u.id, u.email::text, p.display_name as name, p.timezone, u.created_at as joined_at,
      (p_now at time zone p.timezone)::date as today,
      p.paused_until
    from auth.users u left join public.profiles p on p.user_id = u.id and p.deleted_at is null
    where p_search = '' or strpos(lower(coalesce(u.email, '')), lower(p_search)) > 0
      or strpos(lower(coalesce(p.display_name, '')), lower(p_search)) > 0
  ),
  rows as (
    select m.id, m.email, m.name, m.timezone, m.joined_at,
      (select count(*) from (
        select c.local_date, (row_number() over (order by c.local_date desc) - 1)::integer as distance
        from public.checkins c where c.user_id = m.id and c.status = 'checked_in' and c.local_date <= m.today
      ) history where history.local_date + history.distance = case
        when exists (select 1 from public.checkins c where c.user_id = m.id and c.local_date = m.today and c.status = 'checked_in')
          then m.today else m.today - 1 end
      ) as streak,
      (select max(c.checked_in_at) from public.checkins c where c.user_id = m.id) as last_checkin,
      (select count(*) from public.people p where p.owner_id = m.id and p.status in ('invited', 'accepted')) as people_count,
      exists (select 1 from public.push_subscriptions s where s.user_id = m.id and s.failed_count = 0) as push_enabled,
      case when m.timezone is null then 'setup' when m.paused_until >= m.today then 'paused' else 'active' end as status,
      count(*) over () as total
    from matching m
  )
  select * from rows r order by
    case when p_sort = 'name' then lower(coalesce(r.name, r.email)) end asc nulls last,
    case when p_sort = 'email' then lower(r.email) end asc nulls last,
    case when p_sort = 'timezone' then r.timezone end asc nulls last,
    case when p_sort = 'streak' then r.streak end desc nulls last,
    case when p_sort = 'checkin' then r.last_checkin end desc nulls last,
    case when p_sort = 'people' then r.people_count end desc nulls last,
    case when p_sort = 'push' then r.push_enabled end desc nulls last,
    case when p_sort = 'status' then r.status end asc nulls last,
    r.joined_at desc, r.id
  offset greatest(p_offset, 0) limit least(greatest(p_limit, 1), 100);
$$;

revoke all on function public.khairyat_admin_overview(timestamptz),
  public.khairyat_admin_users(text, text, integer, integer, timestamptz) from public, anon, authenticated;
grant execute on function public.khairyat_admin_overview(timestamptz),
  public.khairyat_admin_users(text, text, integer, integer, timestamptz) to service_role;

commit;

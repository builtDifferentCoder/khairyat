begin;

alter table public.profiles
  add column current_streak integer not null default 0 check (current_streak >= 0),
  add column best_streak integer not null default 0 check (best_streak >= current_streak),
  add column streak_updated_on date;

alter table public.notification_jobs drop constraint notification_jobs_kind_check;
alter table public.notification_jobs add constraint notification_jobs_kind_check check (kind in
  ('invite','ask','reminder','missed','reached','checked-in','club-request','club-accepted','club-entered','tier'));

-- Keep the original calendar day when the schedule moves today's row across midnight.
alter table public.checkins add column streak_origin date;
create function public.khairyat_streak_origin() returns trigger language plpgsql set search_path = '' as $$
begin
  new.streak_origin := coalesce(old.streak_origin,old.local_date);
  return new;
end;
$$;
create trigger streak_origin before update of local_date on public.checkins
  for each row when (old.local_date <> new.local_date) execute function public.khairyat_streak_origin();

-- Stored local dates and absolute deadlines remain authoritative through DST and travel.
-- Recalculate one indexed user's history, including out-of-order scheduler outcomes.
create function public.khairyat_recount_streak(p_user uuid) returns integer
language plpgsql set search_path = '' as $$
declare
  current_days integer;
  best_days integer;
  last_day date;
begin
  perform 1 from public.profiles where user_id=p_user for update;
  with days as (
    select local_date, status, least(local_date,streak_origin) as starts,
      lag(local_date) over (order by local_date) as previous,
      status='checked_in' and checked_in_at < alert_at as timely,
      lead(local_date) over (order by local_date) as following
    from public.checkins where user_id=p_user
  ), runs as (
    select *, sum(case when starts > previous + 1 or (status <> 'paused' and timely is not true)
      then 1 else 0 end) over (order by local_date) as run
    from days where status <> 'pending' or following is not null
  ), totals as (
    select run, count(*) filter (where timely)::integer as days, max(local_date) as ending
    from runs group by run
  )
  select days, max(days) over (), ending into current_days,best_days,last_day
    from totals order by ending desc limit 1;
  update public.profiles set current_streak=coalesce(current_days,0),
    best_streak=greatest(best_streak,coalesce(best_days,0)), streak_updated_on=last_day
    where user_id=p_user;
  return coalesce(current_days,0);
end;
$$;

create function public.khairyat_streak_outcome() returns trigger language plpgsql set search_path = '' as $$
declare
  days integer;
begin
  if tg_op='INSERT' and new.status='pending' then return new; end if;
  days := public.khairyat_recount_streak(new.user_id);
  if new.status='checked_in' and new.checked_in_at < new.alert_at and days in (7,30,100,365,1000)
    and (tg_op='INSERT' or old.status <> 'checked_in') then
    insert into public.notification_jobs (delivery_key,kind,owner_id,checkin_id)
      values ('tier:'||new.id||':'||days,'tier',new.user_id,new.id)
      on conflict(delivery_key) do nothing;
  end if;
  return new;
end;
$$;
create trigger streak_outcome after insert or update of status,checked_in_at,local_date,alert_at on public.checkins
  for each row execute function public.khairyat_streak_outcome();

revoke all on function public.khairyat_streak_origin(),public.khairyat_recount_streak(uuid),
  public.khairyat_streak_outcome() from public,anon,authenticated;
grant execute on function public.khairyat_recount_streak(uuid) to service_role;

select public.khairyat_recount_streak(user_id) from public.profiles where deleted_at is null;
commit;

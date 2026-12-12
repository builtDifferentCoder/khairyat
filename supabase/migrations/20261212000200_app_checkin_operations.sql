begin;

alter table public.checkins
  add column asked_at timestamptz,
  add column reminded_at timestamptz;

create function public.khairyat_ensure_checkin(p_user uuid, p_now timestamptz)
returns public.checkins language plpgsql set search_path = '' as $$
declare
  settings public.profiles;
  local_day date;
  ask timestamptz;
  current_row public.checkins;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  select * into strict settings from public.profiles where user_id = p_user and deleted_at is null;
  local_day := (p_now at time zone settings.timezone)::date;
  ask := (local_day + settings.checkin_time) at time zone settings.timezone;
  insert into public.checkins (user_id, local_date, ask_at, remind_at, alert_at, status)
  values (p_user, local_day, ask, ask + make_interval(mins => settings.reminder_after_minutes),
    ask + make_interval(mins => settings.alert_after_minutes),
    case when settings.paused_until >= local_day then 'paused' else 'pending' end)
  on conflict (user_id, local_date) do nothing;
  select * into strict current_row from public.checkins where user_id = p_user and local_date = local_day;
  return current_row;
end;
$$;

create function public.khairyat_save_profile(p_user uuid, p_changes jsonb, p_now timestamptz)
returns public.profiles language plpgsql set search_path = '' as $$
declare
  previous public.profiles;
  updated public.profiles;
  prior_day date;
  local_day date;
  ask timestamptz;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  select * into previous from public.profiles where user_id = p_user and deleted_at is null;
  if found then
    update public.profiles set
      display_name = coalesce(p_changes->>'display_name', display_name),
      timezone = coalesce(p_changes->>'timezone', timezone),
      checkin_time = coalesce((p_changes->>'checkin_time')::time, checkin_time),
      reminder_after_minutes = coalesce((p_changes->>'reminder_after_minutes')::smallint, reminder_after_minutes),
      alert_after_minutes = coalesce((p_changes->>'alert_after_minutes')::smallint, alert_after_minutes),
      paused_until = case when p_changes ? 'paused_until' then (p_changes->>'paused_until')::date else paused_until end
    where user_id = p_user returning * into updated;
  else
    insert into public.profiles (user_id, display_name, timezone, checkin_time, reminder_after_minutes, alert_after_minutes)
    values (p_user, p_changes->>'display_name', p_changes->>'timezone', (p_changes->>'checkin_time')::time,
      (p_changes->>'reminder_after_minutes')::smallint, (p_changes->>'alert_after_minutes')::smallint)
    returning * into updated;
  end if;

  local_day := (p_now at time zone updated.timezone)::date;
  prior_day := (p_now at time zone previous.timezone)::date;
  if prior_day <> local_day and not exists (
    select 1 from public.checkins where user_id = p_user and local_date = local_day
  ) then
    -- Keep today's existing row, its delivery history, and its ID when travelling across midnight.
    update public.checkins set local_date = local_day where user_id = p_user and local_date = prior_day;
  end if;

  perform public.khairyat_ensure_checkin(p_user, p_now);
  ask := (local_day + updated.checkin_time) at time zone updated.timezone;
  update public.checkins set
    ask_at = case when asked_at is null then ask else ask_at end,
    remind_at = (case when asked_at is null then ask else ask_at end) + make_interval(mins => updated.reminder_after_minutes),
    alert_at = (case when asked_at is null then ask else ask_at end) + make_interval(mins => updated.alert_after_minutes),
    status = case when updated.paused_until >= local_day then 'paused' else 'pending' end
  where user_id = p_user and local_date = local_day and status in ('pending', 'paused');
  return updated;
end;
$$;

create function public.khairyat_check_in(p_user uuid, p_id uuid, p_now timestamptz)
returns public.checkins language plpgsql set search_path = '' as $$
declare
  current_row public.checkins;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  update public.checkins set checked_in_at = p_now, status = 'checked_in'
  where id = p_id and user_id = p_user and status in ('pending', 'missed') and checked_in_at is null
  returning * into current_row;
  if not found then
    select * into current_row from public.checkins where id = p_id and user_id = p_user and checked_in_at is not null;
  end if;
  return current_row;
end;
$$;

revoke all on function public.khairyat_ensure_checkin(uuid, timestamptz),
  public.khairyat_save_profile(uuid, jsonb, timestamptz), public.khairyat_check_in(uuid, uuid, timestamptz)
  from public, anon, authenticated;
grant execute on function public.khairyat_ensure_checkin(uuid, timestamptz),
  public.khairyat_save_profile(uuid, jsonb, timestamptz), public.khairyat_check_in(uuid, uuid, timestamptz)
  to service_role;

commit;

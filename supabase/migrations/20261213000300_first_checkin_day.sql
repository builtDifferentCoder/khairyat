begin;

create or replace function public.khairyat_ensure_checkin(p_user uuid, p_now timestamptz)
returns public.checkins language plpgsql set search_path = '' as $$
declare
  settings public.profiles;
  local_day date;
  profile_day date;
  ask timestamptz;
  deadline timestamptz;
  current_row public.checkins;
begin
  perform pg_advisory_xact_lock(hashtextextended(p_user::text, 0));
  select * into strict settings from public.profiles where user_id = p_user and deleted_at is null;
  local_day := (p_now at time zone settings.timezone)::date;

  select * into current_row from public.checkins where user_id = p_user and local_date = local_day;
  if found then return current_row; end if;

  ask := (local_day + settings.checkin_time) at time zone settings.timezone;
  deadline := ask + make_interval(mins => settings.alert_after_minutes);
  profile_day := (settings.created_at at time zone settings.timezone)::date;
  -- A profile created with no time left to check in starts the next local day.
  if profile_day > local_day or (profile_day = local_day and settings.created_at >= deadline) then
    return null;
  end if;

  insert into public.checkins (user_id, local_date, ask_at, remind_at, alert_at, status)
  values (p_user, local_day, ask, ask + make_interval(mins => settings.reminder_after_minutes),
    deadline, case when settings.paused_until >= local_day then 'paused' else 'pending' end)
  on conflict (user_id, local_date) do nothing;
  select * into strict current_row from public.checkins where user_id = p_user and local_date = local_day;
  return current_row;
end;
$$;

commit;

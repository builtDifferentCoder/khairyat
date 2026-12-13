begin;

create index people_active_contact_email_idx on public.people (lower(email))
  where status in ('invited', 'accepted');

create function public.khairyat_link_verified_contact(p_viewer uuid)
returns void language sql security definer set search_path = '' as $$
  update public.people p set contact_user_id = u.id
  from auth.users u
  where u.id = p_viewer and u.email_confirmed_at is not null
    and lower(u.email) = lower(p.email) and p.owner_id <> u.id
    and p.status = 'accepted' and p.contact_user_id is distinct from u.id;
$$;

create function public.khairyat_looking_out_for(p_viewer uuid, p_now timestamptz)
returns table (
  person_id uuid, name text, request boolean, timezone text, paused boolean,
  checkin_id uuid, status text, asked_at timestamptz, alert_at timestamptz,
  checked_in_at timestamptz, resolved_at timestamptz, phone text
) language sql stable security definer set search_path = '' as $$
  select p.id, owner.display_name, p.status = 'invited',
    case when p.status = 'accepted' then owner.timezone end,
    case when p.status = 'accepted' then coalesce(owner.paused_until >= day.local_date, false) end,
    c.id, c.status, c.asked_at, c.alert_at, c.checked_in_at, c.resolved_at,
    case when c.status = 'missed' and c.resolved_at is null then owner.shared_phone end
  from auth.users u
  join public.people p on lower(p.email) = lower(u.email) and p.owner_id <> u.id
  join public.profiles owner on owner.user_id = p.owner_id and owner.deleted_at is null
  cross join lateral (select (p_now at time zone owner.timezone)::date as local_date) day
  left join public.checkins c on p.status = 'accepted' and p.contact_user_id = u.id
    and c.user_id = p.owner_id and c.local_date = day.local_date
  where u.id = p_viewer and u.email_confirmed_at is not null
    and p.status in ('invited', 'accepted')
    and (
      (p.status = 'accepted' and p.contact_user_id = u.id)
      or (p.status = 'invited' and p.invited_at > p_now - interval '14 days')
    )
  order by (p.status = 'invited') desc,
    (c.status is not distinct from 'missed' and c.resolved_at is null) desc,
    owner.display_name, p.id;
$$;

create function public.khairyat_answer_watch_request(p_viewer uuid, p_person uuid, p_answer text, p_now timestamptz)
returns boolean language sql security definer set search_path = '' as $$
  with answered as (
    update public.people p set status = p_answer, invite_token_hash = null,
      accepted_at = case when p_answer = 'accepted' then p_now end,
      contact_user_id = case when p_answer = 'accepted' then u.id end
    from auth.users u, public.profiles owner
    where p.id = p_person and p.status = 'invited' and p_answer in ('accepted', 'declined')
      and p.invited_at > p_now - interval '14 days'
      and u.id = p_viewer and u.email_confirmed_at is not null
      and lower(u.email) = lower(p.email) and p.owner_id <> u.id
      and owner.user_id = p.owner_id and owner.deleted_at is null
    returning p.id
  )
  select exists(select 1 from answered);
$$;

create function public.khairyat_resolve_watch_alert(p_viewer uuid, p_person uuid, p_checkin uuid, p_now timestamptz)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  owner_id uuid;
begin
  select p.owner_id into owner_id from public.people p
    where p.id = p_person and p.contact_user_id = p_viewer and p.status = 'accepted';
  if not found then return false; end if;

  -- Use the existing scheduler's lock order before taking the relationship row lock.
  perform pg_advisory_xact_lock(hashtextextended(owner_id::text, 0));
  perform 1
  from auth.users u
  join public.people p on p.id = p_person and p.contact_user_id = u.id and lower(p.email) = lower(u.email)
  join public.profiles owner on owner.user_id = p.owner_id and owner.deleted_at is null
  join public.checkins c on c.id = p_checkin and c.user_id = owner.user_id
    and c.local_date = (p_now at time zone owner.timezone)::date
  where u.id = p_viewer and u.email_confirmed_at is not null and p.status = 'accepted'
  for update of p;
  if not found then return false; end if;

  return public.khairyat_resolve_alert(p_checkin, p_person, p_now);
end;
$$;

revoke all on function public.khairyat_link_verified_contact(uuid), public.khairyat_looking_out_for(uuid, timestamptz),
  public.khairyat_answer_watch_request(uuid, uuid, text, timestamptz),
  public.khairyat_resolve_watch_alert(uuid, uuid, uuid, timestamptz) from public, anon, authenticated;
grant execute on function public.khairyat_link_verified_contact(uuid), public.khairyat_looking_out_for(uuid, timestamptz),
  public.khairyat_answer_watch_request(uuid, uuid, text, timestamptz),
  public.khairyat_resolve_watch_alert(uuid, uuid, uuid, timestamptz) to service_role;

commit;

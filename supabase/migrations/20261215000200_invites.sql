begin;

alter table public.people alter column email drop not null,
  add column mail_id text unique,
  add column delivery_status text check (delivery_status in ('sent','delivered','bounced','failed'));

create table public.invite_links (
  user_id uuid primary key references public.profiles(user_id) on delete cascade,
  token uuid not null unique default gen_random_uuid(),
  topic uuid not null unique default gen_random_uuid()
);
alter table public.invite_links enable row level security;
revoke all on public.invite_links from public, anon, authenticated;
grant select, insert, update, delete on public.invite_links to service_role;

create function public.khairyat_inbox(p_viewer uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.invite_links(user_id)
    select user_id from public.profiles where user_id = p_viewer and deleted_at is null
    on conflict do nothing;
  return (
    select jsonb_build_object('token', l.token, 'topic', l.topic, 'requests', (
      select coalesce(jsonb_agg(to_jsonb(r) - 'created' order by created desc, id), '[]'::jsonb) from (
        select 'person' as kind, p.id, split_part(trim(o.display_name),' ',1) as name,
          null::text as country, p.invited_at as created
        from public.people p join public.profiles o on o.user_id=p.owner_id and o.deleted_at is null
        join auth.users u on u.id=p_viewer and u.email_confirmed_at is not null and lower(u.email)=lower(p.email)
        where p.owner_id<>p_viewer and p.status='invited' and p.invited_at > now()-interval '14 days'
        union all
        select 'club', m.public_id, m.letter, m.country_code, cp.requested_at
        from public.club_pairs cp join public.club_members m on m.user_id=cp.requested_by
        where p_viewer in (cp.member_a, cp.member_b) and cp.requested_by<>p_viewer and cp.state='requested'
          and exists(select 1 from public.app_settings where club_enabled and ghost_room_enabled)
          and public.khairyat_club_active(p_viewer) and public.khairyat_club_active(m.user_id)
          and not public.khairyat_club_blocked(p_viewer,m.user_id)
      ) r
    )) from public.invite_links l where l.user_id=p_viewer
  );
end;
$$;

-- An email requires the usual single-use confirmation. Push-only contacts are linked by account ID.
create function public.khairyat_accept_personal(p_viewer uuid, p_token uuid, p_email text)
returns text language plpgsql set search_path = '' as $$
declare
  sender uuid;
  first_name text;
begin
  select l.user_id into sender from public.invite_links l join public.profiles o on o.user_id=l.user_id
    where l.token=p_token and l.user_id<>p_viewer and o.deleted_at is null for update of l;
  if sender is null then return 'invalid'; end if;
  select split_part(trim(display_name),' ',1) into first_name from public.profiles
    where user_id=p_viewer and deleted_at is null and not setup_pending;
  if first_name is null then return 'invalid'; end if;
  if exists(select 1 from public.people where owner_id=sender and contact_user_id=p_viewer and status='accepted')
    then return 'accepted'; end if;
  if p_email is null then
    perform 1 from public.push_subscriptions where user_id=p_viewer and failed_count=0 for share;
    if not found then return 'channel'; end if;
    insert into public.people(owner_id,name,status,contact_user_id,accepted_at,invited_at)
      values(sender,first_name,'accepted',p_viewer,now(),now());
    return 'accepted';
  end if;
  if public.account_attempt('personal:'||p_viewer::text) > 5 then return 'invalid'; end if;
  insert into public.people(owner_id,name,email,status,invited_at)
    values(sender,first_name,lower(p_email),'invited',now());
  return 'confirm';
exception when unique_violation or check_violation then return 'invalid';
end;
$$;

-- A push-only person cannot receive alerts once the final device is gone.
create function public.khairyat_last_device_removed() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if not exists(select from public.push_subscriptions where user_id=old.user_id) then
    update public.people set status='removed',contact_user_id=null
      where contact_user_id=old.user_id and email is null and status='accepted';
  end if;
  return old;
end;
$$;
revoke all on function public.khairyat_last_device_removed() from public,anon,authenticated;
create trigger last_device_removed after delete on public.push_subscriptions
  for each row execute function public.khairyat_last_device_removed();

-- Only a change signal is broadcast. Clients re-read their own inbox on the server.
create function public.khairyat_invite_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  recipient uuid;
  target uuid;
begin
  if tg_table_name='people' then
    select id into recipient from auth.users where email_confirmed_at is not null and lower(email)=lower(new.email);
  else
    recipient := case when new.requested_by=new.member_a then new.member_b else new.member_a end;
  end if;
  select topic into target from public.invite_links where user_id=recipient;
  if target is not null and to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null then
    perform realtime.send('{}'::jsonb,'changed','inbox:'||target,false);
  end if;
  return new;
exception when others then
  -- A Realtime outage must not roll back a response.
  return new;
end;
$$;
create trigger contact_invite_changed after insert or update of status, invited_at on public.people
  for each row execute function public.khairyat_invite_changed();
create trigger room_invite_changed after insert or update of state on public.club_pairs
  for each row execute function public.khairyat_invite_changed();

revoke all on function public.khairyat_inbox(uuid), public.khairyat_accept_personal(uuid,uuid,text),
  public.khairyat_invite_changed() from public,anon,authenticated;
grant execute on function public.khairyat_inbox(uuid), public.khairyat_accept_personal(uuid,uuid,text) to service_role;

create or replace function public.khairyat_looking_out_for(p_viewer uuid, p_now timestamptz)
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
  join public.people p on (lower(p.email) = lower(u.email) or (p.email is null and p.contact_user_id=u.id)) and p.owner_id <> u.id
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

create or replace function public.khairyat_resolve_watch_alert(p_viewer uuid, p_person uuid, p_checkin uuid, p_now timestamptz)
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
  join public.people p on p.id = p_person and p.contact_user_id = u.id and (lower(p.email) = lower(u.email) or (p.email is null and p.contact_user_id=u.id))
  join public.profiles owner on owner.user_id = p.owner_id and owner.deleted_at is null
  join public.checkins c on c.id = p_checkin and c.user_id = owner.user_id
    and c.local_date = (p_now at time zone owner.timezone)::date
  where u.id = p_viewer and u.email_confirmed_at is not null and p.status = 'accepted'
  for update of p;
  if not found then return false; end if;

  return public.khairyat_resolve_alert(p_checkin, p_person, p_now);
end;
$$;

create function public.khairyat_invite_recipient(p_person uuid) returns uuid
language sql stable security definer set search_path = '' as $$
  select u.id from auth.users u join public.people p on lower(p.email)=lower(u.email)
    where p.id=p_person and p.status='invited' and p.owner_id<>u.id and u.email_confirmed_at is not null limit 1;
$$;
revoke all on function public.khairyat_invite_recipient(uuid) from public, anon, authenticated;
grant execute on function public.khairyat_invite_recipient(uuid) to service_role;
commit;

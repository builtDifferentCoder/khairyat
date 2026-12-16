begin;

-- Keep the original UUID until the owner rotates the link.
create function public.khairyat_short_code() returns text
language sql volatile set search_path = '' as $$
  select string_agg(substr('23456789ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz',
    1 + get_byte(uuid_send(gen_random_uuid()),0) % 57,1),'') from generate_series(1,8);
$$;
alter table public.invite_links add column short_code text unique not null default public.khairyat_short_code()
  check (short_code ~ '^[2-9A-HJ-NP-Za-km-z]{8}$');

create or replace function public.khairyat_inbox(p_viewer uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.invite_links(user_id)
    select user_id from public.profiles where user_id = p_viewer and deleted_at is null
    on conflict do nothing;
  return (
    select jsonb_build_object('token', l.short_code, 'topic', l.topic, 'requests', (
      select coalesce(jsonb_agg(to_jsonb(r) - 'created' order by created desc, id), '[]'::jsonb) from (
        select 'person' as kind, p.id, split_part(trim(o.display_name),' ',1) as name,
          null::text as country, p.email is null as direct, p.invited_at as created
        from public.people p join public.profiles o on o.user_id=p.owner_id and o.deleted_at is null
        join auth.users u on u.id=p_viewer and u.email_confirmed_at is not null and (lower(u.email)=lower(p.email) or (p.email is null and p.contact_user_id=p_viewer))
        where p.owner_id<>p_viewer and p.status='invited' and p.invited_at > now()-interval '14 days'
        union all
        select 'club', m.public_id, m.letter, m.country_code, false, cp.requested_at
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

create or replace function public.khairyat_answer_watch_request(p_viewer uuid, p_person uuid, p_answer text, p_now timestamptz)
returns boolean language sql security definer set search_path = '' as $$
  with answered as (
    update public.people p set status=p_answer, invite_token_hash=null,
      accepted_at=case when p_answer='accepted' then p_now end,
      contact_user_id=case when p_answer='accepted' or p.email is null then u.id end
    from auth.users u, public.profiles owner
    where p.id=p_person and p.status='invited' and p_answer in ('accepted','declined')
      and p.invited_at>p_now-interval '14 days' and u.id=p_viewer and u.email_confirmed_at is not null
      and (lower(u.email)=lower(p.email) or (p.email is null and p.contact_user_id=p_viewer))
      and p.owner_id<>u.id and owner.user_id=p.owner_id and owner.deleted_at is null
    returning p.id
  )
  select exists(select 1 from answered);
$$;

drop trigger if exists last_device_removed on public.push_subscriptions;
drop function if exists public.khairyat_last_device_removed();
drop function if exists public.khairyat_accept_personal(uuid,uuid,text);

create function public.khairyat_accept_link(p_viewer uuid, p_code text) returns uuid
language plpgsql set search_path = '' as $$
declare sender uuid; first_name text; person uuid;
begin
  select l.user_id into sender from public.invite_links l join public.profiles o on o.user_id=l.user_id
    where l.short_code=p_code and l.user_id<>p_viewer and o.deleted_at is null for update of l;
  if sender is null then return null; end if;
  select split_part(trim(display_name),' ',1) into first_name from public.profiles
    where user_id=p_viewer and deleted_at is null and not setup_pending;
  if first_name is null then return null; end if;
  select id into person from public.people where owner_id=sender and contact_user_id=p_viewer and status='accepted';
  if found then return person; end if;
  update public.people p set status='accepted',contact_user_id=p_viewer,accepted_at=now(),invite_token_hash=null
    where p.id=(select i.id from public.people i join auth.users u on u.id=p_viewer
      where i.owner_id=sender and i.status='invited' and (i.contact_user_id=p_viewer
        or (u.email_confirmed_at is not null and lower(i.email)=lower(u.email))) limit 1)
      and p.status='invited' returning id into person;
  if found then return person; end if;
  insert into public.people(owner_id,name,status,contact_user_id,accepted_at,invited_at)
    values(sender,first_name,'accepted',p_viewer,now(),now()) returning id into person;
  return person;
exception when unique_violation or check_violation then return null;
end;
$$;

-- Keep alert addresses out of owner-readable people and account email fields.
create table public.person_alerts (
  person_id uuid primary key references public.people(id) on delete cascade,
  email text,
  code_hash text,
  expires_at timestamptz
);
alter table public.person_alerts enable row level security;
revoke all on public.person_alerts from public, anon, authenticated;
grant select,insert,update,delete on public.person_alerts to service_role;
insert into public.person_alerts(person_id,email) select id,email from public.people where status='accepted';

create function public.khairyat_alert_preference() returns trigger language plpgsql set search_path = '' as $$
begin
  if new.status='accepted' then
    insert into public.person_alerts(person_id) values (new.id) on conflict do nothing;
  else
    delete from public.person_alerts where person_id=new.id;
  end if;
  return new;
end;
$$;
create trigger alert_preference after insert or update of status on public.people
  for each row execute function public.khairyat_alert_preference();

create function public.khairyat_alert_channels(p_user uuid) returns table(person_id uuid, channel text)
language sql stable set search_path = '' as $$
  select p.id, case when exists(select 1 from public.push_subscriptions s where s.user_id=p.contact_user_id
    and s.failed_count=0) then 'push' when a.email is not null then 'email' else 'off' end
  from public.people p left join public.person_alerts a on a.person_id=p.id
  where p.status='accepted' and p_user in (p.owner_id,p.contact_user_id);
$$;
revoke all on function public.khairyat_accept_link(uuid,text), public.khairyat_alert_channels(uuid),
  public.khairyat_alert_preference(),public.khairyat_short_code() from public,anon,authenticated;
grant execute on function public.khairyat_accept_link(uuid,text), public.khairyat_alert_channels(uuid),
  public.khairyat_short_code() to service_role;
commit;

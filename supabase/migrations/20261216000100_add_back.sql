begin;

-- Return only a state alongside the existing watch card, never the other user's ID or address.
create function public.khairyat_watch_cards(p_viewer uuid, p_now timestamptz)
returns setof jsonb language sql stable security definer set search_path = '' as $$
  select to_jsonb(card) || jsonb_build_object('name',split_part(trim(card.name),' ',1),'reciprocal', (
    select case when back.status='accepted' then 'added' else 'sent' end
    from public.people back join auth.users target on target.id=source.owner_id
    where back.owner_id=p_viewer and back.status in ('accepted','invited')
      and (back.contact_user_id=target.id or
        (target.email_confirmed_at is not null and lower(back.email)=lower(target.email)))
    order by back.status limit 1
  ))
  from public.khairyat_looking_out_for(p_viewer,p_now) card
  join public.people source on source.id=card.person_id
  order by card.request desc, (card.status is not distinct from 'missed' and card.resolved_at is null) desc,
    card.name,card.person_id;
$$;

create function public.khairyat_add_back(p_viewer uuid, p_person uuid)
returns text language plpgsql security definer set search_path = '' as $$
declare
  target uuid;
  first_name text;
  existing text;
begin
  perform 1 from public.profiles where user_id=p_viewer and deleted_at is null and not setup_pending for update;
  if not found then return 'unavailable'; end if;
  select source.owner_id, split_part(trim(owner.display_name),' ',1)
    into target, first_name
    from public.people source join public.profiles owner on owner.user_id=source.owner_id
    join auth.users viewer on viewer.id=p_viewer and viewer.email_confirmed_at is not null
    where source.id=p_person and source.contact_user_id=p_viewer and source.status='accepted'
      and (source.email is null or lower(source.email)=lower(viewer.email))
      and owner.deleted_at is null and owner.user_id<>p_viewer for update of source;
  if target is null then return 'unavailable'; end if;

  select card->>'reciprocal' into existing from public.khairyat_watch_cards(p_viewer,now()) card
    where card->>'person_id'=p_person::text;
  if existing is not null then return existing; end if;
  if (select count(*) from public.people where owner_id=p_viewer and status in ('invited','accepted')) >= 5
    then return 'full'; end if;
  if exists (select from public.people where owner_id=p_viewer and contact_user_id=target
    and status='declined' and invited_at>now()-interval '14 days') then return 'unavailable'; end if;
  insert into public.people(owner_id,name,contact_user_id,status,invited_at)
    values(p_viewer,first_name,target,'invited',now());
  return 'sent';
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
      and (lower(u.email)=lower(p.email) or (p.email is null and p.contact_user_id=p_viewer
        and (p_answer='declined' or exists(select from public.push_subscriptions where user_id=p_viewer and failed_count=0))))
      and p.owner_id<>u.id and owner.user_id=p.owner_id and owner.deleted_at is null
    returning p.id
  )
  select exists(select 1 from answered);
$$;

revoke all on function public.khairyat_watch_cards(uuid,timestamptz), public.khairyat_add_back(uuid,uuid)
  from public,anon,authenticated;
grant execute on function public.khairyat_watch_cards(uuid,timestamptz), public.khairyat_add_back(uuid,uuid)
  to service_role;

create or replace function public.khairyat_inbox(p_viewer uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.invite_links(user_id)
    select user_id from public.profiles where user_id = p_viewer and deleted_at is null
    on conflict do nothing;
  return (
    select jsonb_build_object('token', l.token, 'topic', l.topic, 'requests', (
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

create or replace function public.khairyat_invite_changed() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  recipient uuid;
  target uuid;
begin
  if tg_table_name='people' then
    if new.email is null then recipient := new.contact_user_id; else
      select id into recipient from auth.users where email_confirmed_at is not null and lower(email)=lower(new.email);
    end if;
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

commit;

begin;

-- Change access only. Existing members, rules and country checks stay intact.

create or replace function public.khairyat_club_active(p_user uuid) returns boolean
language sql stable set search_path = '' as $$
  select exists (
    select 1 from public.club_members m join public.profiles p on p.user_id = m.user_id
    where m.user_id = p_user and p.deleted_at is null
      and (m.status = 'active' or (m.status = 'suspended' and m.suspended_until <= now()))
      and public.khairyat_club_person_count(m.user_id) >= 1
  );
$$;

create or replace function public.khairyat_club_join(p_user uuid, p_birth date, p_letter text, p_country text, p_rules boolean)
returns text language plpgsql set search_path = '' as $$
declare today date := (now() at time zone 'UTC')::date;
begin
  if not (select club_enabled from public.app_settings) then return 'paused'; end if;
  perform 1 from public.profiles where user_id = p_user and deleted_at is null for update;
  if not found or public.khairyat_club_person_count(p_user) < 1 then return 'locked'; end if;
  if p_rules is distinct from true or p_birth is null then return 'invalid'; end if;
  if p_birth > today - interval '18 years' then return 'underage'; end if;
  insert into public.club_members (user_id, letter, country_code, is_adult, birth_year, rules_accepted_at)
  values (p_user, p_letter, p_country, true, extract(year from p_birth), now())
  on conflict (user_id) do nothing;
  return 'saved';
end;
$$;

create or replace function public.khairyat_club_admin_overview(p_now timestamptz) returns jsonb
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
    'eligible', (select count(*) from accepted where accepted_number = 1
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

-- Only a verified viewer can bookmark an invitation. No contact is created
-- and the sender cannot see who opened it. Never store the signed URL.
create table public.pending_links (
  id uuid primary key default gen_random_uuid(),
  viewer_id uuid not null references public.profiles(user_id) on delete cascade,
  sender_id uuid not null references public.invite_links(user_id) on delete cascade,
  issued_day integer,
  fingerprint text not null,
  expires_at timestamptz not null,
  unique(viewer_id,sender_id),
  check (viewer_id <> sender_id)
);
alter table public.pending_links enable row level security;
revoke all on public.pending_links from public,anon,authenticated;
grant select,delete on public.pending_links to service_role;
create index pending_links_expiry on public.pending_links(expires_at);

create function public.khairyat_save_link(p_viewer uuid,p_code text,p_day integer,p_hash text,p_expiry timestamptz)
returns boolean language plpgsql security definer set search_path='' as $$
declare sender uuid;
begin
  select user_id into sender from public.invite_links where short_code=p_code for share;
  if sender is null or sender=p_viewer or p_expiry<=now() or exists(
    select 1 from public.people where owner_id=sender and contact_user_id=p_viewer and status='accepted'
  ) then return false; end if;
  insert into public.pending_links(viewer_id,sender_id,issued_day,fingerprint,expires_at)
    values(p_viewer,sender,p_day,p_hash,p_expiry)
    on conflict(viewer_id,sender_id) do update set issued_day=p_day,fingerprint=p_hash,expires_at=p_expiry
      where pending_links.expires_at < p_expiry;
  return true;
end;
$$;
revoke all on function public.khairyat_save_link(uuid,text,integer,text,timestamptz) from public,anon,authenticated;
grant execute on function public.khairyat_save_link(uuid,text,integer,text,timestamptz) to service_role;

create function public.khairyat_clear_links() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_table_name='people' then
    delete from public.pending_links where viewer_id=new.contact_user_id and sender_id=new.owner_id;
  else
    delete from public.pending_links where sender_id=new.user_id;
  end if;
  return null;
end;
$$;
revoke all on function public.khairyat_clear_links() from public,anon,authenticated;
create trigger clear_accepted_link after insert or update on public.people
  for each row when (new.status='accepted') execute function public.khairyat_clear_links();
create trigger clear_rotated_links after update of short_code on public.invite_links
  for each row when (old.short_code<>new.short_code) execute function public.khairyat_clear_links();

create or replace function public.khairyat_clean_inbox() returns void
language sql security definer set search_path='' as $$
  delete from public.pending_links where expires_at<=now();
  delete from public.notifications where created_at < now() - interval '90 days';
$$;

create or replace function public.khairyat_inbox(p_viewer uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
begin
  insert into public.invite_links(user_id)
    select user_id from public.profiles where user_id = p_viewer and deleted_at is null
    on conflict do nothing;
  return (
    select jsonb_build_object('token', l.short_code, 'topic', l.topic, 'links', (
      select coalesce(jsonb_agg(jsonb_build_object(
        'id',s.id,'owner',s.sender_id,'code',i.short_code,'day',s.issued_day,'hash',s.fingerprint,
        'name',split_part(trim(o.display_name),' ',1)) order by s.expires_at desc), '[]'::jsonb)
      from public.pending_links s join public.invite_links i on i.user_id=s.sender_id
      join public.profiles o on o.user_id=s.sender_id and o.deleted_at is null
      where s.viewer_id=p_viewer and s.expires_at>now() and not exists(
        select 1 from public.people p join auth.users u on u.id=p_viewer
        where p.owner_id=s.sender_id and (p.contact_user_id=p_viewer or lower(p.email)=lower(u.email))
          and (p.status='accepted' or (p.status='invited' and p.invited_at>now()-interval '14 days'))
      )
    ), 'requests', (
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

-- Queue the existing acceptance notification exactly once, including for
-- email and direct invites. Retries refer to that same Inbox item.
alter table public.notification_jobs drop constraint notification_jobs_kind_check;
alter table public.notification_jobs add constraint notification_jobs_kind_check check (kind in
  ('invite','ask','reminder','missed','reached','checked-in','club-request','club-accepted','club-entered','tier','invite-accepted'));
alter table public.push_deliveries drop constraint push_deliveries_kind_check;
alter table public.push_deliveries add constraint push_deliveries_kind_check check
  (kind in ('ask','remind','alert','checked_in','test','invite_received','ghost_room_request','streak_tier','club','invite_accepted'));

create function public.khairyat_queue_acceptance() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  insert into public.notification_jobs(delivery_key,kind,owner_id,person_id)
    values ('accept:'||new.id,'invite-accepted',new.user_id,(new.data->>'person')::uuid)
    on conflict(delivery_key) do nothing;
  return null;
end;
$$;
revoke all on function public.khairyat_queue_acceptance() from public,anon,authenticated;
create trigger queue_acceptance after insert on public.notifications
  for each row when (new.kind='invite_accepted' and new.data ? 'person')
  execute function public.khairyat_queue_acceptance();

commit;

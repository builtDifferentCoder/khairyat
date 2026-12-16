begin;

-- Requires the direct invitation inbox and push acceptance checks.
do $$
begin
  if to_regprocedure('public.khairyat_add_back(uuid,uuid)') is null then
    raise exception 'Apply 20261216000100_add_back.sql first';
  end if;
end;
$$;

create or replace function public.khairyat_ghost_invite_buddy(p_user uuid, p_public uuid) returns text
language plpgsql set search_path = '' as $$
declare
  pair public.club_pairs;
  peer uuid;
  address text;
  first_name text;
begin
  pair := public.khairyat_ghost_pair(p_user, p_public);
  if pair.id is null then return 'unavailable'; end if;
  select * into pair from public.club_pairs where id = pair.id for update;
  if not found or pair.state <> 'kept' or not (select club_enabled from public.app_settings)
    or public.khairyat_club_blocked(pair.member_a, pair.member_b)
    or not public.khairyat_club_active(pair.member_a) or not public.khairyat_club_active(pair.member_b) then return 'unavailable'; end if;
  peer := case when p_user = pair.member_a then pair.member_b else pair.member_a end;
  select lower(trim(u.email)), substring(trim(p.display_name) from '^[^[:space:]]+') into address, first_name
  from auth.users u join public.profiles p on p.user_id = u.id where u.id = peer and u.email_confirmed_at is not null;
  if first_name is null then return 'unavailable'; end if;

  -- Serialize with Add back and the five-person limit. No address is shared with the buddy.
  perform 1 from public.profiles where user_id = p_user and deleted_at is null for update;
  if not found then return 'unavailable'; end if;
  if exists (select from public.people where owner_id = p_user and status in ('accepted', 'invited')
    and (contact_user_id = peer or lower(email) = address)) then return 'saved'; end if;
  if exists (select from public.people where owner_id = p_user and status = 'declined'
    and (contact_user_id = peer or lower(email) = address) and invited_at > now() - interval '14 days')
    then return 'unavailable'; end if;
  insert into public.people (owner_id, name, contact_user_id, status, invited_at)
    values (p_user, first_name, peer, 'invited', now());
  return 'saved';
exception when check_violation or unique_violation then
  return 'limit';
end;
$$;

revoke all on function public.khairyat_ghost_invite_buddy(uuid,uuid) from public,anon,authenticated;
grant execute on function public.khairyat_ghost_invite_buddy(uuid,uuid) to service_role;
commit;

begin;

-- Keep a source for future cleanup without exposing account identifiers.
create or replace function public.khairyat_resolve_inbox() returns trigger
language plpgsql security definer set search_path='' as $$
declare
  source_id uuid;
  person_name text;
begin
  if tg_op='DELETE' then source_id:=old.id; else source_id:=new.id; end if;
  if tg_op<>'DELETE' then
    if tg_table_name='checkins' then
      if new.status='pending' then return new; end if;
      if new.status='missed' and new.resolved_at is null then
        update public.notifications set resolved_at=now(),read_at=coalesce(read_at,now())
          where data->>'source'=source_id::text and resolved_at is null and kind in ('ask','remind');
        return new;
      end if;
    elsif tg_table_name='people' then
      if new.status='invited' and new.invited_at is not distinct from old.invited_at then return new; end if;
      if new.status='accepted' and (tg_op='INSERT' or old.status='invited') then
        select split_part(trim(display_name),' ',1) into person_name from public.profiles where user_id=new.contact_user_id;
        insert into public.notifications(user_id,kind,title,body,url,data)
          values(new.owner_id,'invite_accepted','Khairyat',coalesce(nullif(person_name,''),split_part(trim(new.name),' ',1),'Someone')||' accepted your invite','/people',jsonb_build_object('person',new.id));
      end if;
    elsif tg_table_name='club_pairs' then
      if new.state='requested' and new.requested_at is not distinct from old.requested_at then return new; end if;
    end if;
  end if;
  update public.notifications set resolved_at=now(),read_at=coalesce(read_at,now())
    where data->>'source'=source_id::text and resolved_at is null;
  return null;
end;
$$;

-- Remove indirect references before cascades lose the relationship IDs.
-- Applies to self-service and administrator hard deletion alike.
create function public.khairyat_erase_account() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  verified text := case when old.email_confirmed_at is not null
    and lower(old.email) not like '%@users.khairyat.invalid' then lower(old.email) end;
begin
  delete from public.notifications where data->>'person' in (
    select id::text from public.people where owner_id = old.id or contact_user_id = old.id
  ) or data->>'source' in (
    select id::text from public.checkins where user_id = old.id
    union all select id::text from public.people where owner_id = old.id or contact_user_id = old.id
    union all select id::text from public.club_pairs where old.id in (member_a,member_b)
  );
  delete from public.people where contact_user_id = old.id
    or (contact_user_id is null and lower(email) = verified);
  if verified is not null then
    update public.person_alerts set email = null, code_hash = null, expires_at = null where lower(email) = verified;
    if to_regclass('public.waitlist') is not null then
      delete from public.waitlist where email = verified;
    end if;
  end if;

  delete from public.ghost_room_stats where pair_id in (
    select id from public.club_pairs where old.id in (member_a,member_b)
  );
  -- Keep a non-identifying record of admin operations.
  update public.admin_audit_log set target = 'deleted', note = null
    where target = verified or split_part(target, ':', -1) = old.id::text or split_part(target, ':', -1) in (
      select id::text from public.club_reports where old.id in (reporter_member_id,reported_member_id)
    );
  update public.admin_audit_log set actor_email = 'deleted', note = null where actor_id = old.id;
  delete from public.club_reports where old.id in (reporter_member_id,reported_member_id);
  return old;
end;
$$;
revoke all on function public.khairyat_erase_account() from public,anon,authenticated,service_role;
create trigger khairyat_erase_account before delete on auth.users
  for each row execute function public.khairyat_erase_account();
commit;

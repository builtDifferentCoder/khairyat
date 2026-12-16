begin;

create table public.notifications (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('ask','remind','missed_alert','checked_in','invite_received',
    'invite_accepted','ghost_room_request','streak_tier','club','test')),
  title text not null,
  body text not null,
  url text not null check (url like '/%' and url not like '//%'),
  data jsonb not null default '{}',
  created_at timestamptz not null default now(),
  read_at timestamptz,
  resolved_at timestamptz
);
create index inbox_recent on public.notifications(user_id,created_at desc,id desc);
create index inbox_retention on public.notifications(created_at);
create index inbox_action on public.notifications((data->>'source')) where resolved_at is null;
alter table public.notifications enable row level security;
revoke all on public.notifications from public,anon,authenticated;
grant select,update(read_at) on public.notifications to authenticated;
grant select,insert,update,delete on public.notifications to service_role;
create policy inbox_read on public.notifications for select to authenticated using (user_id=(select auth.uid()));
create policy inbox_mark on public.notifications for update to authenticated
  using (user_id=(select auth.uid())) with check (user_id=(select auth.uid()));

alter table public.push_deliveries drop constraint push_deliveries_kind_check;
alter table public.push_deliveries add constraint push_deliveries_kind_check check
  (kind in ('ask','remind','alert','checked_in','test','invite_received','ghost_room_request','streak_tier','club'));

-- Reuse the per-account random topic. No notification content leaves RLS.
create function public.khairyat_notify_inbox() returns trigger
language plpgsql security definer set search_path='' as $$
declare target uuid;
begin
  select topic into target from public.invite_links where user_id=new.user_id;
  if target is not null and to_regprocedure('realtime.send(jsonb,text,text,boolean)') is not null then
    perform realtime.send('{}'::jsonb,'changed','inbox:'||target,false);
  end if;
  return new;
exception when others then return new;
end;
$$;
create trigger inbox_live after insert or update on public.notifications
  for each row execute function public.khairyat_notify_inbox();

-- A single check-in can have multiple watchers and multiple reminder attempts.
create function public.khairyat_resolve_inbox() returns trigger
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
        insert into public.notifications(user_id,kind,title,body,url)
          values(new.owner_id,'invite_accepted','Khairyat',coalesce(nullif(person_name,''),split_part(trim(new.name),' ',1),'Someone')||' accepted your invite','/people');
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
create trigger inbox_checkin after update of status,resolved_at or delete on public.checkins
  for each row execute function public.khairyat_resolve_inbox();
create trigger inbox_person after insert or update of status,invited_at or delete on public.people
  for each row execute function public.khairyat_resolve_inbox();
create trigger inbox_room after update of state,requested_at or delete on public.club_pairs
  for each row execute function public.khairyat_resolve_inbox();

-- Run from the existing scheduled notification tick.
create function public.khairyat_clean_inbox() returns void
language sql security definer set search_path='' as $$
  delete from public.notifications where created_at < now() - interval '90 days';
$$;
revoke all on function public.khairyat_notify_inbox(), public.khairyat_resolve_inbox(), public.khairyat_clean_inbox()
  from public,anon,authenticated;
grant execute on function public.khairyat_clean_inbox() to service_role;
commit;

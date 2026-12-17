begin;

alter table public.notification_jobs drop constraint notification_jobs_kind_check;
alter table public.notification_jobs add constraint notification_jobs_kind_check check (kind in
  ('invite','ask','reminder','missed','reached','checked-in','club-request','club-accepted','club-entered','tier','invite-accepted','club-unlock'));

-- Check again at delivery time. Members (including suspended members)
-- must never get a prompt to sign up another time.
create function public.khairyat_club_can_join(p_user uuid) returns boolean
language sql stable set search_path='' as $$
  select exists(select 1 from public.app_settings where club_enabled)
    and exists(select 1 from public.profiles where user_id=p_user and deleted_at is null)
    and not exists(select 1 from public.club_members where user_id=p_user)
    and public.khairyat_club_person_count(p_user) >= 1;
$$;
revoke all on function public.khairyat_club_can_join(uuid) from public,anon,authenticated;
grant execute on function public.khairyat_club_can_join(uuid) to service_role;

-- No backfill. Only a transition to one accepted person queues a push.
-- A unique job per account survives concurrent accepts and re-qualification.
create function public.khairyat_queue_club_unlock() returns trigger
language plpgsql security definer set search_path='' as $$
begin
  if tg_op='UPDATE' and old.status='accepted' then return null; end if;
  if public.khairyat_club_can_join(new.owner_id)
    and public.khairyat_club_person_count(new.owner_id)=1 then
    insert into public.notification_jobs(delivery_key,kind,owner_id)
      values ('club-unlock:'||new.owner_id,'club-unlock',new.owner_id)
      on conflict(delivery_key) do nothing;
  end if;
  return null;
end;
$$;
revoke all on function public.khairyat_queue_club_unlock() from public,anon,authenticated;
create trigger queue_club_unlock after insert or update of status on public.people
  for each row when (new.status='accepted') execute function public.khairyat_queue_club_unlock();

commit;

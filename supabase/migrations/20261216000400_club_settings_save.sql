-- Keep the existing service-role grants and target only the settings row.
create or replace function public.khairyat_club_settings(p_actor uuid, p_email text, p_club boolean, p_rooms boolean,
  p_requests smallint, p_room_limit smallint, p_days smallint, p_terms text[], p_badges smallint)
returns void language plpgsql set search_path = '' as $$
begin
  update public.app_settings set club_enabled = p_club, ghost_room_enabled = p_rooms,
    requests_per_day = p_requests, rooms_per_day = p_room_limit, rerequest_after_days = p_days,
    blocked_terms = p_terms, leaderboard_top_n_badge = p_badges
    where singleton is true;
  if not found then
    raise exception 'Club settings row is missing';
  end if;
  insert into public.admin_audit_log(actor_id, actor_email, action, target, result)
  values (p_actor, p_email, 'club-settings', 'app_settings', 'succeeded');
end;
$$;

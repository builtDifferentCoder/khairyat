-- ONE-TIME DESTRUCTIVE RESET for Khairyat through PR #56. Owner only.
-- Confirm the project and backup first. Pause writes and run the whole file
-- in Supabase SQL Editor. Never put this file in the migration sequence.
begin;
set local lock_timeout = '5s';

-- Block new accounts until commit. Fail instead of clearing any unlisted
-- dependent tables. Keep app_settings, schema, migrations and Vault intact.
lock table auth.users in share row exclusive mode;
do $reset$
declare
  targets constant text := '
    public.notification_jobs, public.alerts, public.checkins, public.people,
    public.push_subscriptions, public.profiles, public.admins, public.admin_audit_log,
    public.heartbeats, public.waitlist,
    public.club_members, public.club_country_checks, public.club_pairs,
    public.club_requests, public.blocks, public.ghost_rooms, public.ghost_room_choices,
    public.ghost_room_stats, public.ghost_room_limits, public.buddy_messages,
    public.club_reports, public.club_sanctions, public.leaderboard_weeks,
    public.leaderboard_entries';
begin
  -- Club Admin may still be pending.
  execute 'truncate table ' || targets ||
    case when to_regclass('public.club_filter_counts') is null then ''
         else ', public.club_filter_counts' end || ' restrict';
end;
$reset$;

-- Let Auth's foreign keys remove dependent records. Roll back everything
-- if this project's Auth schema leaves any identities or sessions behind.
delete from auth.users;
do $verify$
begin
  if exists (select from auth.users)
     or exists (select from auth.identities)
     or exists (select from auth.sessions) then
    raise exception 'Auth records remain. Reset aborted.';
  end if;
end;
$verify$;

commit;

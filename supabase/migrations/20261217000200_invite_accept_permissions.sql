begin;

-- Matching a pending invitation requires the recipient's verified auth email.
-- Keep that lookup inside the function. Do not grant access to auth.users.
alter function public.khairyat_accept_link(uuid, text) set search_path = '';
revoke all on function public.khairyat_accept_link(uuid, text) from public, anon, authenticated;
grant execute on function public.khairyat_accept_link(uuid, text) to service_role;
alter function public.khairyat_accept_link(uuid, text) security definer;

commit;

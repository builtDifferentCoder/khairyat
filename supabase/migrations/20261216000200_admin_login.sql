begin;

-- Reserve a slot before comparing a password, including simultaneous requests.
create table public.admin_login_limits (
  source_hash text primary key,
  attempts integer not null,
  expires_at timestamptz not null
);
alter table public.admin_login_limits enable row level security;
revoke all on public.admin_login_limits from public, anon, authenticated;

create function public.admin_login_slot(p_source text, p_clear boolean default false)
returns boolean language plpgsql security definer set search_path = '' as $$
declare
  allowed boolean;
begin
  if p_clear then
    delete from public.admin_login_limits where source_hash=p_source;
    return true;
  end if;
  delete from public.admin_login_limits where expires_at <= now();
  insert into public.admin_login_limits as limits values (p_source,1,now()+interval '15 minutes')
  on conflict (source_hash) do update
    set attempts=limits.attempts+1, expires_at=now()+interval '15 minutes'
    where limits.attempts < 5
  returning true into allowed;
  return coalesce(allowed,false);
end;
$$;
revoke all on function public.admin_login_slot(text,boolean) from public,anon,authenticated;
grant execute on function public.admin_login_slot(text,boolean) to service_role;
commit;

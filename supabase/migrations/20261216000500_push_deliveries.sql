begin;
create table public.push_deliveries (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null references auth.users(id) on delete cascade,
  kind text not null check (kind in ('ask','remind','alert','checked_in','test')),
  sent_at timestamptz not null default now(),
  result text not null check (result in ('sending','accepted','failed','skipped')),
  error text,
  display_result text check (display_result in ('shown','fallback','failed')),
  display_at timestamptz,
  device_key text
);
create index push_user_time on public.push_deliveries(user_id, sent_at desc);
create index push_accepted on public.push_deliveries(device_key) where result = 'accepted';
alter table public.push_deliveries enable row level security;
revoke all on public.push_deliveries from public, anon, authenticated;
grant select, insert, update on public.push_deliveries to service_role;
commit;

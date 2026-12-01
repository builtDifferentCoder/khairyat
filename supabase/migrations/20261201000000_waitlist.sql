-- Waitlist sign-ups from the landing page (docs/SPEC.md, Data model).
-- Run once in the Supabase SQL editor: paste this file and press Run.

create table if not exists public.waitlist (
  id uuid primary key default gen_random_uuid(),
  name text not null check (char_length(name) between 1 and 100),
  email text not null check (email = lower(email) and char_length(email) <= 254),
  whatsapp_number text not null check (whatsapp_number ~ '^\+[1-9][0-9]{6,14}$'),
  payer_country text not null,
  parent_city text not null check (char_length(parent_city) between 1 and 100),
  created_at timestamptz not null default now(),
  constraint waitlist_email_key unique (email)
);

comment on table public.waitlist is 'Pre-launch waitlist. Written only by the server (service role). No public read or write.';

-- Row-level security on, with no policies: the anon and authenticated roles can
-- neither read nor write. Only the server, using the service role key, can insert.
alter table public.waitlist enable row level security;
revoke all on table public.waitlist from anon, authenticated;

-- Export and review the existing rows before applying this migration.
-- Follow docs/foundation-migration.md. Run in one transaction.
begin;

lock table public.accounts, public.parents, public.contacts, public.checkins,
  public.alerts, public.message_log, public.whatsapp_manual_queue,
  public.whatsapp_jobs, public.whatsapp_heartbeats in access exclusive mode;

do $$
declare
  legacy_table regclass;
  populated boolean;
begin
  foreach legacy_table in array array[
    'public.accounts'::regclass, 'public.parents'::regclass, 'public.contacts'::regclass,
    'public.checkins'::regclass, 'public.alerts'::regclass, 'public.message_log'::regclass,
    'public.whatsapp_manual_queue'::regclass, 'public.whatsapp_jobs'::regclass,
    'public.whatsapp_heartbeats'::regclass
  ] loop
    execute format('select exists (select 1 from %s)', legacy_table) into populated;
    if populated and current_setting('khairyat.legacy_export_approved', true) is distinct from 'yes' then
      raise exception '% contains rows. Export and review the legacy data before proceeding (docs/foundation-migration.md).', legacy_table;
    end if;
  end loop;
end;
$$;

select cron.unschedule(jobid) from cron.job where jobname = 'khairyat-whatsapp-tick';

drop function if exists public.admin_overview(timestamptz);
drop function if exists public.wa_manual_no_reply(uuid, timestamptz);
drop function if exists public.wa_manual_mark(uuid, timestamptz);
drop function if exists public.wa_manual_list(timestamptz);
drop function if exists public.wa_manual_enqueue(uuid, uuid, timestamptz, text, text, text, text);
drop function if exists public.wa_manual_valid(uuid, timestamptz);
drop function if exists public.wa_plan_manual(uuid, text, text, uuid[], timestamptz);
drop function if exists public.wa_delivery_status(text, text, jsonb, numeric, boolean, timestamptz);
drop function if exists public.wa_ack(uuid, timestamptz);
drop function if exists public.wa_reply(text, uuid, text, text, timestamptz, timestamptz, jsonb);
drop function if exists public.wa_finish(uuid, uuid, timestamptz, jsonb);
drop function if exists public.wa_running(uuid, uuid, timestamptz);
drop function if exists public.wa_claim(timestamptz, uuid);
drop function if exists public.wa_plan(uuid, text, text, uuid[], timestamptz);
drop function if exists public.wa_create_checkin(uuid, timestamptz, date);

drop table public.whatsapp_manual_queue, public.whatsapp_jobs, public.whatsapp_heartbeats,
  public.alerts, public.checkins, public.contacts, public.parents, public.accounts, public.message_log;

drop function if exists public.enforce_parent_limit(), public.enforce_contact_limit(),
  public.contacts_keep_parent(), public.parents_keep_account(), public.owns_checkin(uuid),
  public.owns_parent(uuid), public.my_account_id(), public.plan_limits(text);

commit;

# Prepare Supabase for the new Khairyat

Test both migrations against a disposable project first. Apply them during maintenance, after disabling legacy writes. Neither migration changes Supabase sign-in accounts or the waitlist table.

1. In Supabase, open the project and select **Database → Backups**. Take or confirm a restorable backup. Use **Connect → Session pooler** with a local PostgreSQL client to export the legacy tables to a secure location. Include `accounts`, `parents`, `contacts`, `checkins`, `alerts`, `message_log`, `whatsapp_jobs`, `whatsapp_manual_queue`, and `whatsapp_heartbeats` from the public schema. Use `pg_dump --format=custom --file=khairyat-legacy.dump` with a `--table=public.<name>` flag per table. List the archive with `pg_restore --list` and verify the data entries. Keep the archive outside the Git checkout.
2. In **Table Editor**, review the exported tables for real users with the project owner. Stop for explicit owner approval if any records represent real users or the distinction is unclear. Treat the export as private.
3. In **SQL Editor → New query**, paste `20261212000000_retire_legacy_product.sql`. For a populated database, only after export and review, insert `set local khairyat.legacy_export_approved = 'yes';` after `begin;`. Run the query. The empty database path needs no setting.
4. In a fresh query, run `20261212000100_still_alive.sql`. If you apply manually instead of using the Supabase CLI, record the applied migrations before the next CLI push.
5. In Supabase **Vault**, check that `khairyat_tick_url` targets `https://khairyat.com/api/cron/tick` and `khairyat_cron_secret` matches the Vercel `CRON_SECRET`. Reuse the existing entries. Check that `/api/health` returns 200 after the first tick.

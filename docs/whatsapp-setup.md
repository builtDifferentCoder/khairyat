# WhatsApp engine setup

The engine uses the existing account-scoped check-ins and alerts for dashboard history. It records API attempts and Meta delivery events in `message_log`. Mock delivery uses only synthetic phone numbers and an isolated in-memory outbox. With no Meta configuration, the dashboard shows its existing paused notice.

## Run a local morning

1. Run `npm run dev` with `WHATSAPP_MODE=mock` or leave the mode unset. Open `/dev/whatsapp` and select **Start morning**.
2. At 09:00 Karachi time, reply **I'm fine** or **Need help**, or jump 120 minutes to see the reminder. Jump another 120 minutes to alert both contacts. Jump 60 more minutes for the backup follow-up.
3. To stop the backup, open any alert’s **Checked, all good** link and confirm on the page before you jump to 14:00. The confirmation submits a POST, so chat and email link previews cannot acknowledge on someone’s behalf.
4. Run `npm test -- whatsapp` for engine tests and `npm run test:e2e:whatsapp` for the browser stories and acknowledgement accessibility snapshots. The browser suite starts a development server because the simulator returns 404 in production builds and on Vercel.

## Needs you

### Vercel environment variables

Open the Khairyat project in Vercel → Settings → Environment Variables. Add each name and value for **Production** and redeploy when you save changes. You can add the Meta app secret and verify token before enabling sends, so Meta can verify the webhook first. [Vercel environment variables](https://vercel.com/docs/environment-variables/managing-environment-variables)

| Variable | Where to get the value |
| --- | --- |
| `WHATSAPP_MODE` | Use `manual` for the pilot and `meta` after the sender, templates, and webhook are ready. Leave it unset to pause sends. Use `mock` for local development. [Manual pilot setup](admin-ops-setup.md) |
| `WHATSAPP_GRAPH_VERSION` | In the Meta app’s WhatsApp API Setup or Quickstart, copy the version segment from the sample messages endpoint. Use the complete segment, for example `v27.0`, if supported for your app. [Meta Cloud API overview](https://developers.facebook.com/documentation/business-messaging/whatsapp/overview) |
| `WHATSAPP_TOKEN` | In Meta Business Settings → Users → System Users, create or select a system user, assign the Khairyat app and production WhatsApp Business Account as assets, then choose **Generate token** for the app with `whatsapp_business_messaging`. Copy that system-user token into Vercel. [Meta access token guide](https://developers.facebook.com/documentation/business-messaging/whatsapp/access-tokens) |
| `WHATSAPP_PHONE_NUMBER_ID` | Select the Khairyat production sender in the Meta app’s WhatsApp API Setup and copy the numeric **Phone number ID**. [Meta’s phone number ID instructions](https://www.postman.com/meta/whatsapp-business-platform/documentation/wlk6lh4/whatsapp-cloud-api?entity=folder-08213e00-c6d0-4db4-82d0-38e1ae5dbbe8) |
| `WHATSAPP_APP_SECRET` | In Meta App Dashboard → App settings → Basic, reveal and copy **App Secret**. [Meta app settings guide](https://developers.facebook.com/docs/graph-api/guides/secure-requests/) |
| `WHATSAPP_VERIFY_TOKEN` | Generate one random value using the command below. Paste the same value into Vercel and Meta’s webhook **Verify token** field. |
| `CRON_SECRET` | Generate a separate random value. Paste the same value into Vercel and Supabase Vault under `khairyat_cron_secret`. The tick endpoint reads `X-Cron-Secret`. |
| `ACK_SIGNING_SECRET` | Generate a third random value and store it in Vercel. Rotating it invalidates outstanding links. |
| `RESEND_API_KEY` | After verifying `khairyat.com`, open Resend → API Keys → **Create API Key**. Select **Sending access**, restrict it to `khairyat.com`, and copy the key when shown. Email fallback is skipped if this value is missing. [Resend API key guide](https://resend.com/docs/dashboard/api-keys/introduction) |
| `NEXT_PUBLIC_SITE_URL` | Set `https://khairyat.com` so email acknowledgement links point to your public site. |

Run this locally once for each of `WHATSAPP_VERIFY_TOKEN`, `CRON_SECRET`, and `ACK_SIGNING_SECRET` to generate three independent values. Paste them directly into the dashboards that need them.

```sh
node -e "console.log(require('node:crypto').randomBytes(32).toString('hex'))"
```

Keep the existing Supabase settings from feature 06. If you need them again, use the production Supabase project’s **Connect** panel for the project URL (`NEXT_PUBLIC_SUPABASE_URL`). In Settings → API Keys, copy `anon` and `service_role` from the legacy keys tab for `NEXT_PUBLIC_SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`. The app also accepts `SUPABASE_SERVICE_KEY` as the server-only key name. [Supabase API keys](https://supabase.com/docs/guides/getting-started/api-keys)

### Supabase Vault and cron

1. In the production database, apply the core migration from feature 06 if needed, then apply `20261203000000_whatsapp_engine.sql` and `20261203000100_whatsapp_cron.sql`. The second migration enables `pg_cron` and `pg_net` and installs the job. It makes no request until both Vault values exist.
2. In Supabase Dashboard → Vault, create `khairyat_tick_url` with `https://khairyat.com/api/cron/tick` and `khairyat_cron_secret` with the value of Vercel's `CRON_SECRET`. Update these entries in Vault when either value changes. Keep Supabase database roles and pg_net queue access restricted to trusted operators, since queued request headers contain the decrypted secret while the request is pending. [Supabase scheduling guide](https://supabase.com/docs/guides/functions/schedule-functions) · [pg_net queue access](https://supabase.com/kb/troubleshooting/database-roles-can-read-request-headers-queued-by-pg_net-ad6357)
3. Confirm the job and check the last heartbeat. Before Meta is ready, `disabled` confirms that the scheduler can reach the app. After activation, monitor for `ok` and set a five-minute missing-heartbeat alert in your monitoring tool.

```sql
select jobname, schedule, active from cron.job where jobname = 'khairyat-whatsapp-tick';
select tick_at, state from public.whatsapp_heartbeats order by tick_at desc limit 10;
```

### Resend verification for khairyat.com

1. In Resend → Domains → Add Domain, enter `khairyat.com`.
2. At the DNS provider, add the exact records Resend shows for DKIM and the sending return-path SPF and MX. Preserve the current inbound-mail records for the root domain. Return to Resend and click **Verify DNS Records**.
3. When the domain is Verified, create a sending key scoped to `khairyat.com` and set `RESEND_API_KEY` in Vercel. The app uses `Khairyat <alerts@khairyat.com>`. Leave click tracking off for alert links. [Resend verified domains](https://resend.com/docs/dashboard/domains/introduction)

### Meta webhook and templates after verification clears

1. Register the production sender and authorize its WhatsApp Business Account for the app’s system-user token. Submit all entries in [WhatsApp templates](whatsapp-templates.md) through WhatsApp Manager and wait for approval.
2. In Meta App Dashboard → WhatsApp → Configuration, set the callback to `https://khairyat.com/api/whatsapp/webhook` and verify token to the value of `WHATSAPP_VERIFY_TOKEN`. Subscribe to the `messages` field for the production WhatsApp Business Account. [Meta webhook setup](https://developers.facebook.com/documentation/business-messaging/whatsapp/webhooks/create-webhook-endpoint)
3. Set `WHATSAPP_MODE=meta` and redeploy once the credentials and templates are ready. Send to a test parent and contact first. Verify the quick replies, acknowledgement link, and delivery statuses. Parent replies must be attributable to the registered phone number.

## Delivery and recovery

- A missed check-in alerts all contacts. If nobody acknowledges by +5 hours, the last contact in the parent's list gets the backup follow-up. A help reply alerts all contacts right away. Email is the fallback for contacts with an email address.
- If the engine first runs after the alert threshold and never started that day's check-in, it skips the alert and resumes at the next scheduled check-in.
- Each send gets an initial attempt plus up to three retries, spaced 1, 2, and 4 minutes apart. Due jobs are leased with row locks. An acknowledgement cancels pending escalation work. A provider request already in flight can still arrive. Meta does not provide a send idempotency key, so an ambiguous provider timeout or process interruption after acceptance can still duplicate a delivery.
- Incoming and nonbillable events record zero USD. A billable event has a null USD amount unless the provider includes a USD amount. The raw `pricing` payload is retained for reconciliation with Meta billing. [Meta pricing](https://developers.facebook.com/documentation/business-messaging/whatsapp/pricing)

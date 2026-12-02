# Admin, manual pilot, and monitoring

## Needs you

### Vercel and Supabase

1. Apply `20261205000000_admin_ops.sql` to the same Supabase database as the WhatsApp engine. Keep the [minute-by-minute scheduler, signing secret, and Resend key](whatsapp-setup.md#vercel-environment-variables) from feature 07 configured.
2. In the Khairyat project’s **Settings → Environment Variables**, add `ADMIN_EMAILS` with the verified sign-in emails that should have access. Use commas between addresses. This grants access to accounts, phone numbers, manual message content, and waitlist export. [Vercel environment variables](https://vercel.com/docs/environment-variables/managing-environment-variables)
3. Set `WHATSAPP_MODE=manual` for **Production**, then redeploy. Meta credentials are optional for manual mode. `ACK_SIGNING_SECRET` is required to enable it. [How to generate the signing secret](whatsapp-setup.md#vercel-environment-variables)
4. Sign in, then open `/admin/today`. **Copy text** copies the filled message and **Open WhatsApp** opens the recipient’s conversation with that text. Send it in WhatsApp before pressing **Mark sent**. Record the parent’s reply on the same page. **No reply** records your observation and keeps the normal schedule running. An unsent daily check-in does not trigger family alerts.

Manual WhatsApp messages use the approved-template wording with plain-text reply choices or an acknowledgement link. Alerts also go to contacts with email addresses via Resend when configured. A reply or acknowledgement removes scheduled messages that are no longer needed. Confirm the manual queue is clear before switching to `meta`. The engine won’t automatically resend messages that were already queued for an operator.

### Sentry

1. Create a Sentry account and create a project using its **Next.js** platform. In the project’s settings, open **Client Keys (DSN)** and copy the DSN. [Sentry Next.js setup](https://docs.sentry.io/platforms/javascript/guides/nextjs/manual-setup/)
2. Add `SENTRY_DSN` to your Vercel project’s **Production** environment and redeploy. The same value configures browser and server reporting. Without it, reporting stays off.
3. The app sends a generic error label, generic stack coordinates, and event timing. It discards request URLs, form fields, account details, message content, error messages, and breadcrumbs. Source maps, tracing, replay, and logs are disabled.

### Free uptime checks

1. Create an UptimeRobot account using the email where you want to receive alerts. Add an **HTTP(s)** monitor for `https://khairyat.com/api/health` and select the five-minute free interval. Set your email in the monitor’s notification settings.
2. Install the UptimeRobot app on your phone, sign in to the same account, and allow notifications. Enable push for your device in the monitor’s notification settings. This gives you phone alerts on the free plan. [Free UptimeRobot monitoring](https://help.uptimerobot.com/en/articles/11604710-who-should-use-uptimerobot-s-free-plan) · [Phone push alerts](https://help.uptimerobot.com/en/articles/17662644-uptimerobot-mobile-app-push-notifications)
3. Confirm the health URL returns `200` after the next scheduler tick. A database outage, missing heartbeat, or heartbeat five minutes old or older returns `503`. Email and phone alerts are configured in UptimeRobot.

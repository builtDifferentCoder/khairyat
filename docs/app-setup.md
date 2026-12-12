# Turn on the Khairyat app

1. In Supabase, finish the [foundation export and migrations](foundation-migration.md) first. Then open **SQL Editor → New query** and apply `20261212000200_app_checkin_operations.sql`. Record it in the migration history if you applied it manually. Test with a disposable project before changing the live database.
2. In Supabase, open **Authentication → URL Configuration**. Make sure the site URL is `https://khairyat.com` and the allowed redirect list includes `https://khairyat.com/auth/callback`. Keep the existing Google sign-in and magic-link settings.
3. Run `npm run vapid:generate` locally. In Vercel, open **Khairyat → Settings → Environment Variables**. Add the three values it prints under `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, and `VAPID_SUBJECT`. Add a separate high-entropy `ALERT_SIGNING_SECRET` and set `NEXT_PUBLIC_DONATE_URL` only if you want to show the donation card. Store the private key and signing secret in Vercel.
4. Redeploy the environment you configured. On iPhone, open Khairyat in Safari, tap **Share → Add to Home Screen**, and open it from the new icon. Use **Turn on notifications** during setup. On Android and desktop, use the same button directly from the app.
5. The alerts PR connects the scheduler and starts sending invites, daily asks, reminders, and missed check-in alerts. Until then, the app saves your settings and records in-app check-ins.

Browser notification actions depend on the device. Where action buttons are supported, tapping **Yep, still here** records the check-in without opening the app. Tapping the notification opens Today.

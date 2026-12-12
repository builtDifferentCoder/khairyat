# Admin setup

1. Open the production project in Supabase. Select **SQL Editor** → **New query**. If the admin migration has not been applied, paste and run [`20261213000100_admin.sql`](../supabase/migrations/20261213000100_admin.sql) after the app and delivery migrations. The existing minute scheduler can keep running.
2. Open the Khairyat project in Vercel. Select **Settings** → **Environment Variables** → **Add New**. Set `ADMIN_EMAILS` to the verified sign-in emails of the owners, separated by commas. Select **Production** and save.
3. Open **Deployments**. Open the latest production deployment's menu and select **Redeploy**. When the deployment is ready, visit `/admin` and sign in with a configured owner address.
4. To give someone access, open **Admins**, enter their email, and select **Add admin**. They can use either sign-in method once their email is verified. Manage owners through `ADMIN_EMAILS` and redeploy after a change.

The overview uses UTC for sign-ins, account creation, and delivery totals. Check-in metrics use each person's time zone. The active count includes users who signed in or completed a check-in that day. The email counter covers app delivery jobs against the Resend Free quota of 100 per day. Supabase authentication emails are outside this counter.

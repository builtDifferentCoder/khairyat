# Admin setup

1. In Supabase open **SQL Editor** → **New query** and run [the login limit migration](../supabase/migrations/20261216000200_admin_login.sql) once after the earlier admin, club and streak migrations.
2. Run `npm run admin:hash-password` in a local terminal. Type a unique password of at least 14 characters and at most 72 UTF-8 bytes. The input stays hidden. Save the password in your password manager.
3. Open **Vercel → Khairyat → Settings → Environment Variables**. Set **ADMIN_EMAIL** and **ADMIN_PASSWORD_HASH** for Production. Paste the complete bcrypt hash without quotes. Remove the old owner list. Keep the plaintext password out of Vercel, chat and the repository.
4. Open **Deployments** and redeploy the latest production deployment. Sign in at **/admin**. Customer sessions cannot grant admin access. Sessions expire after eight hours. Five failed attempts from one source lock it for 15 minutes. Changing the hash and redeploying invalidates existing sessions.

## Signing in

Use the email from `ADMIN_EMAIL` and the original password you typed into the terminal. The hash is one-way. Never paste it into the login form or an online converter. If you forget the password or share the hash, choose a new password, generate a fresh hash locally, update Vercel and redeploy. Keep the verified server-only Supabase service key configured. The server derives a separate session signing key and rejects old cookies after rotation.

The overview uses UTC for sign-ins, account creation, and delivery totals. Check-in metrics use each person's time zone. The active count includes users who signed in or completed a check-in that day. The email counter covers app delivery jobs against the Resend Free quota of 100 per day. Supabase authentication emails are outside this counter.

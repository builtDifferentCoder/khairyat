import { Suspense } from "react";
import { headers } from "next/headers";
import { getNow, getTranslations, setRequestLocale } from "next-intl/server";
import { redirect } from "next/navigation";
import { shareCode, validShare, legacyUntil, issueShare } from "@/lib/checkin/share-code";
import { inviteAllowed } from "@/lib/auth/account-limits";
import { z } from "zod";
import { startInvite } from "@/app/actions/invites";
import { AppSkeleton } from "@/components/checkin/AppSkeleton";
import { PersonalInvite } from "@/components/checkin/PersonalInvite";
import { PublicLinkFrame, InactiveLink } from "@/components/checkin/PublicLinkFrame";
import { Button } from "@/components/ui/Button";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { testAuthEnabled } from "@/lib/auth/test-mode";
import { getAppContext } from "@/lib/checkin/store";
import { subscriptionPublicKey } from "@/lib/notifications/vapid";
import { createSupabaseAdminClient } from "@/lib/supabase/server";

import messages from "../../../../../messages/en.json";

export const metadata = { title: messages.invites.pageTitle, robots: { index: false, follow: false }, referrer: "no-referrer" } as const;

async function Content({ params }: PageProps<"/[locale]/i/[token]">) {
  const [{ token }, app, t, h] = await Promise.all([params, getAppContext(), getTranslations(), headers()]);
  const legacy = z.uuid().safeParse(token).success;
  if (!legacy && !shareCode.safeParse(token).success) return <InactiveLink />;
  if (legacy && testAuthEnabled(process.env, h.get("host"))) redirect("/i/7Kp2vQ9a");
  let name = "Hamza";
  if (!testAuthEnabled(process.env, h.get("host"))) {
    const db = createSupabaseAdminClient();
    if (!db || !await inviteAllowed(db,h,"open")) return <InactiveLink />;
    const link = await db.from("invite_links").select("user_id,short_code").eq(legacy ? "token" : "short_code", token.split("~")[0]).maybeSingle();
    if (!link?.data || app?.session.user.id === link.data.user_id) return <InactiveLink />;
    const now = +(await getNow());
    if (legacy ? now >= legacyUntil : !validShare(token,link.data.user_id,now)) return <InactiveLink />;
    const owner = await db?.from("profiles").select("display_name").eq("user_id", link.data.user_id).is("deleted_at", null).maybeSingle();
    if (!owner?.data) return <InactiveLink />;
    if (legacy && !process.env.ALERT_SIGNING_SECRET) return <InactiveLink />;
    if (legacy) redirect("/i/" + issueShare(link.data.short_code,link.data.user_id,now));
    name = owner.data.display_name.trim().split(/\s+/)[0];
  }
  return <PublicLinkFrame warm>
    <h1 className="text-app-heading wrap-anywhere">{t("invites.person", { name })}</h1>
    <p className="text-text-muted">{t("alerts.invite.body", { name })}</p>
    {app ? <PersonalInvite token={token} name={name} registered={await app.store.hasPush()} publicKey={subscriptionPublicKey(app.test)} />
      : <form action={startInvite.bind(null, token)} className="grid gap-3">
        <Button data-primary-action type="submit">{t("login.account.signin")}</Button>
        <Button type="submit" variant="secondary" name="create" value="yes">{t("login.account.create")}</Button>
      </form>}
  </PublicLinkFrame>;
}

export default function Page(props: PageProps<"/[locale]/i/[token]">) {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<AppSkeleton />}><Content {...props} /></Suspense>;
}

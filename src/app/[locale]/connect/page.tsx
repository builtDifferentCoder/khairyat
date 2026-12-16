import type { Metadata } from "next";
import { getTranslations, setRequestLocale } from "next-intl/server";
import { Suspense } from "react";
import { finishConnecting, linkConfirmedPerson } from "@/app/actions/alerts";
import { SignOutForm } from "@/components/sections/SignOutForm";
import { AppSkeleton } from "@/components/checkin/AppSkeleton";
import { InactiveLink, PublicLinkFrame } from "@/components/checkin/PublicLinkFrame";
import { PublicLinkForm } from "@/components/checkin/PublicLinkForm";
import { AlertSetup } from "@/components/checkin/AlertSetup";
import { Button, ButtonLink } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";
import { DEFAULT_LOCALE } from "@/i18n/locales";
import { getAppContext } from "@/lib/checkin/store";
import { getConnectionInvite } from "@/lib/notifications/public-links";
import { subscriptionPublicKey } from "@/lib/notifications/vapid";
import messages from "../../../../messages/en.json";

export const metadata: Metadata = {
  title: messages.alerts.invite.connect,
  robots: { index: false, follow: false },
  referrer: "same-origin",
};

async function Content() {
  const [link, t, app] = await Promise.all([getConnectionInvite(), getTranslations("alerts.invite"), getAppContext()]);
  if (!link) return <InactiveLink />;
  const matching = app?.session.user.emailVerified && app.session.user.email === link.person.email?.toLowerCase();
  const linked = matching && link.person.contact_user_id === app.session.user.id;
  const all = await getTranslations();
  const skip = (
    <form action={finishConnecting} className="flex flex-col">
      <Button type="submit" variant="secondary">{all("checkin.people.skip")}</Button>
    </form>
  );
  return (
    <PublicLinkFrame warm>
      <h1 className="mt-6 text-app-heading text-balance">{t("accepted", { name: link.owner.display_name })}</h1>
      <AlertSetup person={link.person.id} name={link.owner.display_name.trim().split(/\s+/)[0]}
        initialEmail={link.person.email ?? ""} publicKey={subscriptionPublicKey(Boolean(app?.test))}
        connect={!app ? <ButtonLink href="/login">{all("checkin.push.enable")}</ButtonLink> : !matching ? (
          <><Notice tone="info">{t("matchEmail")}</Notice><SignOutForm outlined /></>
        ) : linked ? undefined : <PublicLinkForm action={linkConfirmedPerson} label={t("confirm")} />} />
      {skip}
    </PublicLinkFrame>
  );
}

export default function Page() {
  setRequestLocale(DEFAULT_LOCALE);
  return <Suspense fallback={<AppSkeleton />}><Content /></Suspense>;
}

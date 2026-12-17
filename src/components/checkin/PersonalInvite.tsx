"use client";

import { useActionState, useEffect } from "react";
import { useTranslations } from "next-intl";
import { Button, ButtonLink } from "@/components/ui/Button";
import { acceptPersonal, dismissPersonal, rememberPersonal, rotateInvite } from "@/app/actions/invites";
import { AlertSetup } from "./AlertSetup";

export function RotateInvite() {
  const t = useTranslations();
  const [state, action, pending] = useActionState(rotateInvite, "");
  return <form action={action} className="grid gap-2 rounded-card border border-border bg-surface p-4">
    <h2>{t("invites.link")}</h2>
    <p className="text-sm text-text-muted">{t("invites.rotateHint")}</p>
    <Button type="submit" variant="secondary" pending={pending}>{t("invites.rotate")}</Button>
    {state && <p role="status">{t(state === "rotated" ? "invites.rotated" : "app.error")}</p>}
  </form>;
}

export function RememberInvite({ token }: { token?: string }) {
  useEffect(() => { void rememberPersonal(token).catch(() => {}); }, [token]);
  return null;
}

export function PersonalInvite({ token, name, registered, publicKey }: {
  token: string; name: string; registered: boolean; publicKey: string | undefined;
}) {
  const t = useTranslations();
  const [state, action, pending] = useActionState(acceptPersonal.bind(null, token), "");
  const [laterError, later, saving] = useActionState(dismissPersonal.bind(null, token), "");
  if (state && state !== "invalid" && state !== "unavailable") return <>
    <p role="status">{t("alerts.invite.accepted", { name })}</p>
    {!registered && <AlertSetup person={state} name={name} publicKey={publicKey} />}
    <ButtonLink variant="secondary" href="/today">{t(registered ? "tabs.today" : "checkin.people.skip")}</ButtonLink>
  </>;
  return <form action={action} className="grid gap-3">
    <RememberInvite token={token} />
    {(state || laterError) && <p role="alert">{t(state === "invalid" ? "invites.invalid" : "login.account.unavailable")}</p>}
    <Button data-primary-action type="submit" pending={pending}>{t("alerts.invite.accept")}</Button>
    <Button type="submit" formAction={later} pending={saving} formNoValidate variant="secondary">{t("alerts.invite.decline")}</Button>
  </form>;
}

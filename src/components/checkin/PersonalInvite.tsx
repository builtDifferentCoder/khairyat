"use client";

import { useActionState } from "react";
import { useTranslations } from "next-intl";
import { Button, ButtonLink } from "@/components/ui/Button";
import { acceptPersonal, dismissPersonal, rotateInvite, type Acceptance } from "@/app/actions/invites";
import { PushSetup } from "./PushSetup";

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

export function PersonalInvite({ token, name, registered, publicKey }: {
  token: string; name: string; registered: boolean; publicKey: string | undefined;
}) {
  const t = useTranslations();
  const [state, action, pending] = useActionState<Acceptance, FormData>(acceptPersonal.bind(null, token), "idle");
  if (state === "accepted" || state === "confirm") return <>
    <p role="status">{t(`invites.${state}`, { name })}</p>
    <ButtonLink href="/today">{t("tabs.today")}</ButtonLink>
  </>;
  return <>
    {!registered && <><p>{t("invites.channel")}</p><PushSetup publicKey={publicKey} /></>}
    <form action={action} className="grid gap-3">
      {!registered && <label className="grid gap-2">{t("invites.email")}
        <input type="email" name="email" autoComplete="email" maxLength={254} className="rule-control min-h-control min-w-0 rounded-control border-border bg-surface px-3" />
      </label>}
      {state !== "idle" && <p role="alert">{t(`invites.${state}`)}</p>}
      <Button data-primary-action type="submit" pending={pending}>{t("alerts.invite.accept")}</Button>
      <Button type="submit" formAction={dismissPersonal} formNoValidate variant="secondary">{t("alerts.invite.decline")}</Button>
    </form>
  </>;
}

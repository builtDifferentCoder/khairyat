"use client";

import { useActionState, useState, type ReactNode } from "react";
import { useTranslations } from "next-intl";
import { useRouter } from "next/navigation";
import { alertEmail, type EmailState } from "@/app/actions/alert-email";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { PushSetup } from "./PushSetup";

export function AlertSetup({ person, name, publicKey, connect, initialEmail = "", banner = false }: {
  person: string; name: string; publicKey?: string; connect?: ReactNode; initialEmail?: string; banner?: boolean;
}) {
  const t = useTranslations();
  const router = useRouter();
  const [email, setEmail] = useState(initialEmail);
  const [open, setOpen] = useState(false);
  const [compact, setCompact] = useState(false);
  const [enabled, setEnabled] = useState(false);
  const [state, action, pending] = useActionState<EmailState, FormData>(alertEmail.bind(null, person), "idle");
  const verify = state === "code" || state === "wrong";
  if (enabled || state === "saved") return <p role="status">{t(enabled ? "checkin.push.feedback.enabled" : "invites.emailSaved")}</p>;
  if (compact) return <Button variant="secondary" className="bg-alert-soft text-sm text-alert-text" onClick={() => setCompact(false)}>
    {t("invites.alertPrompt", { name })}
  </Button>;
  return <section className="grid w-full min-w-0 max-w-text gap-3 rounded-card border border-border bg-surface p-4">
    <h2 className="text-xl wrap-anywhere">{t("invites.alertPrompt", { name })}</h2>
    {connect ?? <PushSetup publicKey={publicKey} onEnabled={() => { setEnabled(true); router.refresh(); }} />}
    <Button variant="secondary" aria-expanded={open} onClick={() => setOpen(!open)}>{t("invites.instead")}</Button>
    {open && <form action={action} className="grid min-w-0 gap-3">
      <label className="grid min-w-0 gap-2">{t("invites.email")}
        <Input required type="email" name="email" autoComplete="email" value={email} maxLength={254}
          onChange={event => setEmail(event.target.value)} />
      </label>
      <p className="text-sm text-text-muted">{t("invites.onlyAlerts")}</p>
      {verify && <label className="grid min-w-0 gap-2">{t("invites.code")}
        <Input required name="code" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" />
      </label>}
      {(state === "wrong" || state === "error") && <p role="alert">{t("invites.codeError")}</p>}
      <Button pending={pending} type="submit">{t(verify ? "invites.verify" : initialEmail && email === initialEmail ? "invites.saveEmail" : "invites.sendCode")}</Button>
      {verify && <Button type="submit" name="resend" value="yes" formNoValidate variant="secondary" disabled={pending}>{t("invites.sendCode")}</Button>}
    </form>}
    {banner && <Button variant="surface" className="text-sm" onClick={() => setCompact(true)}>{t("checkin.people.skip")}</Button>}
  </section>;
}

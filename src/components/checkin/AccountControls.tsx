"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState, type ReactNode } from "react";
import { useFormStatus } from "react-dom";
import { changePause, deleteMyAccount, sharePhone, type Result } from "@/app/actions/checkin";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { AccountForm } from "@/components/sections/AccountForm";
import { SignOutForm } from "@/components/sections/SignOutForm";
import { ActionNotice } from "./ActionNotice";

function PauseSubmit({ disabled, resume, children }: { disabled: boolean; resume?: boolean; children: ReactNode }) {
  const { pending } = useFormStatus();
  return <Button type="submit" variant={resume ? "secondary" : "primary"} disabled={disabled} pending={pending}>{children}</Button>;
}

export function AccountControls({ password, pausedUntil, today, phone }: {
  password: boolean; pausedUntil: string | null; today: string; phone?: string | null;
}) {
  const security = useTranslations("login.account");
  const t = useTranslations("checkin");
  const [pauseStatus, pauseAction, pausePending] = useActionState<Result, FormData>(changePause, { status: "idle" });
  const [deleteStatus, deleteAction, deletePending] = useActionState<Result, FormData>(deleteMyAccount, { status: "idle" });
  const [phoneStatus, phoneAction, phonePending] = useActionState<Result, FormData>(sharePhone, { status: "idle" });
  const paused = Boolean(pausedUntil && pausedUntil >= today);
  const [editing, setEditing] = useState(false);
  const [accountOpened, setAccountOpened] = useState(false);
  const [deleteOpened, setDeleteOpened] = useState(false);
  return (
    <>
      <section className="flex flex-col gap-3 rounded-card bg-bg-warm p-4">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <h2>{t("settings.pause")}</h2>
            <p className="text-sm text-text-muted">{t("settings.pauseHint")}</p>
          </div>
          <Button variant="secondary" role="switch" aria-label={t("settings.pause")} aria-checked={paused || editing}
            className="pause-switch shrink-0" onClick={() => setEditing(!editing)}>{null}</Button>
        </div>
        {(editing || paused) && (
          <form action={pauseAction} className="flex flex-col gap-3">
            <FormField label={t("settings.until")}>
              {(field) => <Input {...field} type="date" min={today} name="paused_until" required defaultValue={pausedUntil ?? today} />}
            </FormField>
            <ActionNotice action="pause" status={pauseStatus.status} />
            <PauseSubmit disabled={pausePending}>{t("settings.save")}</PauseSubmit>
          </form>
        )}
        {paused && (
          <form action={pauseAction}><PauseSubmit disabled={pausePending} resume>{t("settings.resume")}</PauseSubmit></form>
        )}
      </section>
      <details className="rounded-card border border-border bg-surface px-4"
        onToggle={(event) => { if (event.currentTarget.open) setAccountOpened(true); }}>
        <summary className="min-h-control py-3 font-bold">{t("settings.account")}</summary>
        {accountOpened && <div className="flex flex-col gap-3 pb-4">
          <details onToggle={event => {
            if (event.currentTarget.open) event.currentTarget.scrollIntoView({ block: "nearest" });
          }}>
            <summary className="min-h-control py-3 font-bold">{security(password ? "rotate" : "add")}</summary>
            <AccountForm mode={password ? "rotate" : "add"} />
          </details>
          <form action={phoneAction} className="flex flex-col gap-3">
            <FormField label={t("settings.phone")} hint={t("settings.phoneHint")}>
              {(field) => <Input {...field} name="phone" type="tel" autoComplete="tel" maxLength={32} defaultValue={phone ?? ""} />}
            </FormField>
            <ActionNotice action="phone" status={phoneStatus.status} />
            <Button type="submit" pending={phonePending}>{t("settings.save")}</Button>
          </form>
          <SignOutForm outlined />
        </div>}
      </details>
      <details className="rounded-card border border-border bg-surface px-4"
        onToggle={(event) => { if (event.currentTarget.open) setDeleteOpened(true); }}>
        <summary className="min-h-control py-3 font-bold text-alert-text">{t("settings.delete")}</summary>
        {deleteOpened && <form action={deleteAction} className="flex flex-col gap-3 pb-4">
          <p className="text-sm text-text-muted">{t("settings.deleteHint")}</p>
          <FormField label={t("settings.confirm")}>
            {(field) => <Input {...field} name="username" type="text" required autoComplete="off" />}
          </FormField>
          <ActionNotice action="deleteAccount" status={deleteStatus.status} />
          <Button type="submit" variant="danger" disabled={deletePending}>{t("settings.delete")}</Button>
        </form>}
      </details>
    </>
  );
}

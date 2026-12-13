"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState } from "react";
import { changePause, deleteMyAccount, sharePhone, type Result } from "@/app/actions/checkin";
import { Button } from "@/components/ui/Button";
import { FormField } from "@/components/ui/FormField";
import { Input } from "@/components/ui/Input";
import { SignOutForm } from "@/components/sections/SignOutForm";
import { ActionNotice } from "./ActionNotice";

export function AccountControls({ email, pausedUntil, today, phone }: {
  email: string; pausedUntil: string | null; today: string; phone?: string | null;
}) {
  const t = useTranslations("checkin");
  const [pauseStatus, pauseAction, pausePending] = useActionState<Result, FormData>(changePause, { status: "idle" });
  const [deleteStatus, deleteAction, deletePending] = useActionState<Result, FormData>(deleteMyAccount, { status: "idle" });
  const [phoneStatus, phoneAction, phonePending] = useActionState<Result, FormData>(sharePhone, { status: "idle" });
  const paused = Boolean(pausedUntil && pausedUntil >= today);
  const [editing, setEditing] = useState(false);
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
            <Button type="submit" disabled={pausePending}>{t("settings.save")}</Button>
          </form>
        )}
        {paused && (
          <form action={pauseAction}><Button variant="secondary" type="submit" disabled={pausePending}>{t("settings.resume")}</Button></form>
        )}
      </section>
      <details className="rounded-card border border-border bg-surface px-4">
        <summary className="min-h-control py-3 font-bold">{t("settings.account")}</summary>
        <div className="flex flex-col gap-3 pb-4">
          <p className="text-text-muted">{email}</p>
          <form action={phoneAction} className="flex flex-col gap-3">
            <FormField label={t("settings.phone")} hint={t("settings.phoneHint")}>
              {(field) => <Input {...field} name="phone" type="tel" autoComplete="tel" maxLength={32} defaultValue={phone ?? ""} />}
            </FormField>
            <ActionNotice action="phone" status={phoneStatus.status} />
            <Button type="submit" disabled={phonePending}>{t("settings.save")}</Button>
          </form>
          <SignOutForm outlined />
        </div>
      </details>
      <details className="rounded-card border border-border bg-surface px-4">
        <summary className="min-h-control py-3 font-bold text-alert-text">{t("settings.delete")}</summary>
        <form action={deleteAction} className="flex flex-col gap-3 pb-4">
          <p className="text-sm text-text-muted">{t("settings.deleteHint")}</p>
          <FormField label={t("settings.confirm")}>
            {(field) => <Input {...field} name="email" type="email" required autoComplete="off" />}
          </FormField>
          <ActionNotice action="deleteAccount" status={deleteStatus.status} />
          <Button type="submit" variant="danger" disabled={deletePending}>{t("settings.delete")}</Button>
        </form>
      </details>
    </>
  );
}

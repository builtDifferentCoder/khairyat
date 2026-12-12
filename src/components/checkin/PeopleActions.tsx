"use client";

import { useTranslations } from "next-intl";
import { useActionState, useState, type ReactNode } from "react";
import { changePerson, type Result } from "@/app/actions/checkin";
import { Button } from "@/components/ui/Button";
import { ActionNotice } from "./ActionNotice";

export function PeopleActions({ id, name, resend, children }: { id: string; name: string; resend: boolean; children: ReactNode }) {
  const t = useTranslations("checkin");
  const [state, action, pending] = useActionState<Result, FormData>(changePerson, { status: "idle" });
  const [confirm, setConfirm] = useState(false);
  return (
    <details className="rule-control rounded-notification border-border bg-surface">
      <summary aria-label={t("people.manage", { name })} className="flex w-full min-w-0 rounded-notification p-3">{children}</summary>
      <form action={action} className="flex flex-wrap gap-2 px-3 pb-3">
        <input type="hidden" name="id" value={id} />
        {resend && <Button type="submit" variant="secondary" name="operation" value="resend" disabled={pending}>{t("people.resend")}</Button>}
        {confirm ? (
          <>
            <p className="w-full text-sm">{t("people.removeConfirm", { name })}</p>
            <Button type="submit" variant="danger" name="operation" value="remove" disabled={pending}>{t("people.remove")}</Button>
            <Button variant="secondary" onClick={() => setConfirm(false)}>{t("forms.cancel")}</Button>
          </>
        ) : <Button variant="danger" onClick={() => setConfirm(true)}>{t("people.remove")}</Button>}
        <ActionNotice status={state.status} />
      </form>
    </details>
  );
}

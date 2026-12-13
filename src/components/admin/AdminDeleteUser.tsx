"use client";

import { ChevronDown } from "lucide-react";
import { useTranslations } from "next-intl";
import { useId, useState } from "react";
import type { AdminResult } from "@/app/actions/admin";
import { Input } from "@/components/ui/Input";
import { AdminActionForm } from "./AdminActionForm";

export function AdminDeleteUser({ userId, email, action }: {
  userId: string; email: string; action: (state: AdminResult, data: FormData) => Promise<AdminResult>;
}) {
  const t = useTranslations("admin.user");
  const [confirmation, setConfirmation] = useState("");
  const fieldId = useId();
  // HTML patterns use Unicode set mode. Match each character literally.
  const pattern = Array.from(email, (character) => `\\u{${character.codePointAt(0)!.toString(16)}}`).join("");

  return (
    <details className="group rounded-card border border-border px-3" onToggle={(event) => {
      if (!event.currentTarget.open) setConfirmation("");
    }}>
      <summary className="flex min-h-control w-full list-none items-center justify-between gap-2 py-3 font-bold text-alert-text">
        {t("delete")}
        <ChevronDown aria-hidden="true" className="size-4 shrink-0 group-open:rotate-180" />
      </summary>
      <div className="flex flex-col gap-3 border-t border-border pb-3 pt-3">
        <p id={`${fieldId}-warning`} className="text-sm text-alert-text">{t("deleteHint")}</p>
        <AdminActionForm action={action} label={t("deletePermanent")} variant="danger" submitDisabled={confirmation !== email}>
          <input type="hidden" name="user_id" value={userId} />
          <input type="hidden" name="operation" value="delete-user" />
          <label htmlFor={fieldId} className="font-bold">{t("confirm")}</label>
          <p id={`${fieldId}-email`} className="text-sm text-text-muted wrap-anywhere">{email}</p>
          <Input id={fieldId} name="confirm" type="text" inputMode="email" autoComplete="off" autoCapitalize="none" spellCheck={false}
            required pattern={pattern} value={confirmation} onChange={(event) => setConfirmation(event.target.value)}
            aria-describedby={`${fieldId}-warning ${fieldId}-email`} />
        </AdminActionForm>
      </div>
    </details>
  );
}

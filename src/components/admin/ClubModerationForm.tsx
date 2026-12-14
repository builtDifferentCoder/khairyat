"use client";

import { useId, useState } from "react";
import { useTranslations } from "next-intl";
import { moderateClub } from "@/app/actions/club-admin";
import { AdminActionForm } from "@/components/admin/AdminActionForm";
import { fieldClasses, Input } from "@/components/ui/Input";
import type { ClubModeration } from "@/lib/admin/club";

const labelClasses = "flex min-h-control min-w-11 cursor-pointer items-center font-bold";

export function ClubModerationForm({ member, report, week, operations }: {
  member?: string; report?: string; week?: string; operations: readonly ClubModeration[];
}) {
  const t = useTranslations("adminClub");
  const id = useId();
  const [operation, setOperation] = useState<ClubModeration>(operations[0]);
  return (
    <AdminActionForm action={moderateClub} label={t("save")} variant="primary">
      {member && <input type="hidden" name="member" value={member} />}
      {report && <input type="hidden" name="report" value={report} />}
      {week && <input type="hidden" name="week" value={week} />}
      <label className={labelClasses} htmlFor={id + "-operation"}>{t("action")}</label>
      <select id={id + "-operation"} name="operation" className={fieldClasses + " cursor-pointer"} value={operation}
        onChange={(event) => setOperation(event.currentTarget.value as ClubModeration)}>
        {operations.map((value) => <option key={value} value={value}>{t(`operations.${value}`)}</option>)}
      </select>
      {operation === "suspend" && (
        <>
          <label className={labelClasses} htmlFor={id + "-days"}>{t("days")}</label>
          <Input id={id + "-days"} name="days" type="number" min={1} max={3650} defaultValue={7} required />
          <p className="text-sm text-text-muted">{t("daysHelp")}</p>
        </>
      )}
      {operation === "ban-account" && (
        <label className="flex min-h-control cursor-pointer items-center gap-3">
          <input type="checkbox" className="size-control shrink-0 cursor-pointer" name="confirm" required />
          <span>{t("accountConfirm")}</span>
        </label>
      )}
      <label className={labelClasses} htmlFor={id + "-note"}>{t("note")}</label>
      <textarea id={id + "-note"} name="note" className={fieldClasses + " min-h-24 resize-y"} maxLength={500} required />
    </AdminActionForm>
  );
}

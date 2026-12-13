"use client";

import { useTranslations } from "next-intl";
import { Notice } from "@/components/ui/Notice";

type Action = "checkIn" | "schedule" | "invite" | "contact" | "pause" | "phone" | "deleteAccount";

export function ActionNotice({ action, status }: { action: Action; status: string }) {
  const t = useTranslations("checkin.forms");
  if (status === "sent" || status === "saved") return <Notice tone="success">{t(status)}</Notice>;
  if (status === "unavailable") return <Notice tone="error">{t(`unavailable.${action}`)}</Notice>;
  if (status === "invalid" || status === "limit" || status === "cooldown") {
    return <Notice tone="error">{t(status)}</Notice>;
  }
  return null;
}

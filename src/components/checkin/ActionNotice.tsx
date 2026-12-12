"use client";

import { useTranslations } from "next-intl";
import { Notice } from "@/components/ui/Notice";

export function ActionNotice({ status }: { status: string }) {
  const t = useTranslations("checkin.forms");
  if (status === "sent" || status === "saved") return <Notice tone="success">{t(status)}</Notice>;
  if (status === "invalid" || status === "unavailable" || status === "limit" || status === "cooldown") {
    return <Notice tone="error">{t(status)}</Notice>;
  }
  return null;
}

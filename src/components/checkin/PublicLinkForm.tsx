"use client";

import { useTranslations } from "next-intl";
import { useActionState, type ReactNode } from "react";
import type { LinkResult } from "@/app/actions/alerts";
import { Button, type ButtonVariant } from "@/components/ui/Button";
import { Notice } from "@/components/ui/Notice";

export function PublicLinkForm({ action, label, variant, decline, preferDecline, children }: {
  action: (state: LinkResult, form: FormData) => Promise<LinkResult>;
  label: string;
  variant?: ButtonVariant;
  decline?: boolean;
  preferDecline?: boolean;
  children?: ReactNode;
}) {
  const t = useTranslations();
  const [state, submit, pending] = useActionState<LinkResult, FormData>(action, { status: "idle" });
  if (state.status === "declined") return <Notice tone="info">{t("alerts.invite.declined")}</Notice>;
  return (
    <form action={submit} className="flex flex-col gap-3">
      {state.status === "error" && <Notice tone="error">{t("app.error")}</Notice>}
      <Button type="submit" name="operation" value="accepted" className="py-4" variant={preferDecline ? "surface" : variant} pending={pending}>
        {pending ? t("checkin.forms.working") : label}
      </Button>
      {decline && <Button type="submit" name="operation" value="declined" className={preferDecline ? "order-first py-4" : "py-4"} variant={preferDecline ? "primary" : "surface"} disabled={pending}>
        {t(preferDecline ? "checkin.lookingOut.decline" : "alerts.invite.decline")}
      </Button>}
      {children}
    </form>
  );
}
